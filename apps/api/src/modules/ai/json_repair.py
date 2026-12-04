"""Tolerant parsing of JSON replies from LLMs that write LaTeX inside JSON strings.

Models often write ``\\frac``, ``\\theta`` or ``\\left`` with ONE backslash inside a JSON
string. Some of those are invalid escapes (the whole reply fails to parse) and some are valid
escapes that silently decode to control characters (``\\t`` + "ext"). Shared by the tutor
orchestrator and the question generator.
"""

from __future__ import annotations

import json
import re
from typing import Any

# One escape sequence at a time, so an already-doubled backslash ("\\\\left") is never split.
# \nu, \neq, \nabla... written with one backslash would decode to newline + letters;
# \uparrow, \underline are invalid \u escapes; \left, \vec, \sqrt are invalid escapes.
_ESCAPE = re.compile(
    r"\\(\\|u[0-9a-fA-F]{4}|.)",
    re.DOTALL,
)
_NEWLINE_LATEX_TAIL = re.compile(r"(?:u|eq|e|abla|eg|ot|otin|ewline)(?![A-Za-z])")


def _repair_escape(m: re.Match[str]) -> str:
    seq = m.group(1)
    if seq == "\\" or (seq.startswith("u") and len(seq) == 5):
        return m.group(0)
    if seq == "n" and _NEWLINE_LATEX_TAIL.match(m.string, m.end()):
        return "\\\\n"  # LaTeX command such as \nu
    if seq in '"/bfnrt':
        return m.group(0)
    return "\\\\" + seq


_LATEX_CONTROL = {"\f": "\\f", "\b": "\\b", "\t": "\\t", "\r": "\\r", "\v": "\\v"}


def _restore_latex(value: Any) -> Any:
    """\\frac, \\theta, \\beta written with ONE backslash decode to control characters."""
    if isinstance(value, str):
        for ch, latex in _LATEX_CONTROL.items():
            value = value.replace(ch, latex)
        return value
    if isinstance(value, list):
        return [_restore_latex(v) for v in value]
    if isinstance(value, dict):
        return {k: _restore_latex(v) for k, v in value.items()}
    return value


def parse_model_json(raw: str) -> Any:
    """Parse a model's JSON reply, repairing single-backslash LaTeX (\\omega, \\frac)."""
    text = raw.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else ""
        text = text.rsplit("```", 1)[0]
    start = min((i for i in (text.find("{"), text.find("[")) if i >= 0), default=-1)
    if start < 0:
        return None
    text = text[start:]
    repaired = _ESCAPE.sub(_repair_escape, text)
    decoder = json.JSONDecoder()
    for candidate in (repaired, text):
        try:
            # raw_decode tolerates prose or a second object after the JSON.
            return _restore_latex(decoder.raw_decode(candidate)[0])
        except ValueError:
            continue
    return _salvage_questions(repaired)


def _salvage_questions(text: str) -> dict[str, Any] | None:
    """Keep the complete question objects of a reply that was cut off mid-array."""
    decoder = json.JSONDecoder()
    key = text.find('"questions"')
    if key < 0:
        return None
    pos = text.find("[", key)
    if pos < 0:
        return None
    questions: list[Any] = []
    pos += 1
    while True:
        nxt = text.find("{", pos)
        if nxt < 0:
            break
        try:
            obj, end = decoder.raw_decode(text, nxt)
        except ValueError:
            break
        questions.append(obj)
        pos = end
    if not questions:
        return None
    topics: list[Any] = []
    t = text.find('"topics"')
    if 0 <= t < key:
        try:
            topics = decoder.raw_decode(text, text.find("[", t))[0]
        except ValueError:
            topics = []
    salvaged: dict[str, Any] = _restore_latex({"topics": topics, "questions": questions})
    return salvaged


def extract_string_field(raw: str, key: str) -> str | None:
    """Recover one string field from a JSON reply that could not be parsed (cut off or broken),
    so the student sees the answer text instead of raw JSON."""
    m = re.search(r'"' + re.escape(key) + r'"\s*:\s*"', raw)
    if not m:
        return None
    i = m.end()
    out: list[str] = []
    while i < len(raw):
        ch = raw[i]
        if ch == "\\" and i + 1 < len(raw):
            out.append(raw[i : i + 2])
            i += 2
            continue
        if ch == '"':
            break
        out.append(ch)
        i += 1
    body = _ESCAPE.sub(_repair_escape, "".join(out))
    if body.endswith("\\") and not body.endswith("\\\\"):
        body = body[:-1]
    try:
        value = json.loads('"' + body.replace("\n", "\\n").replace("\t", "\\t") + '"')
    except ValueError:
        return None
    restored: str = _restore_latex(value)
    return restored
