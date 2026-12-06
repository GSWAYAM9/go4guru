"""Helpers for template-generated questions whose answers are computed in code.

A template is a function ``f(rng) -> dict | None`` that returns one question record (or None
to skip an unsuitable random draw). ``fill_chapter`` keeps drawing until the chapter has the
requested number of distinct questions.
"""

from __future__ import annotations

import math
import random
import re
from collections.abc import Callable, Sequence
from fractions import Fraction
from typing import Any

Template = Callable[[random.Random], "dict[str, Any] | None"]
REGISTRY: dict[str, list[Template]] = {}


def chapter(code: str) -> Callable[[Template], Template]:
    def deco(fn: Template) -> Template:
        REGISTRY.setdefault(code, []).append(fn)
        return fn

    return deco


def fmt(x: Any) -> str:
    """Readable number: integers without .0, fractions as a/b, floats to 2 decimals."""
    if isinstance(x, Fraction):
        if x.denominator == 1:
            return str(x.numerator)
        return f"{x.numerator}/{x.denominator}"
    if isinstance(x, float):
        if abs(x - round(x)) < 1e-9:
            return str(round(x))
        return f"{x:.2f}".rstrip("0").rstrip(".")
    return str(x)


def mcq(
    rng: random.Random,
    stem: str,
    correct: Any,
    distractors: Sequence[Any],
    *,
    solution: str,
    difficulty: str = "medium",
    unit: str = "",
) -> dict[str, Any] | None:
    """Four distinct options with exactly one correct; None if distinct options cannot be made."""
    def show(v: Any) -> str:
        if unit == "₹":
            return f"₹{fmt(v)}"
        suffix = (unit if unit in ("°", "%") else f" {unit}") if unit else ""
        return f"{fmt(v)}{suffix}"

    right = show(correct)
    wrong: list[str] = []
    for d in distractors:
        s = show(d)
        if s != right and s not in wrong:
            wrong.append(s)
        if len(wrong) == 3:
            break
    if len(wrong) < 3:
        return None
    opts = [right, *wrong]
    rng.shuffle(opts)
    return {
        "type": "mcq_single",
        "stem": stem,
        "options": opts,
        "answer": "ABCD"[opts.index(right)],
        "solution": solution,
        "difficulty": difficulty,
    }


def text_mcq(
    rng: random.Random,
    stem: str,
    correct: str,
    wrong: Sequence[str],
    *,
    solution: str,
    difficulty: str = "easy",
) -> dict[str, Any] | None:
    picks = [w for w in dict.fromkeys(wrong) if w != correct]
    if len(picks) < 3:
        return None
    opts = [correct, *rng.sample(picks, 3)]
    rng.shuffle(opts)
    return {
        "type": "mcq_single",
        "stem": stem,
        "options": opts,
        "answer": "ABCD"[opts.index(correct)],
        "solution": solution,
        "difficulty": difficulty,
        # The fact behind it was written by an AI, not computed: label it AI-written.
        "_factual": True,
    }


def numerical(
    stem: str, answer: float, *, solution: str, difficulty: str = "medium", tolerance: float = 0.0,
    unit: str = "",
) -> dict[str, Any]:
    rec: dict[str, Any] = {
        "type": "numerical",
        "stem": stem,
        "answer": float(answer),
        "tolerance": tolerance,
        "solution": solution,
        "difficulty": difficulty,
    }
    if unit:
        rec["unit"] = unit
    return rec


def near(value: int, rng: random.Random, spread: int = 5, k: int = 6) -> list[int]:
    """Plausible wrong integers close to the answer."""
    out: list[int] = []
    while len(out) < k:
        d = value + rng.choice([-1, 1]) * rng.randint(1, spread)
        if d != value and d not in out:
            out.append(d)
    return out


