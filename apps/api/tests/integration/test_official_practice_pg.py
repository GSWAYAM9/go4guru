"""Official SAT/ACT practice index against real PostgreSQL (ADR-039)."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from fractions import Fraction
from pathlib import Path
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient
from src.core.config import Settings
from src.core.database import DatabaseManager
from src.main import create_app

from tests.conftest import StubCheck
from tests.integration.conftest import register_and_login
from tests.integration.test_phase1_e2e_pg import pg18_database_url  # noqa: F401

SEED = (
    Path(__file__).resolve().parents[2]
    / "src/modules/question_bank/seed_data/official_practice_index.json"
)
STYLE_ROWS = json.loads((SEED.parent / "exam_style_questions.json").read_text(encoding="utf-8"))
ALLOWED_KEYS = {
    "exam",
    "section",
    "domain",
    "skill",
    "difficulty",
    "question_format",
    "exam_year",
    "official_ref",
    "source_label",
    "official_url",
}


@pytest.fixture
async def client(pg18_database_url: str, tmp_path: Any) -> AsyncIterator[AsyncClient]:  # noqa: F811
    settings = Settings(
        app_env="test",
        database_url=pg18_database_url,
        jwt_secret_key="integration-fixture-jwt-secret-key-0123456789",
        storage_local_dir=str(tmp_path / "private_storage"),
    )
    app = create_app(settings_override=settings)
    app.state.db = DatabaseManager(settings=settings)
    app.state.redis = StubCheck(healthy=True)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://testserver") as c:
            c.app_state = app.state  # type: ignore[attr-defined]
            yield c
    finally:
        await app.state.db.dispose()


def test_seed_is_metadata_only() -> None:
    rows = json.loads(SEED.read_text(encoding="utf-8"))
    assert len(rows) == 4556
    banned = {"question", "stem", "passage", "options", "answer", "explanation", "rationale"}
    for r in rows:
        assert not banned & set(r), r
        assert all(len(str(v)) < 120 for v in r.values())
        assert r["official_url"].startswith(
            (
                "https://satsuitequestionbank.collegeboard.org/",
                "https://www.act.org/",
                "https://eric.ed.gov/",
            )
        )
    assert not any("agieval" in json.dumps(r).lower() for r in rows)


async def test_requires_sign_in(client: AsyncClient) -> None:
    assert (await client.get("/api/v1/official-practice/summary")).status_code == 401
    assert (await client.get("/api/v1/official-practice/items")).status_code == 401


async def test_summary_counts_and_facets(client: AsyncClient) -> None:
    headers, _ = await register_and_login(client, "student")
    res = await client.get("/api/v1/official-practice/summary", headers=headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["total"] == 4556
    assert {f["value"]: f["count"] for f in body["exams"]} == {"SAT": 4097, "ACT": 459}
    assert [f["value"] for f in body["difficulties"]] == ["easy", "medium", "hard"]
    assert "not PYQs" in body["notice"]

    sat = (
        await client.get(
            "/api/v1/official-practice/summary",
            params={"exam": "SAT", "section": "Mathematics", "difficulty": "hard"},
            headers=headers,
        )
    ).json()
    assert 0 < sat["total"] < 4097
    assert {s["source"] for s in sat["sources"]} == {"collegeboard_question_bank"}
    # A facet is not narrowed by its own filter: every difficulty is still offered.
    assert {f["value"] for f in sat["difficulties"]} == {"easy", "medium", "hard"}
    assert sum(f["count"] for f in sat["domains"]) == sat["total"]


async def test_items_page_has_no_question_content(client: AsyncClient) -> None:
    headers, _ = await register_and_login(client, "student")
    res = await client.get(
        "/api/v1/official-practice/items",
        params={"exam": "ACT", "limit": 200},
        headers=headers,
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["total"] == 459
    assert len(body["items"]) == 200
    for item in body["items"]:
        assert set(item) == ALLOWED_KEYS
        assert item["exam"] == "ACT"

    page2 = (
        await client.get(
            "/api/v1/official-practice/items",
            params={"exam": "ACT", "limit": 200, "offset": 400},
            headers=headers,
        )
    ).json()
    assert len(page2["items"]) == 59


async def test_rejects_bad_filters(client: AsyncClient) -> None:
    headers, _ = await register_and_login(client, "student")
    for params in ({"exam": "GRE"}, {"difficulty": "brutal"}, {"limit": 500}):
        res = await client.get("/api/v1/official-practice/items", params=params, headers=headers)
        assert res.status_code == 422, params


async def test_exam_style_seed_list_and_check(client: AsyncClient) -> None:
    from src.modules.question_bank.public import seed_exam_style_questions

    state = client.app_state  # type: ignore[attr-defined]
    async with state.db.session_factory() as db:
        first = await seed_exam_style_questions(db)
    async with state.db.session_factory() as db:
        again = await seed_exam_style_questions(db)
    assert first.read == again.read >= 300
    assert again.inserted == 0

    headers, _ = await register_and_login(client, "student")
    summary = (await client.get("/api/v1/exam-style-practice/summary", headers=headers)).json()
    assert summary["total"] == first.read
    assert "not previous-year papers" in summary["notice"]

    page = (
        await client.get(
            "/api/v1/exam-style-practice/questions",
            params={"exam": "SAT", "difficulty": "hard", "limit": 20},
            headers=headers,
        )
    ).json()
    assert page["items"]
    for item in page["items"]:
        assert item["is_pyq"] is False
        assert item["label"] == "Nilaa AI original practice"
        assert not {"answer_key", "answer_value", "explanation"} & set(item)

    seed = {r["code"]: r for r in STYLE_ROWS}
    mcq = next(r for r in seed.values() if r["question_format"] == "multiple_choice")
    wrong = next(k for k in "ABCD" if k != mcq["answer_key"])
    url = f"/api/v1/exam-style-practice/questions/{mcq['code']}/check"
    ok = (
        await client.post(url, json={"answer": mcq["answer_key"].lower()}, headers=headers)
    ).json()
    assert ok["correct"] is True and ok["explanation"]
    bad = (await client.post(url, json={"answer": wrong}, headers=headers)).json()
    assert bad["correct"] is False and bad["answer_key"] == mcq["answer_key"]

    grid = next(r for r in seed.values() if r["question_format"] == "grid_in")
    gurl = f"/api/v1/exam-style-practice/questions/{grid['code']}/check"
    decimal = str(float(Fraction(grid["answer_value"])))
    assert (await client.post(gurl, json={"answer": decimal}, headers=headers)).json()["correct"]
    assert not (await client.post(gurl, json={"answer": "123456"}, headers=headers)).json()[
        "correct"
    ]

    missing = await client.post(
        "/api/v1/exam-style-practice/questions/NOPE/check", json={"answer": "A"}, headers=headers
    )
    assert missing.status_code == 404
    assert (await client.get("/api/v1/exam-style-practice/questions")).status_code == 401


async def test_sat_act_tutor_session(client: AsyncClient) -> None:
    """A tutor session can be scoped to a SAT/ACT section (ADR-040)."""
    headers, _ = await register_and_login(client, "student")
    res = await client.post(
        "/api/v1/ai/sessions",
        json={"title": "SAT grammar", "exam_track": "SAT", "exam_section": "Reading and Writing"},
        headers=headers,
    )
    assert res.status_code == 201, res.text
    ctx = res.json()["curriculum_context"]
    assert ctx["exam_track"] == "SAT" and ctx["exam_section"] == "Reading and Writing"

    listed = (await client.get("/api/v1/ai/sessions", headers=headers)).json()
    items = listed if isinstance(listed, list) else listed.get("items", [])
    assert any(s["curriculum_context"].get("exam_track") == "SAT" for s in items)

    bad = await client.post(
        "/api/v1/ai/sessions",
        json={"title": "Bad", "exam_track": "SAT", "exam_section": "Science"},
        headers=headers,
    )
    assert bad.status_code == 422


async def test_sat_homework_submission_keeps_exam_track(client: AsyncClient) -> None:
    """Homework AI records the SAT/ACT choice and returns it (ADR-040)."""
    headers, _ = await register_and_login(client, "student")
    created = await client.post(
        "/api/v1/homework/submissions",
        headers=headers,
        data={"title": "SAT algebra", "selected_subject": "mathematics", "exam_track": "SAT"},
        files={
            "files": (
                "q.txt",
                b"Question: Solve 3x + 2 = 11\nStep 1: 3x = 9\nStep 2: x = 3",
                "text/plain",
            )
        },
    )
    assert created.status_code == 201, created.text
    assert created.json()["exam_track"] == "SAT"

    listed = (await client.get("/api/v1/homework/submissions", headers=headers)).json()
    rows = listed if isinstance(listed, list) else listed.get("items", [])
    assert rows[0]["exam_track"] == "SAT"

    bad = await client.post(
        "/api/v1/homework/submissions",
        headers=headers,
        data={"title": "Bad", "exam_track": "GRE"},
        files={"files": ("q.txt", b"x = 1", "text/plain")},
    )
    assert bad.status_code == 422
