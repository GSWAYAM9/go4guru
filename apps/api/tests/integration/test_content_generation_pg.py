"""Curriculum seed + verified AI question generation + student practice, end to end (ADR-014)."""

from __future__ import annotations

from typing import Any

from httpx import AsyncClient
from sqlalchemy import select, text
from src.core.config import Settings
from src.modules.ai.provider import ProviderInvocationRequest, ProviderInvocationResult
from src.modules.assessment.public import seed_exam_syllabi
from src.modules.curriculum.public import seed_ncert_curriculum
from src.modules.question_bank.generator import generate_chapter_questions
from src.modules.question_bank.models import Question

from tests.integration.conftest import register_and_login


def _q(stem: str, options: list[str], key: int, expr: str | None = None, topic: str = "Kinematics"):
    return {
        "topic": topic,
        "stem": stem,
        "options": options,
        "correct_index": key,
        "difficulty": "medium",
        "explanation": "Because the relation follows directly from the definition used here.",
        "steps": ["Write the relation", "Substitute values"],
        "hint": "Start from the defining equation.",
        "common_mistake": "Mixing up units.",
        "answer_expression": expr,
    }


WRITER = {
    "topics": ["Kinematics", "Equations of motion"],
    "questions": [
        # 1. good numerical: v = u + at = 2 + 3*4 = 14
        _q(
            "A body starts at 2 m/s and accelerates at 3 m/s^2 for 4 s. Final speed?",
            ["10 m/s", "14 m/s", "12 m/s", "24 m/s"],
            1,
            "2 + 3*4",
        ),
        # 2. wrong key: s = ut + 0.5at^2 = 0 + 0.5*2*9 = 9, keyed 18
        _q(
            "From rest with a = 2 m/s^2, distance covered in 3 s is?",
            ["9 m", "18 m", "6 m", "3 m"],
            1,
            "0.5*2*3^2",
        ),
        # 3. conceptual, examiner disagrees -> dropped
        _q(
            "Which quantity is a scalar among the following physical quantities?",
            ["Velocity", "Displacement", "Speed", "Acceleration"],
            0,
        ),
        # 4. banned option text
        _q(
            "Which of these is a vector quantity in kinematics?",
            ["Velocity", "Displacement", "Acceleration", "All of the above"],
            3,
        ),
        # 5. good conceptual
        _q(
            "The slope of a position-time graph gives which quantity?",
            ["Acceleration", "Velocity", "Displacement", "Jerk"],
            1,
            topic="Graphs of motion",
        ),
    ],
}


class FakeGateway:
    def __init__(self, examiner: dict[str, Any] | None) -> None:
        self.examiner = examiner
        self.calls: list[str] = []

    async def invoke_or_fallback(
        self, req: ProviderInvocationRequest, preferred_provider: str = "auto"
    ):
        is_writer = "paper setter" in req.system_instruction
        self.calls.append("writer" if is_writer else "examiner")
        payload = WRITER if is_writer else self.examiner
        if payload is None:
            return None, ["down"]
        return (
            ProviderInvocationResult(
                provider="gemini",
                model_id="fake-model",
                raw_text="{}",
                parsed_json=payload,
                tokens_in=1,
                tokens_out=1,
                latency_ms=1,
                is_fallback=False,
            ),
            [],
        )


