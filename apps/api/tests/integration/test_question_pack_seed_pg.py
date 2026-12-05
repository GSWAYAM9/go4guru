"""Deploy-time chapter question pack seed (ADR-023)."""

from __future__ import annotations

from typing import Any

from httpx import AsyncClient
from sqlalchemy import func, select
from src.modules.curriculum.public import seed_ncert_curriculum
from src.modules.question_bank.models import QuestionProvenance, QuestionVersion
from src.modules.question_bank.pack_seed import seed_question_pack, validate_record

from tests.integration.conftest import register_and_login

PACK = [
    {"chapter": "PHY12-01", "type": "mcq_single", "source": "licensed", "difficulty": "easy",
     "stem": "The SI unit of electric flux is", "options": ["N m^2/C", "N/C", "C/m^2", "V/m"],
     "answer": "A", "solution": "Flux = E x area, so N/C x m^2.",
     "origin": {"track": "neet_ug", "paper": "NEET UG 2020", "year": "2020"}},
    {"chapter": "MAT10-05", "type": "numerical", "source": "generated", "difficulty": "medium",
     "stem": "Find the 10th term of the AP 3, 7, 11, ...", "answer": 39, "tolerance": 0},
    {"chapter": "SCI06-04", "type": "mcq_single", "source": "written", "difficulty": "easy",
     "stem": "Which material is attracted by a magnet?",
     "options": ["Iron nail", "Wooden stick", "Plastic scale", "Glass marble"], "answer": "A",
     "origin": {"author": "claude"}},
    # Invalid rows are skipped, never half-inserted.
    {"chapter": "PHY12-01", "type": "mcq_single", "source": "written", "stem": "Bad options",
     "options": ["a", "a", "b", "c"], "answer": "A"},
    {"chapter": "NOPE-01", "type": "numerical", "source": "generated", "stem": "Unknown chapter",
     "answer": 1},
]


def test_validate_record_rejects_broken_rows() -> None:
    assert validate_record(PACK[0]) is None
    assert validate_record(PACK[3]) == "duplicate-options"
    assert validate_record({**PACK[0], "answer": "E"}) == "answer"
    assert validate_record({**PACK[1], "answer": "x"}) == "answer"
    assert validate_record({**PACK[0], "source": "scraped"}) == "source"


async def test_pack_seed_inserts_publishes_and_is_idempotent(
    client: AsyncClient, db_session: Any
) -> None:
    await seed_ncert_curriculum(db_session)
    first = await seed_question_pack(db_session, PACK)
    assert first.inserted == 3
    assert first.skipped_invalid == 2 and first.unknown_chapters == {"NOPE-01"}

    again = await seed_question_pack(db_session, PACK)
    assert again.inserted == 0 and again.skipped_existing == 3

    stems = [r["stem"] for r in PACK]
    assert (
        await db_session.scalar(
            select(func.count(QuestionVersion.id)).where(QuestionVersion.stem_markdown.in_(stems))
        )
        == 3
    )
    written = await db_session.scalar(
        select(QuestionVersion).where(QuestionVersion.stem_markdown.like("Which material%"))
    )
    assert written.ai_generated is True
    assert written.ai_metadata_jsonb["needs_human_review"] is True
    ours = select(QuestionVersion.question_id).where(QuestionVersion.stem_markdown.in_(stems))
    provs = (
        await db_session.scalars(
            select(QuestionProvenance).where(QuestionProvenance.question_id.in_(ours))
        )
    ).all()
    assert {p.source_type for p in provs} == {"licensed", "original", "ai_generated"}
    assert not any(p.is_pyq for p in provs)  # never presented as a verified past-year question

    # Students see the questions in the practice chapter list and can build a quiz from them.
    headers, _ = await register_and_login(client, "student")
    chapters = (await client.get("/api/v1/questions/chapters", headers=headers)).json()
    counts = {c["title"]: c["published"] for c in chapters if c["published"]}
    # Other integration tests may share this database, so check our three chapters only.
    for title in ("Electric Charges and Fields", "Arithmetic Progressions", "Exploring Magnets"):
        assert counts.get(title, 0) >= 1
    ap = next(c for c in chapters if c["title"] == "Arithmetic Progressions")
    quiz = await client.post(
        "/api/v1/quizzes/generate",
        headers=headers,
        json={"title": "AP quiz", "chapter_id": ap["chapter_id"], "question_count": 1},
    )
    assert quiz.status_code == 201, quiz.text
