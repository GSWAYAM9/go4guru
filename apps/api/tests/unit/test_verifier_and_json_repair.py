"""Regression tests for maths parsing (homework checking) and LLM JSON repair (AI tutor)."""

from __future__ import annotations

import pytest
from src.modules.ai.json_repair import parse_model_json
from src.modules.ai.verifier import verify_math_expression
from src.modules.homework.evaluator import _extract_primary_math_equation


@pytest.mark.parametrize(
    ("expr", "expected"),
    [
        ("2x = 14", "x = [7]"),
        ("2x + 4 = 10", "x = [3]"),
        ("3(x+1) = 12", "x = [3]"),
        ("(x+1)(x-1) = 0", "x = [-1, 1]"),
        ("9e9*2e-6*3e-6/0.3^2", "0.600000000000000"),  # scientific notation is not Euler's e
        ("1.6e+3*2", "3200.00000000000"),
    ],
)
def test_verifier_parses_implicit_products_and_scientific_notation(
    expr: str, expected: str
) -> None:
    r = verify_math_expression(expr)
    assert r.verified and r.computed_value == expected


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Solve x + 5 = 0", "x + 5 = 0"),
        ("Find x if 2x + 3 = 11", "2x + 3 = 11"),
        ("sin(x) = 0", "sin(x) = 0"),
        ("x = 5", "x = 5"),
    ],
)
def test_homework_equation_extraction_drops_instruction_words(text: str, expected: str) -> None:
    assert _extract_primary_math_equation(text) == expected


def test_model_json_repair_handles_single_backslash_latex() -> None:
    broken = (
        '```json\n{"stem": "EMF $\\frac{1}{2} B \\omega L^2$, $\\theta$", "note": "a\\nb"}\n```'
    )
    assert parse_model_json(broken) == {
        "stem": "EMF $\\frac{1}{2} B \\omega L^2$, $\\theta$",
        "note": "a\nb",
    }
    assert parse_model_json('{"s": "$\\\\frac{1}{2}$"}') == {"s": "$\\frac{1}{2}$"}
    assert parse_model_json('[{"index": 0}]') == [{"index": 0}]
    assert parse_model_json("no json") is None


def test_parse_model_json_chemistry_latex_and_trailing_text() -> None:
    assert parse_model_json(r'{"a": "gas \uparrow and °C"}') == {"a": "gas \\uparrow and °C"}
    assert parse_model_json('{"a": 1}\nThat is all.') == {"a": 1}
    assert parse_model_json(r'{"a": "\nu = 5\nNext"}') == {"a": "\\nu = 5\nNext"}


def test_parse_model_json_salvages_cut_off_question_list() -> None:
    raw = r'{"topics": ["T"], "questions": [{"stem": "x \frac{1}{2}"}, {"stem": "half'
    assert parse_model_json(raw) == {"topics": ["T"], "questions": [{"stem": "x \\frac{1}{2}"}]}


def test_parse_model_json_mixed_single_and_double_backslashes() -> None:
    raw = r'{"a": "\\left( \frac{1}{2} \right) \\vec{a} \vec{b} \sqrt{2} \\\\ row"}'
    assert parse_model_json(raw) == {
        "a": "\\left( \\frac{1}{2} \\right) \\vec{a} \\vec{b} \\sqrt{2} \\\\ row"
    }


def test_tutor_reply_with_single_backslash_latex_is_parsed_not_shown_raw() -> None:
    from src.modules.ai.orchestrator import _structured_from_llm
    from src.modules.ai.provider import _try_parse_json

    raw = (
        '{"answer_markdown": "$\\text{F} = m \\times a$ so $a = \\frac{10}{2}$", '
        '"follow_up_questions": []}'
    )
    out = _structured_from_llm(_try_parse_json(raw), raw)
    assert out.answer_markdown == "$\\text{F} = m \\times a$ so $a = \\frac{10}{2}$"

    cut_off = '{"answer_markdown": "### Steps\\n\\nUse $F = ma$ and'
    out = _structured_from_llm(_try_parse_json(cut_off), cut_off)
    assert out.answer_markdown == "### Steps\n\nUse $F = ma$ and"
    assert not out.answer_markdown.startswith("{")
