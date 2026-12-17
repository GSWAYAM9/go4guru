"""Independent answer check for Nilaa AI's original SAT/ACT-style practice (ADR-039).

Every answer is re-derived from the stored parameters with formulas written separately from the
generator, and every multiple-choice question must have exactly one option equal to it.
"""

from __future__ import annotations

import json
import math
from fractions import Fraction as F
from pathlib import Path
from typing import Any

import pytest
from src.modules.question_bank.exam_style import SEED_FILE, parse_grid_answer

ROWS: list[dict[str, Any]] = json.loads(Path(SEED_FILE).read_text(encoding="utf-8"))


def exact_sqrt(n: int) -> int:
    root = math.isqrt(n)
    assert root * root == n, n
    return root


def solve(q: dict[str, Any]) -> F:
    p, t = q["params"], q["template"]
    if t == "LIN1":
        if p["form"] == "ax+b=c":
            return F(p["c"] - p["b"], p["a"])
        if p["form"] == "a(x+b)=c":
            return F(p["c"], p["a"]) - p["b"]
        return (F(p["c"]) - p["b"]) * F(p["q"], p["p"])
    if t == "SYS2":
        det = p["a1"] * p["b2"] - p["a2"] * p["b1"]
        x = F(p["c1"] * p["b2"] - p["c2"] * p["b1"], det)
        y = F(p["a1"] * p["c2"] - p["a2"] * p["c1"], det)
        return {"x": x, "x + y": x + y, "x - y": x - y}[p["ask"]]
    if t == "LINF":
        m = (F(p["y2"]) - F(p["y1"])) / (p["x2"] - p["x1"])
        b = F(p["y1"]) - m * p["x1"]
        return {"easy": m, "medium": b, "hard": m * (p["k"] or 0) + b}[p["ask"]]
    if t == "QUAD":
        a, b, c = p["a"], p["b"], p["c"]
        root = exact_sqrt(b * b - 4 * a * c)
        r1, r2 = F(-b + root, 2 * a), F(-b - root, 2 * a)
        return {"easy": max(r1, r2), "medium": r1 * r2, "hard": r1 + r2}[p["ask"]]
    if t == "VERT":
        a, b, c = p["a"], p["b"], p["c"]
        return F(-b, 2 * a) if p["ask"] == "vertex_x" else F(c) - F(b * b, 4 * a)
    if t == "EXPO":
        sign = 1 if p["grow"] else -1
        return F(round(p["p0"] * (1 + sign * F(p["r"], 100)) ** p["t"]))
    if t == "PCT":
        change = (1 + F(p["up"], 100)) * (1 - F(p["down"], 100))
        return change * p["price"] if p["ask"] == "final" else change * 100
    if t == "RATE":
        if p["kind"] == "recipe":
            return F(p["a"], p["b"]) * p["n"]
        if p["kind"] == "kmh":
            return F(p["a"]) * 1000 / 3600
        return F(p["n"]) * p["b"] / (p["a"] + p["b"])
    if t == "STAT":
        vals = p["values"]
        if p["ask"] == "mean":
            return F(sum(vals), len(vals))
        if p["ask"] == "median":
            s = sorted(vals)
            mid = len(s) // 2
            return F(s[mid]) if len(s) % 2 else F(s[mid - 1] + s[mid], 2)
        return F(5 * p["target"] - sum(vals))
    if t == "PROB":
        a, b, c, e = p["a"], p["b"], p["c"], p["e"]
        return {
            "cricket": F(c + e, a + b + c + e),
            "football|senior": F(b, b + e),
            "junior|cricket": F(c, c + e),
        }[p["ask"]]
    if t == "RTRI":
        assert p["p"] ** 2 + p["q"] ** 2 == p["r"] ** 2
        return {
            "hyp": F(exact_sqrt(p["p"] ** 2 + p["q"] ** 2)),
            "leg": F(exact_sqrt(p["r"] ** 2 - p["p"] ** 2)),
            "sinA": F(p["p"], p["r"]),
        }[p["ask"]]
    if t == "CIRC":
        r = p["r"]
        if p["ask"].startswith("sector:"):
            return F(int(p["ask"].split(":")[1]), 360) * r * r
        return F(r * r)
    raise AssertionError(f"unknown template {t}")


def option_value(text: str, kind: str) -> F:
    if kind == "pi":
        body = text.replace("π", "").strip("()") or "1"
        return F(body)
    return F(text)


def test_seed_shape() -> None:
    assert len(ROWS) >= 300
    assert len({r["code"] for r in ROWS}) == len(ROWS)
    assert {r["exam"] for r in ROWS} == {"SAT", "ACT"}
    for r in ROWS:
        assert "pyq" not in r["stem"].lower()
        assert r["difficulty"] in {"easy", "medium", "hard"}
        if r["question_format"] == "grid_in":
            assert r["exam"] == "SAT" and r["options"] is None and r["answer_kind"] == "number"
        else:
            assert len(r["options"]) == (4 if r["exam"] == "SAT" else 5)


@pytest.mark.parametrize("row", ROWS, ids=[r["code"] for r in ROWS])
def test_answer_is_independently_correct(row: dict[str, Any]) -> None:
    expected = solve(row)
    assert F(row["answer_value"]) == expected
    if row["question_format"] == "multiple_choice":
        values = [option_value(o, row["answer_kind"]) for o in row["options"]]
        assert len(set(values)) == len(values), row["options"]
        assert values.count(expected) == 1
        assert "ABCDE"[values.index(expected)] == row["answer_key"]


def test_grid_answer_parsing() -> None:
    assert parse_grid_answer("3/4") == F(3, 4)
    assert parse_grid_answer(" -2.5 ") == F(-5, 2)
    assert parse_grid_answer("\u22127") == F(-7)
    assert parse_grid_answer("1/0") is None
    assert parse_grid_answer("abc") is None
