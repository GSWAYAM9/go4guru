"""Curriculum seed (Classes 6-12) and the practice chapter list endpoint."""

from __future__ import annotations

from typing import Any

from httpx import AsyncClient
from src.modules.assessment.public import seed_exam_syllabi
from src.modules.curriculum.public import seed_ncert_curriculum

from tests.integration.conftest import register_and_login


async def test_seed_and_practice_chapter_list(client: AsyncClient, db_session: Any) -> None:
    result = await seed_ncert_curriculum(db_session)
    assert len(result.chapters) == 315
    rows = await seed_exam_syllabi(
        db_session, [(c.chapter_id, c.subject_id, c.exam_tracks) for c in result.chapters]
    )
    assert rows == 277  # Classes 6-10 carry no exam track yet
    by_code = {c.code: c for c in result.chapters}
    assert by_code["SCI06-01"].grade_number == 6 and by_code["SCI06-01"].exam_tracks == ()
    assert by_code["MAT07-09"].grade_number == 7  # Ganita Prakash Part 2 continues the numbering
    assert by_code["SST10-21"].grade_number == 10
    again = await seed_ncert_curriculum(db_session)
    assert again.created_rows == 0

    # Unauthenticated callers cannot list chapters.
    assert (await client.get("/api/v1/questions/chapters")).status_code == 401

    headers, _ = await register_and_login(client, "student")
    res = await client.get("/api/v1/questions/chapters", headers=headers)
    assert res.status_code == 200, res.text
    chapters = res.json()
    assert len(chapters) == 315
    assert chapters[0]["grade"] == 12 and chapters[-1]["grade"] == 6  # highest class first
    assert {"chapter_id", "title", "subject", "grade", "published"} <= set(chapters[0])
    assert all(c["published"] == 0 for c in chapters)  # nothing published in a fresh database

    # The Content Studio API is gone.
    gone = await client.get("/api/v1/content-studio/status", headers=headers)
    assert gone.status_code == 404
