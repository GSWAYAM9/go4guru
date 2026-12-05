"""My Progress pages work end to end on pack questions (ADR-025).

Practice answers on pack questions must reach concept mastery, missed-question cards, the study
plan, readable analytics events and bookmark previews.
"""

from __future__ import annotations

from typing import Any

from httpx import AsyncClient
from sqlalchemy import func, select, update
from src.modules.curriculum.models import Concept
from src.modules.curriculum.public import seed_ncert_curriculum
from src.modules.question_bank.models import QuestionVersion
from src.modules.question_bank.pack_seed import link_chapter_concepts, seed_question_pack

from tests.integration.conftest import register_and_login

PACK = [
    {"chapter": "PHY12-09", "type": "mcq_single", "source": "generated", "difficulty": "easy",
     "stem": f"Probe optics question {i}: which option is correct?",
     "options": ["right", "wrong one", "wrong two", "wrong three"], "answer": "A",
     "solution": "Option A is right."}
    for i in range(4)
] + [
    {"chapter": "PHY12-09", "type": "numerical", "source": "generated", "difficulty": "medium",
     "stem": "A lens has power 2 D. Find its focal length in cm.", "answer": 50, "tolerance": 0},
]


async def _seed(db: Any) -> None:
    await seed_ncert_curriculum(db)
    await seed_question_pack(db, PACK)


async def test_every_chapter_gets_a_concept_and_pack_questions_link_to_it(
    db_session: Any,
) -> None:
    await _seed(db_session)
    concept = await db_session.scalar(select(Concept).where(Concept.code == "PHY12-09"))
    assert concept is not None and concept.title == "Ray Optics and Optical Instruments"
    unlinked = await db_session.scalar(
        select(func.count(QuestionVersion.id)).where(QuestionVersion.concept_id.is_(None))
    )
    assert unlinked == 0  # every pack question is linked at insert time

    # Re-seeding adds no duplicate concepts.
    n = await db_session.scalar(select(func.count(Concept.id)))
    await seed_ncert_curriculum(db_session)
    assert await db_session.scalar(select(func.count(Concept.id))) == n

    # Questions seeded before concepts existed (production databases) are backfilled.
    ours = QuestionVersion.stem_markdown.in_([r["stem"] for r in PACK])
    await db_session.execute(update(QuestionVersion).where(ours).values(concept_id=None))
    await db_session.commit()
    assert await link_chapter_concepts(db_session) == len(PACK)
    assert await link_chapter_concepts(db_session) == 0  # idempotent
    linked = await db_session.scalars(select(QuestionVersion.concept_id).where(ours))
    assert set(linked.all()) == {concept.id}


async def test_practice_feeds_mastery_revision_analytics_and_bookmarks(
    client: AsyncClient, db_session: Any
) -> None:
    await _seed(db_session)
    headers, _ = await register_and_login(client, "student")
    concept = await db_session.scalar(select(Concept).where(Concept.code == "PHY12-09"))

    sess = await client.post(
        "/api/v1/practice/sessions",
        headers=headers,
        json={"concept_id": str(concept.id), "limit": 5},
    )
    assert sess.status_code == 201, sess.text
    session = sess.json()
    assert len(session["questions"]) == 5
    for i, q in enumerate(session["questions"]):
        if q["question_type"] == "numerical":
            resp: dict[str, Any] = {"numeric_value": 50 if i % 2 == 0 else 7}
        else:
            resp = {"selected_key": "A" if i % 2 == 0 else "B"}
        r = await client.post(
            f"/api/v1/practice/sessions/{session['id']}/attempts",
            headers=headers,
            json={"question_id": q["question_id"], "response_jsonb": resp},
        )
        assert r.status_code == 200, r.text

    # Concept mastery is tracked for the chapter and recommendations deep-link to it.
    ov = (await client.post("/api/v1/learning/recompute", headers=headers)).json()
    assert [c["concept_code"] for c in ov["concepts"]] == ["PHY12-09"]
    assert ov["concepts"][0]["attempts_count"] == 5
    routes = [r["action_route"] for r in ov["recommendations"]]
    practice_links = [r for r in routes if r.startswith("/practice")]
    assert all(link == f"/practice?conceptId={concept.id}" for link in practice_links)

    # Weak-chapter alerts are not repeated on every recompute.
    notes1 = (await client.get("/api/v1/notifications", headers=headers)).json()
    await client.post("/api/v1/learning/recompute", headers=headers)
    notes2 = (await client.get("/api/v1/notifications", headers=headers)).json()
    weak = [n for n in notes2 if n.get("notification_type") == "weak_concept_alert"]
    assert len(notes2) == len(notes1) and len(weak) <= 1

    # Missed questions become cards whose back names the correct option text.
    sync = (await client.post("/api/v1/revision/flashcards/sync-missed", headers=headers)).json()
    assert sync["created_count"] == 2
    backs = {c["back_markdown"].split("\n")[0] for c in sync["flashcards"]}
    assert backs <= {"Correct answer: (A) right", "Correct answer: 50"}
    mcq_card = next(c for c in sync["flashcards"] if "(A) right" in c["back_markdown"])
    assert "(B) wrong one" in mcq_card["front_markdown"]
    plan = await client.post(
        "/api/v1/revision/study-plans", headers=headers, json={"daily_minutes_budget": 45}
    )
    assert any(
        it["title"].startswith("Remediate: Ray Optics") for it in plan.json()["items"]
    ), plan.text

    # Analytics events carry the chapter name.
    an = (await client.get("/api/v1/analytics/student/overview", headers=headers)).json()
    assert an["practice_attempts"] == 5
    assert {e["concept_title"] for e in an["recent_events"]} == {
        "Ray Optics and Optical Instruments"
    }

    # Bookmarks return the question wording.
    qid = session["questions"][0]["question_id"]
    bm = await client.post("/api/v1/bookmarks", headers=headers, json={"question_id": qid})
    assert bm.status_code == 201 and bm.json()["stem_markdown"].startswith(
        session["questions"][0]["stem_markdown"][:20]
    )
    listed = (await client.get("/api/v1/bookmarks", headers=headers)).json()
    assert listed[0]["concept_id"] == str(concept.id)