def tidy(text: str) -> str:
    """Write algebra the way a textbook would: no 1x, no + 0, no 0y + …, no "− -4"."""
    t = text
    # A negative number after ×, ÷ or / is bracketed: "22×-5" → "22 × (−5)", "x/-2" → "x/(−2)".
    t = re.sub(r"\s*×\s*-(\d+(?:\.\d+)?)", r" × (−\1)", t)
    t = re.sub(r"\s*÷\s*-(\d+(?:\.\d+)?)", r" ÷ (−\1)", t)
    t = re.sub(r"(?<=[\w)])/-(\d+(?:\.\d+)?)", r"/(−\1)", t)
    # Scientific notation from Python ("1e-06", "2.5e+08") → "10⁻⁶", "2.5 × 10⁸".
    sup = str.maketrans("0123456789-", "⁰¹²³⁴⁵⁶⁷⁸⁹⁻")

    def sci(m: re.Match) -> str:
        mant, exp = m.group(1), str(int(m.group(2)))
        power = "10" + exp.translate(sup)
        return power if mant in ("1", "1.0") else f"{mant} × {power}"

    t = re.sub(r"(?<![\w.])(\d+(?:\.\d+)?)e([+-]\d+)\b", sci, t)
    # Unit vectors: "1î" → "î", "+ 0k̂" → "", "0î + 4ĵ" → "4ĵ".
    uv = r"(?:î|ĵ|k̂)"
    t = re.sub(r"(?<![\w.])0" + uv + r"\s*\+\s*", "", t)
    t = re.sub(r"\s[+−-]\s0" + uv, "", t)
    t = re.sub(r"(?<![\w.,/^])1(?=" + uv + ")", "", t)
    # "+ -4" → "− 4", "− -4" → "+ 4" (only between terms, never a leading minus).
    t = re.sub(r"(?<=\S) \+ [-−](?=[\d(a-zA-Z])", " − ", t)
    t = re.sub(r"(?<=\S) [−-] [-−](?=[\d(a-zA-Z])", " + ", t)
    # A zero term inside an expression: "0x + 4y" → "4y", "4x + 0y" → "4x", "x + 0" → "x".
    t = re.sub(r"(?<![\w.^/])0[a-z](?:[²³])?\s*\+\s*(?=[\da-z(])", "", t)
    t = re.sub(r"(?<![\w.^/])0[a-z](?:[²³])?\s*[−-]\s*(?=[\da-z(])", "−", t)
    t = re.sub(r"\s[+−-]\s0[a-z](?:[²³])?(?![\w])", "", t)
    t = re.sub(r"(?<=[a-z²³)])\s[+−]\s0(?!\d|\.\d)", "", t)
    t = re.sub(r"(?<![\w.^/])0[a-z](?:[²³])?(?![\w])", "0", t)
    # Coefficient one is not written: "1x" → "x", "-1p" → "-p".
    t = re.sub(r"(?<![\w.,/^])1(?=[a-zA-Zπ](?![a-z]))", "", t)
    # Ordinals and singular units: "22th" → "22nd", "1 hours" → "1 hour".
    def ordinal(m: re.Match) -> str:
        n = int(m.group(1))
        return f"{n}{'th' if 10 <= n % 100 <= 20 else {1: 'st', 2: 'nd', 3: 'rd'}.get(n % 10, 'th')}"

    t = re.sub(r"\b(\d+)th\b", ordinal, t)
    t = re.sub(r"\b1 (hour|day|year|minute|second|week|month)s\b", r"1 \1", t)
    # Removing a zero term can leave "x² + −10": tidy the signs once more.
    t = re.sub(r"(?<=\S) \+ [-−](?=[\d(a-zA-Z])", " − ", t)
    t = re.sub(r"(?<=\S) [−-] [-−](?=[\d(a-zA-Z])", " + ", t)
    return t


def fill_chapter(code: str, target: int, seed: int) -> list[dict[str, Any]]:
    """Draw from the chapter's templates (round-robin) until ``target`` distinct questions."""
    templates = REGISTRY.get(code, [])
    if not templates:
        return []
    rng = random.Random(seed)
    out: list[dict[str, Any]] = []
    seen: set[str] = set()
    tries = 0
    while len(out) < target and tries < target * 60:
        tpl = templates[tries % len(templates)]
        tries += 1
        try:
            rec = tpl(rng)
        except (IndexError, ZeroDivisionError, ValueError):
            rec = None  # an unsuitable random draw; try again
        if rec is None:
            continue
        rec["stem"] = tidy(rec["stem"])
        if rec.get("options"):
            right = rec["options"]["ABCD".index(rec["answer"])]
            rec["options"] = [tidy(o) for o in rec["options"]]
            if len(set(rec["options"])) < len(rec["options"]):
                continue  # two options became the same after tidying
            assert rec["options"]["ABCD".index(rec["answer"])] == tidy(right)
        rec["solution"] = tidy(rec.get("solution", ""))
        if rec["stem"] in seen:
            continue
        seen.add(rec["stem"])
        factual = rec.pop("_factual", False)
        rec.update(chapter=code, source="written" if factual else "generated",
                   origin={"template": tpl.__name__, "author": "claude"} if factual else {"template": tpl.__name__})
        out.append(rec)
    return out


def gcd(a: int, b: int) -> int:
    return math.gcd(a, b)


def lcm(a: int, b: int) -> int:
    return a * b // math.gcd(a, b)
