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
    suffix = (unit if unit in ("°", "%") else f" {unit}") if unit else ""
    right = f"{fmt(correct)}{suffix}"
    wrong: list[str] = []
    for d in distractors:
        s = f"{fmt(d)}{suffix}"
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
        # "1x" → "x", "−1x²" → "−x²" (coefficients of one are not written).
        rec["stem"] = re.sub(r"(?<![\d.,/])1(?=[a-z](?![a-z]))", "", rec["stem"])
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
