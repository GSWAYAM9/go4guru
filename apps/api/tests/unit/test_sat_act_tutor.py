"""SAT/ACT framing for the AI Tutor (ADR-040)."""

from __future__ import annotations

import pytest
from pydantic import ValidationError
from src.modules.ai.pedagogy import build_pedagogical_plan, build_specialized_prompts
from src.modules.ai.schemas import (
    AiSessionCreateRequest,
    AnonymizedStudentContext,
    CurriculumContext,
    IntentClassification,
)

INTENT = IntentClassification(intent="concept_explain", confidence=0.9)


def test_sat_session_frames_the_tutor_by_the_test() -> None:
    ctx = CurriculumContext(exam_track="SAT", exam_section="Reading and Writing")
    student = AnonymizedStudentContext(grade_number=10, primary_exam_target="jee_main")
    plan = build_pedagogical_plan(
        intent=INTENT, mode_override=None, student_ctx=student, curriculum_ctx=ctx
    )
    assert plan.exam_framing.startswith("SAT, Reading and Writing section")
    assert "CBSE" not in plan.grade_band and "JEE" not in plan.exam_framing
    system, user = build_specialized_prompts(
        plan=plan,
        student_ctx=student,
        curriculum_ctx=ctx,
        chunks=[],
        history_text="",
        scrubbed_query="How do I pick the best transition word?",
    )
    assert "Exam Framing: SAT, Reading and Writing section" in system
    assert user.startswith("Test Preparation: SAT (Reading and Writing)")


def test_cbse_session_is_unchanged() -> None:
    plan = build_pedagogical_plan(
        intent=INTENT,
        mode_override=None,
        student_ctx=AnonymizedStudentContext(grade_number=10),
        curriculum_ctx=CurriculumContext(),
    )
    assert plan.exam_framing.startswith("CBSE Board")


@pytest.mark.parametrize(
    ("track", "section"),
    [("SAT", "Mathematics"), ("SAT", "Reading and Writing"), ("ACT", "Science"), ("ACT", None)],
)
def test_valid_sat_act_sessions(track: str, section: str | None) -> None:
    req = AiSessionCreateRequest(title="Prep", exam_track=track, exam_section=section)
    assert req.exam_track == track


@pytest.mark.parametrize(
    "payload",
    [
        {"exam_track": "GRE"},
        {"exam_track": "SAT", "exam_section": "Science"},
        {"exam_track": "ACT", "exam_section": "Reading and Writing"},
        {"exam_section": "Mathematics"},
    ],
)
def test_invalid_sat_act_sessions(payload: dict[str, str]) -> None:
    with pytest.raises(ValidationError):
        AiSessionCreateRequest(title="Prep", **payload)


def test_tutor_prompt_is_english_only() -> None:
    plan = build_pedagogical_plan(
        intent=INTENT,
        mode_override=None,
        student_ctx=AnonymizedStudentContext(grade_number=9),
        curriculum_ctx=CurriculumContext(),
    )
    system, _ = build_specialized_prompts(
        plan=plan,
        student_ctx=AnonymizedStudentContext(grade_number=9),
        curriculum_ctx=CurriculumContext(),
        chunks=[],
        history_text="",
        scrubbed_query="What is acceleration?",
    )
    assert "English only" in system
    assert "never add Hindi" in system
    assert "bilingual" not in system
