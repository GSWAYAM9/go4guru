"""Deploy-time seed of the chapter question pack (ADR-023).

The pack (``seed_data/pack/*.jsonl.gz``) holds auto-markable practice questions filed under NCERT
chapter codes (e.g. ``PHY12-01``). Each line is one question:

    {"chapter": "PHY12-01", "type": "mcq_single" | "numerical", "stem": "...",
     "options": ["...", "...", "...", "..."], "answer": "B" | 3.5, "tolerance": 0.01,
     "solution": "...", "difficulty": "easy" | "medium" | "hard",
     "source": "licensed" | "generated" | "written", "origin": {...}}

Sources:
  * ``licensed``  - the owner's licensed exam bank (JEE/NEET/CBSE), re-filed by NCERT chapter.
                    Never marked as a verified PYQ (no reviewer has verified provenance).
  * ``generated`` - produced by code from templates; the answer is computed, not written.
  * ``written``   - written by an AI model (Claude). Published as practice with
                    ``ai_generated=true`` and ``needs_human_review=true`` (ADR-014 precedent).

Idempotent: a question whose canonical hash already exists is skipped, so every deploy only adds
what is new. Rows are inserted in batches with plain INSERTs for speed.
"""

from __future__ import annotations

import gzip
import json
import uuid
from collections.abc import Iterable, Iterator
from dataclasses import dataclass, field
from decimal import Decimal
from pathlib import Path
from typing import Any

from sqlalchemy import bindparam, func, insert, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from src.modules.content.public import ensure_source_with_license
from src.modules.curriculum.public import published_chapter_refs
from src.modules.identity.public import ensure_system_user
from src.modules.question_bank.importer import compute_canonical_hash
from src.modules.question_bank.models import (
    Question,
    QuestionOption,
    QuestionProvenance,
    QuestionSolution,
    QuestionVersion,
)

PACK_DIR = Path(__file__).resolve().parent / "seed_data" / "pack"
SYSTEM_EMAIL = "question-pack@system.go4guru.invalid"
BATCH = 400
OPTION_KEYS = ("A", "B", "C", "D")

_SOURCES = {
    "licensed": (
        "Go4Guru licensed exam question bank",
        "licensed_partner",
        "Owner-licensed exam question bank",
        "licensed",
    ),
    "generated": (
        "Go4Guru generated practice questions",
        "original_platform",
        "Go4Guru original content",
        "original",
    ),
    "written": (
        "Go4Guru AI-written practice questions",
        "ai_generated",
        "Go4Guru AI-written content (pending human review)",
        "ai_generated",
    ),
}


@dataclass
class PackSeedResult:
    read: int = 0
    inserted: int = 0
    skipped_existing: int = 0
    skipped_invalid: int = 0
    unknown_chapters: set[str] = field(default_factory=set)
    linked_to_concepts: int = 0


