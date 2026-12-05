"""A tutor answer cut off by the output limit drops the half formula and says so."""

from src.modules.ai.orchestrator import _TUTOR_MAX_TOKENS, _mark_cut_short


def test_unclosed_formula_is_removed_and_note_added():
    out = _mark_cut_short("Check by differentiating: $\\frac{")
    assert "\\frac" not in out
    assert out.startswith("Check by differentiating:")
    assert "cut short" in out


def test_complete_formulas_are_kept():
    out = _mark_cut_short("So $x^2$ is the answer and $y$ too")
    assert "$x^2$" in out and "$y$" in out
    assert out.endswith('Ask "continue" to get the rest._')


def test_budget_leaves_room_for_thinking_models():
    assert _TUTOR_MAX_TOKENS >= 4096
