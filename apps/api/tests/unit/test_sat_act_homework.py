"""SAT/ACT framing in Homework AI marking prompts (ADR-040)."""

from __future__ import annotations

from src.modules.homework.multi_evaluator import _marking_prompts


def test_sat_marking_prompt_uses_test_framing() -> None:
    system, _ = _marking_prompts([], None, "SAT")
    assert "digital SAT" in system
    assert "CBSE" not in system


def test_act_marking_prompt_mentions_optional_science() -> None:
    system, _ = _marking_prompts([], None, "ACT")
    assert "optional Science" in system


def test_default_marking_prompt_is_cbse() -> None:
    system, _ = _marking_prompts([], None)
    assert "CBSE/NCERT" in system