async def test_seed_generate_and_practice(client: AsyncClient, db_session: Any) -> None:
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

    chapter = next(c for c in result.chapters if c.code == "PHY11-02")
    headers, user = await register_and_login(client, "student")

    # Examiner unavailable -> nothing is published.
    down = FakeGateway(examiner=None)
    rep = await generate_chapter_questions(
        db_session, Settings(), chapter.chapter_id, created_by=user["id"], gateway=down
    )
    assert rep.published == 0 and "examiner unavailable" in (rep.error or "")

    # Survivors after structural + SymPy checks: Q1, Q3, Q5 (indices 0, 1, 2).
    # Examiner agrees with Q1 (B) and Q5 (B), disagrees on Q3 (picks C, the true scalar).
    gw = FakeGateway(
        examiner={
            "answers": [
                {"index": 0, "choice": "B", "valid": True},
                {"index": 1, "choice": "C", "valid": True},
                {"index": 2, "choice": "B", "valid": True},
            ]
        }
    )
    rep = await generate_chapter_questions(
        db_session, Settings(), chapter.chapter_id, created_by=user["id"], gateway=gw
    )
    assert gw.calls == ["writer", "examiner"]
    assert rep.published == 2, rep.rejected
    joined = " | ".join(rep.rejected)
    assert "key 18 != recomputed 9" in joined
    assert "all/none of the above" in joined
    assert "examiner chose C not A" in joined

    # Re-running publishes nothing new: duplicates are detected by canonical hash.
    rep2 = await generate_chapter_questions(
        db_session, Settings(), chapter.chapter_id, created_by=user["id"], gateway=gw
    )
    assert rep2.published == 0 and any(r.startswith("duplicate") for r in rep2.rejected)

    prov = (
        await db_session.execute(
            text(
                "SELECT qp.source_type, qp.is_pyq, qv.ai_generated, qv.topic_id IS NOT NULL "
                "FROM question_provenance qp JOIN questions q ON q.id = qp.question_id "
                "JOIN question_versions qv ON qv.id = q.current_version_id"
            )
        )
    ).all()
    assert prov and all(r[0] == "ai_generated" and r[1] is False and r[2] is True for r in prov)
    assert all(r[3] for r in prov)

    # Student practices the generated chapter through the real API.
    s = await client.post(
        "/api/v1/practice/sessions",
        headers=headers,
        json={"chapter_id": str(chapter.chapter_id), "limit": 10},
    )
    assert s.status_code == 201, s.text
    sess = s.json()
    assert len(sess["questions"]) == 2
    q0 = sess["questions"][0]
    assert "correct_answer_jsonb" not in q0 or q0.get("correct_answer_jsonb") is None
    stem_to_key = {"Final speed": "B", "slope": "B"}
    key = next(v for k, v in stem_to_key.items() if k in q0["stem_markdown"])
    att = await client.post(
        f"/api/v1/practice/sessions/{sess['id']}/attempts",
        headers=headers,
        json={"question_id": q0["question_id"], "response_jsonb": {"selected_key": key}},
    )
    assert att.status_code == 200, att.text
    assert att.json()["is_correct"] is True
    assert att.json()["explanation_markdown"]

    # Content Studio: a plain student cannot bulk-generate, but can read status.
    st = await client.get("/api/v1/content-studio/status", headers=headers)
    assert st.status_code == 200 and st.json()["can_generate"] is False
    assert st.json()["questions_published"] == 2
    gen = await client.post("/api/v1/content-studio/generate-next", headers=headers, json={})
    assert gen.status_code == 403

    count = len((await db_session.scalars(select(Question.id))).all())
    assert count == 2

    # A Biology question must never appear in a JEE mock, but does appear in a NEET mock.
    bio = next(c for c in result.chapters if c.code == "BIO12-05")
    bio_items = {
        "topics": ["Replication"],
        "questions": [
            _q(
                "The enzyme that joins Okazaki fragments during DNA replication is:",
                ["DNA ligase", "Helicase", "Primase", "Topoisomerase"],
                0,
                topic="Replication",
            ),
        ],
    }

    class BioGateway(FakeGateway):
        async def invoke_or_fallback(
            self, req: ProviderInvocationRequest, preferred_provider="auto"
        ):
            if "paper setter" in req.system_instruction:
                return (
                    ProviderInvocationResult(
                        provider="gemini",
                        model_id="fake",
                        raw_text="{}",
                        parsed_json=bio_items,
                        tokens_in=1,
                        tokens_out=1,
                        latency_ms=1,
                        is_fallback=False,
                    ),
                    [],
                )
            return await super().invoke_or_fallback(req, preferred_provider)

    rep_bio = await generate_chapter_questions(
        db_session,
        Settings(),
        bio.chapter_id,
        created_by=user["id"],
        gateway=BioGateway(examiner={"answers": [{"index": 0, "choice": "A", "valid": True}]}),
    )
    assert rep_bio.published == 1
    jee = await client.post("/api/v1/exam-prep/JEE_MAIN/mocks/generate", headers=headers, json={})
    assert jee.status_code == 201, jee.text
    assert jee.json()["question_count"] == 2  # the two Physics questions only
    neet = await client.post("/api/v1/exam-prep/NEET/mocks/generate", headers=headers, json={})
    assert neet.status_code == 201, neet.text
    assert neet.json()["question_count"] == 3  # Physics + Biology


