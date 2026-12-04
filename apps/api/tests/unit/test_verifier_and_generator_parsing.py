"""Regression tests for maths parsing used by homework checking and question generation."""

from __future__ import annotations

import pytest
from src.modules.ai.verifier import verify_math_expression
from src.modules.homework.evaluator import _extract_primary_math_equation
from src.modules.question_bank.generator import (
    GeneratedQuestion,
    numeric_problem,
    option_number,
    structural_problem,
)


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


@pytest.mark.parametrize(
    ("text", "value"),
    [
        ("14 m/s", 14.0),
        ("3.2 \u00d7 10^-19 J", 3.2e-19),
        ("1.6e-19 C", 1.6e-19),
        ("\u22122.5 N", -2.5),
        ("1,200 J", 1200.0),
        ("Velocity", None),
    ],
)
def test_option_number(text: str, value: float | None) -> None:
    got = option_number(text)
    assert (got is None and value is None) or (
        got is not None and value is not None and abs(got - value) <= 1e-12 * max(1, abs(value))
    )


def _q(options: list[str], key: int, expr: str | None) -> GeneratedQuestion:
    return GeneratedQuestion(
        topic="t",
        stem="A sufficiently long question stem?",
        options=options,
        correct_index=key,
        difficulty="medium",
        explanation="An explanation that is long enough.",
        steps=[],
        hint="",
        common_mistake="",
        answer_expression=expr,
    )


def test_numeric_check_accepts_correct_key_and_rejects_wrong_or_ambiguous() -> None:
    assert (
        numeric_problem(_q(["0.6 N", "0.2 N", "6 N", "0.06 N"], 0, "9e9*2e-6*3e-6/0.3^2")) is None
    )
    assert "!=" in (numeric_problem(_q(["9 m", "18 m", "6 m", "3 m"], 1, "0.5*2*3^2")) or "")
    assert "distractor" in (numeric_problem(_q(["9 m", "9.0 m", "6 m", "3 m"], 0, "9")) or "")
    assert numeric_problem(_q(["a", "b", "c", "d"], 0, None)) is None  # conceptual


def test_structural_checks() -> None:
    assert structural_problem(_q(["a", "b", "c", "All of the above"], 3, None))
    assert structural_problem(_q(["a", "a", "c", "d"], 0, None)) == "duplicate options"
    assert structural_problem(_q(["a", "b", "c"], 0, None))
    assert structural_problem(_q(["a", "b", "c", "d"], 4, None)) == "invalid correct_index"
    assert structural_problem(_q(["a", "b", "c", "d"], 2, None)) is None


def test_symbolic_answer_expression_is_left_to_the_examiner() -> None:
    q = _q(["B w L^2 / 2", "B w L^2", "2 B w L^2", "zero"], 0, "B*omega*L^2/2")
    assert numeric_problem(q) is None
    assert q.answer_expression is None  # not stored as a numeric check


@pytest.mark.parametrize(
    ("raw", "letter"),
    [("B", "B"), ("b", "B"), ("Option C", "C"), ("D)", "D"), (1, "B"), ("(a)", "A"), ("none", "")],
)
def test_examiner_choice_parsing(raw: object, letter: str) -> None:
    from src.modules.question_bank.generator import _choice_letter

    assert _choice_letter(raw) == letter


def test_examiner_answers_accept_missing_or_string_indexes() -> None:
    from src.modules.question_bank.generator import _parse_examiner_answers

    got = _parse_examiner_answers({"answers": [{"choice": "A"}, {"index": "1", "choice": "B"}]})
    assert set(got) == {0, 1}
    assert _parse_examiner_answers({"results": [{"index": 0, "choice": "C"}]})[0]["choice"] == "C"
    assert _parse_examiner_answers(None) == {}


def test_model_json_repair_handles_single_backslash_latex() -> None:
    from src.modules.question_bank.generator import parse_model_json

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


def test_formula_options_get_math_delimiters() -> None:
    from src.modules.question_bank.generator import _delimit_math

    assert _delimit_math("\\frac{1}{2} B \\omega L^2") == "$\\frac{1}{2} B \\omega L^2$"
    assert _delimit_math("$\\frac{1}{2}$") == "$\\frac{1}{2}$"
    assert _delimit_math("Dead-beat galvanometer") == "Dead-beat galvanometer"
    assert _delimit_math("44 V") == "44 V"


def test_parse_model_json_chemistry_latex_and_trailing_text() -> None:
    from src.modules.question_bank.generator import parse_model_json

    assert parse_model_json(r'{"a": "gas \uparrow and °C"}') == {"a": "gas \\uparrow and °C"}
    assert parse_model_json('{"a": 1}\nThat is all.') == {"a": 1}
    assert parse_model_json(r'{"a": "\nu = 5\nNext"}') == {"a": "\\nu = 5\nNext"}


def test_parse_model_json_salvages_cut_off_question_list() -> None:
    from src.modules.question_bank.generator import parse_model_json

    raw = r'{"topics": ["T"], "questions": [{"stem": "x \frac{1}{2}"}, {"stem": "half'
    assert parse_model_json(raw) == {"topics": ["T"], "questions": [{"stem": "x \\frac{1}{2}"}]}


def test_parse_model_json_mixed_single_and_double_backslashes() -> None:
    from src.modules.question_bank.generator import parse_model_json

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
