"""Idempotent exam-syllabus seed: map curriculum chapters to exam tracks (ADR-014).

Rows are written under each track's *active* pattern (same ordering the Exam Prep service uses)
with audit_verified=false: the mapping comes from subject coverage of the NCERT books and has not
been audited line-by-line against the official NTA / CBSE syllabus documents.
"""

from __future__ import annotations

from collections.abc import Iterable
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.assessment.exam_prep_models import ExamSyllabusChapter
from src.modules.assessment.models import ExamPattern
from src.modules.curriculum.public import get_exam_track_by_code

SEED_NOTE = (
    "Mapped from NCERT chapter coverage; pending audit against the official syllabus document."
)


async def seed_exam_syllabi(
    db: AsyncSession, chapters: Iterable[tuple[UUID, UUID, tuple[str, ...]]]
) -> int:
    """chapters: (chapter_id, subject_id, exam track codes). Returns rows created."""
    track_cache: dict[str, tuple[UUID, str] | None] = {}

    async def resolve(code: str) -> tuple[UUID, str] | None:
        if code not in track_cache:
            track = await get_exam_track_by_code(db, code)
            pattern = None
            if track is not None:
                pattern = await db.scalar(
                    select(ExamPattern)
                    .where(ExamPattern.exam_track_id == track.id)
                    .order_by(
                        ExamPattern.is_active.desc(),
                        ExamPattern.effective_year.desc(),
                        ExamPattern.created_at.desc(),
                    )
                    .limit(1)
                )
            track_cache[code] = (track.id, pattern.version_label) if track and pattern else None
        return track_cache[code]

    created = 0
    for chapter_id, subject_id, codes in chapters:
        for code in codes:
            resolved = await resolve(code)
            if resolved is None:
                continue
            track_id, label = resolved
            exists = await db.scalar(
                select(ExamSyllabusChapter.id).where(
                    ExamSyllabusChapter.exam_track_id == track_id,
                    ExamSyllabusChapter.pattern_version_label == label,
                    ExamSyllabusChapter.chapter_id == chapter_id,
                )
            )
            if exists is not None:
                continue
            db.add(
                ExamSyllabusChapter(
                    exam_track_id=track_id,
                    pattern_version_label=label,
                    subject_id=subject_id,
                    chapter_id=chapter_id,
                    priority_tier="core",
                    syllabus_status="included",
                    notes=SEED_NOTE,
                    audit_verified=False,
                )
            )
            created += 1
    await db.commit()
    return created