def iter_pack(paths: Iterable[Path] | None = None) -> Iterator[dict[str, Any]]:
    files = sorted(paths) if paths is not None else sorted(PACK_DIR.glob("*.jsonl.gz"))
    for path in files:
        with gzip.open(path, "rt", encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if line:
                    yield json.loads(line)


def validate_record(rec: dict[str, Any]) -> str | None:
    """Return a reason the record cannot be used, or None if it is fine."""
    if not isinstance(rec.get("stem"), str) or len(rec["stem"].strip()) < 5:
        return "stem"
    if rec.get("source") not in _SOURCES:
        return "source"
    if rec.get("type") == "mcq_single":
        opts = rec.get("options")
        if not isinstance(opts, list) or len(opts) != 4:
            return "options"
        if any(not isinstance(o, str) or not o.strip() for o in opts):
            return "options"
        if len({o.strip().lower() for o in opts}) != 4:
            return "duplicate-options"
        if rec.get("answer") not in OPTION_KEYS:
            return "answer"
    elif rec.get("type") == "numerical":
        try:
            float(rec.get("answer"))
        except (TypeError, ValueError):
            return "answer"
    else:
        return "type"
    if rec.get("difficulty", "medium") not in ("easy", "medium", "hard"):
        return "difficulty"
    return None


async def _rights(db: AsyncSession) -> dict[str, tuple[uuid.UUID, uuid.UUID, str]]:
    out: dict[str, tuple[uuid.UUID, uuid.UUID, str]] = {}
    for key, (name, category, licence, source_type) in _SOURCES.items():
        src_id, lic_id = await ensure_source_with_license(
            db, name=name, source_category=category, license_name=licence
        )
        out[key] = (src_id, lic_id, source_type)
    return out


async def _chapter_map(db: AsyncSession) -> dict[str, tuple[uuid.UUID, ...]]:
    refs = await published_chapter_refs(db)
    return {
        code: (
            r.chapter_id,
            r.grade_id,
            r.subject_id,
            r.curriculum_version_id,
            r.topic_id,
            r.concept_id,
        )
        for code, r in refs.items()
    }


def _rows_for(
    rec: dict[str, Any],
    *,
    chapter: tuple[uuid.UUID, ...],
    rights: tuple[uuid.UUID, uuid.UUID, str],
    created_by: uuid.UUID,
    canonical_hash: str,
) -> dict[str, list[dict[str, Any]]]:
    chapter_id, grade_id, subject_id, version_id, topic_id, concept_id = chapter
    source_id, license_id, source_type = rights
    qid, vid = uuid.uuid4(), uuid.uuid4()
    written = rec["source"] == "written"
    origin = rec.get("origin") or {}
    if rec["type"] == "mcq_single":
        correct: dict[str, Any] = {"correct_key": rec["answer"]}
        schema: dict[str, Any] = {"type": "mcq_single", "option_keys": list(OPTION_KEYS)}
    else:
        tol = float(rec.get("tolerance", 0.01))
        correct = {"expected_value": float(rec["answer"]), "tolerance_abs": tol}
        schema = {"type": "numerical"}
        if rec.get("unit"):
            schema["unit"] = rec["unit"]
    out: dict[str, list[dict[str, Any]]] = {
        "questions": [
            {
                "id": qid,
                "canonical_hash": canonical_hash,
                "question_type": rec["type"],
                "status": "PUBLISHED",
                "current_version_id": vid,
                "created_by": created_by,
            }
        ],
        "versions": [
            {
                "id": vid,
                "question_id": qid,
                "version_no": 1,
                "language_code": "en",
                "curriculum_version_id": version_id,
                "grade_id": grade_id,
                "subject_id": subject_id,
                "chapter_id": chapter_id,
                "topic_id": topic_id,
                "concept_id": concept_id,
                "stem_markdown": rec["stem"].strip(),
                "media_jsonb": [],
                "answer_schema_jsonb": schema,
                "correct_answer_jsonb": correct,
                "difficulty": rec.get("difficulty", "medium"),
                "default_marks": Decimal("4.00"),
                "default_negative_marks": (
                    Decimal("1.00") if rec["type"] == "mcq_single" else Decimal("0.00")
                ),
                "estimated_seconds": 90 if rec["type"] == "numerical" else 60,
                "ai_generated": written,
                "ai_metadata_jsonb": (
                    {"needs_human_review": True, "pack_source": "written",
                     "author": origin.get("author", "claude")}
                    if written
                    else {"pack_source": rec["source"]}
                ),
            }
        ],
        "options": [],
        "solutions": [],
        "provenance": [
            {
                "question_id": qid,
                "source_id": source_id,
                "license_id": license_id,
                "source_type": source_type,
                "is_pyq": False,
                "exam_name": (origin.get("paper") or None) if rec["source"] == "licensed" else None,
                "exam_year": (
                    int(origin["year"]) if str(origin.get("year") or "").isdigit() else None
                ),
                "verification_status": "unverified",
            }
        ],
    }
    if rec["type"] == "mcq_single":
        for key, text in zip(OPTION_KEYS, rec["options"], strict=True):
            out["options"].append(
                {
                    "id": uuid.uuid4(),
                    "question_version_id": vid,
                    "option_key": key,
                    "content_markdown": text.strip(),
                    "media_jsonb": [],
                    "is_correct": key == rec["answer"],
                }
            )
    if rec.get("solution"):
        out["solutions"].append(
            {
                "id": uuid.uuid4(),
                "question_version_id": vid,
                "language_code": "en",
                "solution_type": "primary",
                "explanation_markdown": str(rec["solution"]).strip(),
                "steps_jsonb": [],
                "misconception_tags_jsonb": [],
                "rubric_jsonb": {},
            }
        )
    return out


async def seed_question_pack(
    db: AsyncSession, records: Iterable[dict[str, Any]] | None = None
) -> PackSeedResult:
    """Insert every pack question that is not already in the bank."""
    result = PackSeedResult()
    chapters = await _chapter_map(db)
    if not chapters:
        return result  # curriculum not seeded yet
    created_by = await ensure_system_user(db, SYSTEM_EMAIL)
    rights = await _rights(db)
    await db.commit()
    hashes = await db.scalars(
        select(Question.canonical_hash).where(Question.deleted_at.is_(None))
    )
    existing = set(hashes.all())

    pending: dict[str, list[dict[str, Any]]] = {
        "questions": [], "versions": [], "options": [], "solutions": [], "provenance": []
    }

    async def flush() -> None:
        if not pending["questions"]:
            return
        await db.execute(insert(Question), pending["questions"])
        await db.execute(insert(QuestionVersion), pending["versions"])
        if pending["options"]:
            await db.execute(insert(QuestionOption), pending["options"])
        if pending["solutions"]:
            await db.execute(insert(QuestionSolution), pending["solutions"])
        await db.execute(insert(QuestionProvenance), pending["provenance"])
        await db.commit()
        for rows in pending.values():
            rows.clear()

    for rec in records if records is not None else iter_pack():
        result.read += 1
        if validate_record(rec) is not None:
            result.skipped_invalid += 1
            continue
        chapter = chapters.get(rec.get("chapter", ""))
        if chapter is None:
            result.unknown_chapters.add(str(rec.get("chapter")))
            result.skipped_invalid += 1
            continue
        h = compute_canonical_hash(rec["stem"], rec["type"])
        if h in existing:
            result.skipped_existing += 1
            continue
        existing.add(h)
        for table, rows in _rows_for(
            rec, chapter=chapter, rights=rights[rec["source"]], created_by=created_by,
            canonical_hash=h,
        ).items():
            pending[table].extend(rows)
        result.inserted += 1
        if len(pending["questions"]) >= BATCH:
            await flush()
    await flush()
    result.linked_to_concepts = await link_chapter_concepts(db, chapters)
    return result


async def link_chapter_concepts(
    db: AsyncSession, chapters: dict[str, tuple[uuid.UUID | None, ...]] | None = None
) -> int:
    """Point question versions that have no concept at their chapter-level concept (ADR-025).

    Safe to re-run: only rows with ``concept_id IS NULL`` are touched. Returns rows updated.
    """
    chapters = chapters if chapters is not None else await _chapter_map(db)
    params = [
        {"cid": c[0], "tid": c[4], "kid": c[5]} for c in chapters.values() if c[5] is not None
    ]
    if not params:
        return 0
    stmt = (
        update(QuestionVersion)
        .where(
            QuestionVersion.chapter_id == bindparam("cid"),
            QuestionVersion.concept_id.is_(None),
        )
        .values(topic_id=bindparam("tid"), concept_id=bindparam("kid"))
        .execution_options(synchronize_session=False)
    )
    # asyncpg reports no row count for batched updates, so count the rows first.
    pending = int(
        await db.scalar(
            select(func.count(QuestionVersion.id)).where(
                QuestionVersion.concept_id.is_(None),
                QuestionVersion.chapter_id.in_([p["cid"] for p in params]),
            )
        )
        or 0
    )
    if pending == 0:
        return 0
    conn = await db.connection()
    await conn.execute(stmt, params)
    await db.commit()
    return pending
