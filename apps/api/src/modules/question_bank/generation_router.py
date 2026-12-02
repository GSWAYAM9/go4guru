"""Content Studio (bulk AI question generation) and on-demand chapter practice generation.

ADR-014. Every published question passes the verification pipeline in generator.py.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.auth_context import (
    AuthenticatedUser,
    get_current_user,
    get_db_session,
    write_audit_log,
)
from src.core.config import Settings, get_settings
from src.core.errors import AppError
from src.modules.curriculum.public import list_published_chapters_for_generation
from src.modules.question_bank.generator import (
    GenerationReport,
    count_published_for_chapter,
    generate_chapter_questions,
)
from src.modules.question_bank.models import (
    Question,
    QuestionOption,
    QuestionSolution,
    QuestionVersion,
)

content_studio_router = APIRouter(prefix="/api/v1/content-studio", tags=["content-studio"])


class GenerationReportOut(BaseModel):
    chapter_id: UUID
    chapter_title: str
    requested: int
    written: int
    published: int
    rejected: list[str]
    topics: list[str]
    error: str | None = None


class ChapterProgressOut(BaseModel):
    chapter_id: UUID
    title: str
    subject: str
    grade: int
    published: int


class StudioStatusOut(BaseModel):
    target_per_chapter: int
    chapters_total: int
    chapters_complete: int
    questions_published: int
    can_generate: bool
    chapters: list[ChapterProgressOut]


class GenerateNextRequest(BaseModel):
    grades: list[int] = Field(default_factory=lambda: [11, 12])
    subject_names: list[str] = Field(default_factory=list)


class GenerateNextOut(BaseModel):
    done: bool
    report: GenerationReportOut | None = None
    remaining_chapters: int


def _settings(request: Request) -> Settings:
    return getattr(request.app.state, "settings", get_settings())


def _is_content_admin(user: AuthenticatedUser, settings: Settings) -> bool:
    allow = {e.strip().lower() for e in settings.content_admin_emails.split(",") if e.strip()}
    if user.email and user.email.lower() in allow:
        return True
    return "question:publish" in user.permissions and (
        user.mfa_verified or not set(user.roles) & {"content_admin", "platform_admin"}
    )


def _out(r: GenerationReport) -> GenerationReportOut:
    return GenerationReportOut(
        chapter_id=r.chapter_id,
        chapter_title=r.chapter_title,
        requested=r.requested,
        written=r.written,
        published=r.published,
        rejected=r.rejected[:30],
        topics=r.topics,
        error=r.error,
    )


async def _published_counts(db: AsyncSession) -> dict[UUID, int]:
    rows = await db.execute(
        select(QuestionVersion.chapter_id, func.count(Question.id))
        .join(Question, Question.current_version_id == QuestionVersion.id)
        .where(Question.status == "PUBLISHED", Question.deleted_at.is_(None))
        .group_by(QuestionVersion.chapter_id)
    )
    return {cid: int(n) for cid, n in rows.all()}


@content_studio_router.get("/status", response_model=StudioStatusOut)
async def studio_status(
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> StudioStatusOut:
    settings = _settings(request)
    chapters = await list_published_chapters_for_generation(db)
    counts = await _published_counts(db)
    target = settings.content_target_per_chapter
    return StudioStatusOut(
        target_per_chapter=target,
        chapters_total=len(chapters),
        chapters_complete=sum(1 for c in chapters if counts.get(c.chapter_id, 0) >= target),
        questions_published=sum(counts.values()),
        can_generate=_is_content_admin(user, settings),
        chapters=[
            ChapterProgressOut(
                chapter_id=c.chapter_id,
                title=c.chapter_title,
                subject=c.subject_name,
                grade=c.grade_number,
                published=counts.get(c.chapter_id, 0),
            )
            for c in chapters
        ],
    )


@content_studio_router.post("/generate-next", response_model=GenerateNextOut)
async def generate_next(
    payload: GenerateNextRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> GenerateNextOut:
    settings = _settings(request)
    if not _is_content_admin(user, settings):
        raise AppError(
            status_code=status.HTTP_403_FORBIDDEN,
            code="CONTENT_ADMIN_REQUIRED",
            message="Only content admins can run bulk question generation.",
        )
    target = settings.content_target_per_chapter
    chapters = await list_published_chapters_for_generation(db, tuple(payload.grades) or None)
    if payload.subject_names:
        wanted = {s.lower() for s in payload.subject_names}
        chapters = [c for c in chapters if c.subject_name.lower() in wanted]
    counts = await _published_counts(db)
    pending = [c for c in chapters if counts.get(c.chapter_id, 0) < target]
    if not pending:
        return GenerateNextOut(done=True, remaining_chapters=0)
    # Fewest questions first, then curriculum order.
    pending.sort(key=lambda c: counts.get(c.chapter_id, 0))
    chapter = pending[0]
    report = await generate_chapter_questions(
        db,
        settings,
        chapter.chapter_id,
        created_by=user.id,
        count=min(14, max(8, target - counts.get(chapter.chapter_id, 0) + 4)),
    )
    still = sum(
        1
        for c in pending
        if (counts.get(c.chapter_id, 0) + (report.published if c is chapter else 0)) < target
    )
    return GenerateNextOut(done=False, report=_out(report), remaining_chapters=still)


@content_studio_router.post("/chapters/{chapter_id}/generate", response_model=GenerationReportOut)
async def generate_for_chapter(
    chapter_id: UUID,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> GenerationReportOut:
    """On demand: any signed-in learner can fill an under-stocked chapter (rate limited)."""
    settings = _settings(request)
    admin = _is_content_admin(user, settings)
    have = await count_published_for_chapter(db, chapter_id)
    if have >= settings.content_target_per_chapter and not admin:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="CHAPTER_ALREADY_STOCKED",
            message="This chapter already has enough verified practice questions.",
        )
    since = datetime.now(UTC) - timedelta(hours=24)
    if not admin:
        mine: Any = await db.scalar(
            select(func.count(func.distinct(QuestionVersion.chapter_id)))
            .join(Question, Question.id == QuestionVersion.question_id)
            .where(Question.created_by == user.id, Question.created_at >= since)
        )
        if int(mine or 0) >= settings.content_student_daily_generations:
            raise AppError(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                code="GENERATION_LIMIT",
                message="Daily limit for generating new practice sets reached. Try tomorrow.",
            )
    # Avoid two people generating the same chapter at the same moment.
    recent = await db.scalar(
        select(func.max(Question.created_at))
        .join(QuestionVersion, QuestionVersion.id == Question.current_version_id)
        .where(QuestionVersion.chapter_id == chapter_id)
    )
    if recent is not None and recent > datetime.now(UTC) - timedelta(seconds=90) and not admin:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="GENERATION_IN_PROGRESS",
            message="Questions for this chapter were just generated. Refresh in a moment.",
        )
    report = await generate_chapter_questions(
        db, settings, chapter_id, created_by=user.id, count=10
    )
    if report.error == "chapter not found or unpublished":
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="CHAPTER_NOT_FOUND",
            message="Chapter not found.",
        )
    return _out(report)


class ReviewOptionOut(BaseModel):
    key: str
    text: str
    is_correct: bool


class ReviewQuestionOut(BaseModel):
    question_id: UUID
    status: str
    stem: str
    difficulty: str
    options: list[ReviewOptionOut]
    explanation: str | None
    checks: list[str]
    created_at: datetime


class WithdrawRequest(BaseModel):
    reason: str = Field(min_length=3, max_length=500)


def _require_content_admin(user: AuthenticatedUser, settings: Settings) -> None:
    if not _is_content_admin(user, settings):
        raise AppError(
            status_code=status.HTTP_403_FORBIDDEN,
            code="CONTENT_ADMIN_REQUIRED",
            message="Only content admins can review generated questions.",
        )


async def _to_review(db: AsyncSession, q: Question, qv: QuestionVersion) -> ReviewQuestionOut:
    opts = (
        await db.scalars(
            select(QuestionOption)
            .where(QuestionOption.question_version_id == qv.id)
            .order_by(QuestionOption.option_key)
        )
    ).all()
    sol = await db.scalar(
        select(QuestionSolution.explanation_markdown).where(
            QuestionSolution.question_version_id == qv.id
        )
    )
    meta = qv.ai_metadata_jsonb or {}
    return ReviewQuestionOut(
        question_id=q.id,
        status=q.status,
        stem=qv.stem_markdown,
        difficulty=qv.difficulty,
        options=[
            ReviewOptionOut(key=o.option_key, text=o.content_markdown, is_correct=o.is_correct)
            for o in opts
        ],
        explanation=sol,
        checks=[str(c) for c in meta.get("checks", [])],
        created_at=q.created_at,
    )


@content_studio_router.get(
    "/chapters/{chapter_id}/questions", response_model=list[ReviewQuestionOut]
)
async def review_chapter_questions(
    chapter_id: UUID,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> list[ReviewQuestionOut]:
    """Admin review: AI-generated questions of a chapter WITH keys (never a student route)."""
    _require_content_admin(user, _settings(request))
    rows = (
        await db.execute(
            select(Question, QuestionVersion)
            .join(QuestionVersion, QuestionVersion.id == Question.current_version_id)
            .where(
                QuestionVersion.chapter_id == chapter_id,
                QuestionVersion.ai_generated.is_(True),
                Question.deleted_at.is_(None),
            )
            .order_by(Question.created_at.desc())
        )
    ).all()
    out = [await _to_review(db, q, qv) for q, qv in rows]
    return out


@content_studio_router.post("/questions/{question_id}/withdraw", response_model=ReviewQuestionOut)
async def withdraw_question(
    question_id: UUID,
    payload: WithdrawRequest,
    request: Request,
    user: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> ReviewQuestionOut:
    """Archive an AI-generated question: it disappears from practice, quizzes and new mocks.

    Attempts and assessments that already pinned this version keep their history.
    """
    _require_content_admin(user, _settings(request))
    row = (
        await db.execute(
            select(Question, QuestionVersion)
            .join(QuestionVersion, QuestionVersion.id == Question.current_version_id)
            .where(Question.id == question_id, Question.deleted_at.is_(None))
        )
    ).first()
    if row is None or not row[1].ai_generated:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="QUESTION_NOT_FOUND",
            message="AI-generated question not found.",
        )
    q, qv = row
    previous = q.status
    q.status = "ARCHIVED"
    meta = dict(qv.ai_metadata_jsonb or {})
    meta["withdrawn"] = {
        "by": str(user.id),
        "reason": payload.reason,
        "at": datetime.now(UTC).isoformat(),
    }
    qv.ai_metadata_jsonb = meta
    write_audit_log(
        db,
        actor_id=user.id,
        actor_role=",".join(user.roles) or "student",
        action="question.withdrawn",
        resource_type="question",
        resource_id=str(q.id),
        metadata={"previous_status": previous, "reason": payload.reason},
    )
    await db.commit()
    return await _to_review(db, q, qv)
