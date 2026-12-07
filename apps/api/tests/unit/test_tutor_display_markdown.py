"""Tutor replies stored as raw JSON (before the ADR-015 repair) are shown as answer text."""

from __future__ import annotations

from src.modules.ai.orchestrator import display_markdown

# What older replies look like in the database: the model's whole JSON reply with
# single-backslash LaTeX (invalid JSON escapes such as \t in \text and \t in \times).
STORED = (
    '{\n"answer_markdown": "### Understanding Acceleration\\n\\nImagine you are on a skateboard. '
    "Newton's Second Law says:\\n\\n"
    "$$\\text{Force} = \\text{mass} \\times \\text{acceleration}$$\", "
    '"cited_chunk_ids": [], "follow_up_questions": ["What is inertia?"]}'
).replace("\\\\", "\\")


def test_raw_json_reply_shows_only_the_answer_with_latex_intact() -> None:
    shown = display_markdown(STORED)
    assert not shown.lstrip().startswith("{")
    assert "answer_markdown" not in shown
    assert shown.startswith("### Understanding Acceleration")
    assert r"\text{Force} = \text{mass} \times \text{acceleration}" in shown


def test_cut_off_json_reply_still_shows_the_answer() -> None:
    cut = '{"answer_markdown": "Inertia is the tendency of a body to keep its state of mo'
    assert display_markdown(cut) == "Inertia is the tendency of a body to keep its state of mo"


def test_normal_markdown_is_untouched() -> None:
    text = "### Inertia\n\nA body keeps moving unless a force acts. {braces} stay."
    assert display_markdown(text) == text
    fenced_code = "```python\nprint(1)\n```"
    assert display_markdown(fenced_code) == fenced_code
