"""Idempotent seed of the published NCERT curriculum skeleton (ADR-014).

Data lives in seed_data/ncert_rationalised.json (chapter titles only; no NCERT text). Running the
seed again only adds what is missing, so it is safe on every deploy. Each chapter also gets one
chapter-level topic and concept (concept code = chapter code, ADR-025) so that adaptive mastery,
missed-question cards and study plans can track every chapter. Finer topics and concepts are added
by content authors or importers.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.curriculum.models import (
    AcademicSession,
    Board,
    Book,
    Chapter,
    Concept,
    CurriculumVersion,
    Grade,
    Subject,
    Topic,
)

SEED_FILE = Path(__file__).parent / "seed_data" / "ncert_rationalised.json"


@dataclass(frozen=True, slots=True)
class SeededChapter:
    chapter_id: UUID
    code: str
    subject_id: UUID
    grade_number: int
    exam_tracks: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class CurriculumSeedResult:
    curriculum_version_id: UUID
    created_rows: int
    chapters: tuple[SeededChapter, ...]


def load_seed_data(path: Path = SEED_FILE) -> dict[str, Any]:
    with path.open(encoding="utf-8") as fh:
        data: dict[str, Any] = json.load(fh)
    return data


async def seed_ncert_curriculum(
    db: AsyncSession, data: dict[str, Any] | None = None
) -> CurriculumSeedResult:
    data = data or load_seed_data()
    created = 0

    b = data["board"]
    board = await db.scalar(select(Board).where(Board.code == b["code"]))
    if board is None:
        board = Board(code=b["code"], name=b["name"], country=b.get("country", "IN"))
        db.add(board)
        created += 1
        await db.flush()

    s = data["academic_session"]
    session = await db.scalar(select(AcademicSession).where(AcademicSession.code == s["code"]))
    if session is None:
        session = AcademicSession(
            code=s["code"],
            starts_on=date.fromisoformat(s["starts_on"]),
            ends_on=date.fromisoformat(s["ends_on"]),
            is_active=True,
        )
        db.add(session)
        created += 1
        await db.flush()

    tag = data["curriculum_version"]["version_tag"]
    cv = await db.scalar(
        select(CurriculumVersion).where(
            CurriculumVersion.board_id == board.id,
            CurriculumVersion.academic_session_id == session.id,
            CurriculumVersion.version_tag == tag,
        )
    )
    if cv is None:
        cv = CurriculumVersion(
            board_id=board.id,
            academic_session_id=session.id,
            version_tag=tag,
            status="published",
            published_at=datetime.now(UTC),
        )
        db.add(cv)
        created += 1
        await db.flush()

    subjects: dict[str, Subject] = {}
    for sd in data["subjects"]:
        subj = await db.scalar(select(Subject).where(Subject.code == sd["code"]))
        if subj is None:
            subj = Subject(code=sd["code"], name=sd["name"], discipline=sd["discipline"])
            db.add(subj)
            created += 1
            await db.flush()
        subjects[sd["code"]] = subj

    grades = {g.number: g for g in (await db.scalars(select(Grade))).all()}
    concepts_by_code = {
        c.code: c
        for c in (
            await db.scalars(select(Concept).where(Concept.curriculum_version_id == cv.id))
        ).all()
    }
    chapters_out: list[SeededChapter] = []
    for bd in data["books"]:
        grade = grades.get(int(bd["grade"]))
        if grade is None:
            grade = Grade(number=int(bd["grade"]), label=f"Class {bd['grade']}")
            db.add(grade)
            created += 1
            await db.flush()
            grades[grade.number] = grade
        subj = subjects[bd["subject_code"]]
        book = await db.scalar(
            select(Book).where(
                Book.curriculum_version_id == cv.id,
                Book.grade_id == grade.id,
                Book.subject_id == subj.id,
                Book.title == bd["title"],
            )
        )
        if book is None:
            book = Book(
                curriculum_version_id=cv.id,
                grade_id=grade.id,
                subject_id=subj.id,
                title=bd["title"],
                publisher=bd["publisher"],
                official_source_url=bd.get("official_source_url"),
            )
            db.add(book)
            created += 1
            await db.flush()
        existing = {
            c.code: c
            for c in (await db.scalars(select(Chapter).where(Chapter.book_id == book.id))).all()
        }
        for seq, cd in enumerate(bd["chapters"], start=1):
            ch = existing.get(cd["code"])
            if ch is None:
                ch = Chapter(book_id=book.id, sequence_no=seq, code=cd["code"], title=cd["title"])
                db.add(ch)
                created += 1
                await db.flush()
            if cd["code"] not in concepts_by_code:
                created += await _ensure_chapter_concept(db, cv.id, ch, concepts_by_code)
            chapters_out.append(
                SeededChapter(
                    chapter_id=ch.id,
                    code=cd["code"],
                    subject_id=subj.id,
                    grade_number=grade.number,
                    exam_tracks=tuple(cd.get("exam_tracks", [])),
                )
            )
    await db.commit()
    return CurriculumSeedResult(
        curriculum_version_id=cv.id, created_rows=created, chapters=tuple(chapters_out)
    )


async def _ensure_chapter_concept(
    db: AsyncSession, version_id: UUID, ch: Chapter, by_code: dict[str, Concept]
) -> int:
    """Create the chapter-level topic and concept for one chapter; returns rows created."""
    made = 0
    topic = await db.scalar(
        select(Topic).where(Topic.chapter_id == ch.id).order_by(Topic.sequence_no).limit(1)
    )
    if topic is None:
        topic = Topic(chapter_id=ch.id, sequence_no=1, title=ch.title)
        db.add(topic)
        made += 1
        await db.flush()
    concept = Concept(
        topic_id=topic.id,
        curriculum_version_id=version_id,
        code=ch.code,
        title=ch.title,
        skill_tags_jsonb=["chapter"],
        exam_tags_jsonb=[],
    )
    db.add(concept)
    await db.flush()
    by_code[ch.code] = concept
    return made + 1


@dataclass(frozen=True, slots=True)
class PublishedChapter:
    chapter_id: UUID
    chapter_title: str
    chapter_code: str
    subject_id: UUID
    subject_name: str
    grade_id: UUID
    grade_number: int
    sequence_no: int = 0
    book_title: str = ""


async def list_published_chapters(
    db: AsyncSession, grades: tuple[int, ...] | None = None
) -> list[PublishedChapter]:
    """Chapters of the published curriculum, ordered grade (high first), subject, sequence."""
    stmt = (
        select(Chapter, Subject, Grade, Book.title)
        .join(Book, Book.id == Chapter.book_id)
        .join(Subject, Subject.id == Book.subject_id)
        .join(Grade, Grade.id == Book.grade_id)
        .join(CurriculumVersion, CurriculumVersion.id == Book.curriculum_version_id)
        .where(CurriculumVersion.status == "published")
        .order_by(Grade.number.desc(), Subject.code, Chapter.sequence_no)
    )
    if grades:
        stmt = stmt.where(Grade.number.in_(grades))
    return [
        PublishedChapter(
            chapter_id=ch.id,
            chapter_title=ch.title,
            chapter_code=ch.code,
            subject_id=subj.id,
            subject_name=subj.name,
            grade_id=grade.id,
            grade_number=grade.number,
            sequence_no=ch.sequence_no,
            book_title=book_title,
        )
        for ch, subj, grade, book_title in (await db.execute(stmt)).all()
    ]