async def test_admin_review_and_withdraw(client: AsyncClient, db_session: Any) -> None:
    result = await seed_ncert_curriculum(db_session)
    chapter = next(c for c in result.chapters if c.code == "PHY11-03")
    student_headers, _student = await register_and_login(client, "student")
    admin_headers, admin = await register_and_login(client, "student")
    client.app_state.settings.content_admin_emails = admin["email"]  # type: ignore[attr-defined]

    reworded = {
        "topics": WRITER["topics"],
        "questions": [{**q, "stem": "(Review set) " + q["stem"]} for q in WRITER["questions"]],
    }

    class ReviewGateway(FakeGateway):
        async def invoke_or_fallback(
            self, req: ProviderInvocationRequest, preferred_provider: str = "auto"
        ):
            if "paper setter" in req.system_instruction:
                return (
                    ProviderInvocationResult(
                        provider="gemini",
                        model_id="fake",
                        raw_text="{}",
                        parsed_json=reworded,
                        tokens_in=1,
                        tokens_out=1,
                        latency_ms=1,
                        is_fallback=False,
                    ),
                    [],
                )
            return await super().invoke_or_fallback(req, preferred_provider)

    gw = ReviewGateway(
        examiner={
            "answers": [
                {"index": 0, "working": "v = 2 + 12", "choice": "B", "valid": True},
                {"index": 1, "working": "speed", "choice": "C", "valid": True},
                {"index": 2, "working": "slope of x-t", "choice": "Option B", "valid": True},
            ]
        }
    )
    rep = await generate_chapter_questions(
        db_session, Settings(), chapter.chapter_id, created_by=admin["id"], gateway=gw
    )
    assert rep.published == 2

    url = f"/api/v1/content-studio/chapters/{chapter.chapter_id}/questions"
    assert (await client.get(url, headers=student_headers)).status_code == 403
    listed = await client.get(url, headers=admin_headers)
    assert listed.status_code == 200, listed.text
    items = listed.json()
    assert len(items) == 2 and all(any(o["is_correct"] for o in i["options"]) for i in items)
    target = items[0]["question_id"]

    denied = await client.post(
        f"/api/v1/content-studio/questions/{target}/withdraw",
        headers=student_headers,
        json={"reason": "wrong key"},
    )
    assert denied.status_code == 403
    w = await client.post(
        f"/api/v1/content-studio/questions/{target}/withdraw",
        headers=admin_headers,
        json={"reason": "Answer key is wrong"},
    )
    assert w.status_code == 200, w.text
    assert w.json()["status"] == "ARCHIVED"

    s = await client.post(
        "/api/v1/practice/sessions",
        headers=student_headers,
        json={"chapter_id": str(chapter.chapter_id), "limit": 10},
    )
    assert s.status_code == 201
    assert [q["question_id"] for q in s.json()["questions"]] == [items[1]["question_id"]]
    audit = (
        await db_session.execute(
            text("SELECT count(*) FROM audit_logs WHERE action = 'question.withdrawn'")
        )
    ).scalar()
    assert audit == 1
