"""Official SAT/ACT practice index API (ADR-039).

Read-only, signed-in users. Returns metadata and the publisher's own links only — never
question text, options, answers or explanations, which stay on College Board / ACT / ERIC.
These items are official practice material indexed for navigation; they are NOT PYQs.
"""

from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.auth_context import AuthenticatedUser, get_current_user, get_db_session
from src.modules.question_bank.models import OfficialPracticeItem

official_practice_router = APIRouter(
    prefix="/api/v1/official-practice", tags=["official-practice"]
)

ExamCode = Literal["SAT", "ACT"]
Difficulty = Literal["easy", "medium", "hard"]
NOTICE = (
    "Official practice questions are hosted by their publishers (College Board, ACT, ERIC). "
    "Nilaa AI lists only the skill, difficulty and the official link. They are not PYQs."
)


class FacetCount(BaseModel):
    value: str
    count: int


class SourceCount(BaseModel):
    source: str
    source_label: str
    official_url: str
    count: int


class OfficialPracticeSummary(BaseModel):
    total: int
    exams: list[FacetCount]
    sections: list[FacetCount]
    domains: list[FacetCount]
    skills: list[FacetCount]
    difficulties: list[FacetCount]
    sources: list[SourceCount]
    notice: str


class OfficialPracticeItemOut(BaseModel):
    exam: str
    section: str
    domain: str
    skill: str
    difficulty: str
    question_format: str
    exam_year: int | None
    official_ref: str
    source_label: str
    official_url: str


class OfficialPracticeItemPage(BaseModel):
    total: int
    limit: int
    offset: int
    items: list[OfficialPracticeItemOut]
    notice: str


def _filtered(
    stmt: Select,  # type: ignore[type-arg]
    *,
    exam: str | None,
    section: str | None,
    domain: str | None,
    skill: str | None,
    difficulty: str | None,
) -> Select:  # type: ignore[type-arg]
    t = OfficialPracticeItem
    if exam:
        stmt = stmt.where(t.exam == exam)
    if section:
        stmt = stmt.where(t.section == section)
    if domain:
        stmt = stmt.where(t.domain == domain)
    if skill:
        stmt = stmt.where(t.skill == skill)
    if difficulty:
        stmt = stmt.where(t.difficulty == difficulty)
    return stmt


_DIFF_ORDER = {"easy": 0, "medium": 1, "hard": 2}


async def _facet(db: AsyncSession, column, filters: dict) -> list[FacetCount]:  # type: ignore[no-untyped-def]
    stmt = _filtered(select(column, func.count()).group_by(column), **filters)
    rows = (await db.execute(stmt)).all()
    out = [FacetCount(value=str(v), count=int(c)) for v, c in rows]
    if column is OfficialPracticeItem.difficulty:
        return sorted(out, key=lambda f: _DIFF_ORDER.get(f.value, 9))
    return sorted(out, key=lambda f: (-f.count, f.value))


@official_practice_router.get("/summary", response_model=OfficialPracticeSummary)
async def official_practice_summary(
    exam: ExamCode | None = None,
    section: str | None = Query(default=None, max_length=64),
    domain: str | None = Query(default=None, max_length=96),
    skill: str | None = Query(default=None, max_length=120),
    difficulty: Difficulty | None = None,
    _user: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> OfficialPracticeSummary:
    """Counts per facet. Each facet is narrowed by the other filters but not by itself."""
    base = {
        "exam": exam,
        "section": section,
        "domain": domain,
        "skill": skill,
        "difficulty": difficulty,
    }
    t = OfficialPracticeItem

    def without(key: str) -> dict:  # type: ignore[type-arg]
        return {k: (None if k == key else v) for k, v in base.items()}

    total = int(await db.scalar(_filtered(select(func.count()).select_from(t), **base)) or 0)
    src_stmt = _filtered(
        select(t.source, t.source_label, t.official_url, func.count()).group_by(
            t.source, t.source_label, t.official_url
        ),
        **base,
    )
    sources = [
        SourceCount(source=s, source_label=lbl, official_url=url, count=int(c))
        for s, lbl, url, c in (await db.execute(src_stmt)).all()
    ]
    return OfficialPracticeSummary(
        total=total,
        exams=await _facet(db, t.exam, without("exam")),
        sections=await _facet(db, t.section, without("section")),
        domains=await _facet(db, t.domain, without("domain")),
        skills=await _facet(db, t.skill, without("skill")),
        difficulties=await _facet(db, t.difficulty, without("difficulty")),
        sources=sorted(sources, key=lambda s: -s.count),
        notice=NOTICE,
    )


@official_practice_router.get("/items", response_model=OfficialPracticeItemPage)
async def official_practice_items(
    exam: ExamCode | None = None,
    section: str | None = Query(default=None, max_length=64),
    domain: str | None = Query(default=None, max_length=96),
    skill: str | None = Query(default=None, max_length=120),
    difficulty: Difficulty | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0, le=100_000),
    _user: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> OfficialPracticeItemPage:
    filters = {
        "exam": exam,
        "section": section,
        "domain": domain,
        "skill": skill,
        "difficulty": difficulty,
    }
    t = OfficialPracticeItem
    total = int(await db.scalar(_filtered(select(func.count()).select_from(t), **filters)) or 0)
    stmt = _filtered(select(t), **filters).order_by(
        t.exam, t.section, t.domain, t.skill, t.difficulty, t.official_ref
    )
    rows = (await db.scalars(stmt.limit(limit).offset(offset))).all()
    return OfficialPracticeItemPage(
        total=total,
        limit=limit,
        offset=offset,
        items=[
            OfficialPracticeItemOut(
                exam=r.exam,
                section=r.section,
                domain=r.domain,
                skill=r.skill,
                difficulty=r.difficulty,
                question_format=r.question_format,
                exam_year=r.exam_year,
                official_ref=r.official_ref,
                source_label=r.source_label,
                official_url=r.official_url,
            )
            for r in rows
        ],
        notice=NOTICE,
    )
