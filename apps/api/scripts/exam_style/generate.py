"""Generate Nilaa AI's original SAT/ACT-style maths practice (ADR-039).

Every question is built by code from a template with random parameters; the answer is computed,
not written, and stored with the parameters so tests can re-derive it independently. Nothing here
is copied from College Board or ACT material, and none of it is a PYQ.

Run: python scripts/exam_style/generate.py  (writes seed_data/exam_style_questions.json)
"""

from __future__ import annotations

import json
import math
import random
import re
from collections.abc import Callable
from fractions import Fraction
from pathlib import Path

OUT = (
    Path(__file__).resolve().parents[2]
    / "src/modules/question_bank/seed_data/exam_style_questions.json"
)
DIFFS = ("easy", "medium", "hard")
PER_CELL = 5


def fmt(v: Fraction | int) -> str:
    v = Fraction(v)
    return str(v.numerator) if v.denominator == 1 else f"{v.numerator}/{v.denominator}"


def tidy(text: str) -> str:
    """Normalise signs and drop zero or unit coefficients in generated maths text."""
    text = text.replace("+ -", "- ").replace("- -", "+ ")
    text = re.sub(r" [+-] 0x\b", "", text)
    text = re.sub(r"(?<=x) [+-] 0(?=[ .,)?]|$)", "", text)
    return re.sub(r"(?<![\d./])1(?=x|\(x)", "", text)


def nz(rng: random.Random, lo: int, hi: int) -> int:
    while True:
        v = rng.randint(lo, hi)
        if v != 0:
            return v


# Each template returns: stem, answer (Fraction), distractors, explanation, params, kind.
# kind "number" -> options shown as numbers; "pi" -> options shown as kπ.


def t_linear(rng: random.Random, d: str) -> dict:
    x = nz(rng, -9, 12)
    if d == "easy":
        a, b = rng.randint(2, 9), rng.randint(-15, 15)
        c = a * x + b
        stem = f"If {a}x + {b} = {c}, what is the value of x?".replace("+ -", "- ")
        move = f"Subtract {b} from" if b >= 0 else f"Add {-b} to"
        expl = f"{move} both sides to get {a}x = {c - b}, then divide by {a}: x = {x}."
        dis = [Fraction(c - b), Fraction(c + b, a), Fraction(c, a) if c % a else Fraction(c, a) + 1]
        p = {"form": "ax+b=c", "a": a, "b": b, "c": c}
    elif d == "medium":
        a, b = rng.randint(2, 7), nz(rng, -8, 8)
        c = a * (x + b)
        stem = f"If {a}(x + {b}) = {c}, what is the value of x?".replace("+ -", "- ")
        expl = f"Divide both sides by {a} to get x + {b} = {c // a}, so x = {x}.".replace(
            "+ -", "- "
        )
        dis = [Fraction(c, a), Fraction(c - b, a), Fraction(x + 2 * b)]
        p = {"form": "a(x+b)=c", "a": a, "b": b, "c": c}
    else:
        q = rng.randint(2, 5)
        pnum = rng.choice([n for n in range(1, 3 * q) if math.gcd(n, q) == 1 and n != q])
        x = q * nz(rng, -6, 6)
        b = rng.randint(-12, 12)
        c = Fraction(pnum, q) * x + b
        stem = f"If ({pnum}/{q})x + {b} = {fmt(c)}, what is the value of x?".replace("+ -", "- ")
        expl = (
            f"{'Subtract ' + str(b) if b >= 0 else 'Add ' + str(-b)} to get ({pnum}/{q})x = {fmt(c - b)}, then multiply by {q}/{pnum}: "
            f"x = {x}."
        )
        dis = [Fraction(pnum, q) * (c - b), c - b, Fraction(q, pnum) * (c + b)]
        p = {"form": "(p/q)x+b=c", "p": pnum, "q": q, "b": b, "c": fmt(c)}
    return {"stem": stem, "answer": Fraction(x), "dis": dis, "expl": expl, "params": p}


def t_system(rng: random.Random, d: str) -> dict:
    while True:
        x, y = nz(rng, -6, 8), nz(rng, -6, 8)
        a1, b1, a2, b2 = (nz(rng, -5, 6) for _ in range(4))
        if a1 * b2 - a2 * b1 != 0 and x != y:
            break
    c1, c2 = a1 * x + b1 * y, a2 * x + b2 * y
    ask = {"easy": "x", "medium": "x + y", "hard": "x - y"}[d]
    ans = {"x": x, "x + y": x + y, "x - y": x - y}[ask]

    def eq(a: int, b: int, c: int) -> str:
        return f"{a}x + {b}y = {c}".replace("+ -", "- ").replace("1x", "x").replace(" 1y", " y")

    stem = (
        f"For the system of equations {eq(a1, b1, c1)} and {eq(a2, b2, c2)}, what is the value "
        f"of {ask}?"
    )
    expl = (
        f"Solving the system (for example by elimination) gives x = {x} and y = {y}, so "
        f"{ask} = {ans}."
    )
    dis = [Fraction(y), Fraction(x + y), Fraction(x - y), Fraction(y - x), Fraction(x * y)]
    return {
        "stem": stem,
        "answer": Fraction(ans),
        "dis": dis,
        "expl": expl,
        "params": {"a1": a1, "b1": b1, "c1": c1, "a2": a2, "b2": b2, "c2": c2, "ask": ask},
    }


def t_line(rng: random.Random, d: str) -> dict:
    m = Fraction(nz(rng, -6, 6), rng.choice([1, 1, 2, 3]))
    bint = rng.randint(-10, 10)
    x1 = m.denominator * rng.randint(-3, 1)
    x2 = x1 + m.denominator * rng.randint(1, 4)
    y1, y2 = m * x1 + bint, m * x2 + bint
    pts = f"({x1}, {fmt(y1)}) and ({x2}, {fmt(y2)})"
    if d == "easy":
        stem, ans = f"A line passes through the points {pts}. What is the slope of the line?", m
        dis = [-m, 1 / m if m else m + 1, Fraction(x2 - x1, 1) / (y2 - y1) if y2 != y1 else m + 2]
        expl = f"Slope = (change in y)/(change in x) = ({fmt(y2)} - {fmt(y1)})/({x2} - {x1}) = {fmt(m)}."
    elif d == "medium":
        stem = f"A line passes through the points {pts}. What is the y-intercept of the line?"
        ans = Fraction(bint)
        dis = [m, Fraction(bint) + m, -Fraction(bint), y1]
        expl = f"The slope is {fmt(m)}. Using y = mx + b with ({x1}, {fmt(y1)}) gives b = {bint}."
    else:
        k = rng.randint(4, 12)
        stem = (
            f"The graph of the linear function f passes through {pts}. What is the value of f({k})?"
        )
        ans = m * k + bint
        dis = [m * k, m * k - bint, m + k + bint]
        expl = f"f(x) = {fmt(m)}x + {bint}, so f({k}) = {fmt(m)}·{k} + {bint} = {fmt(ans)}."
    return {
        "stem": stem.replace("+ -", "- "),
        "answer": ans,
        "dis": dis,
        "expl": expl.replace("+ -", "- "),
        "params": {"x1": x1, "y1": fmt(y1), "x2": x2, "y2": fmt(y2), "ask": d, "k": None}
        | ({"k": int(stem.split("f(")[1].split(")")[0])} if d == "hard" else {}),
    }


def t_quadratic(rng: random.Random, d: str) -> dict:
    a = 1 if d != "hard" else rng.randint(2, 4)
    r1, r2 = nz(rng, -8, 9), nz(rng, -8, 9)
    while r1 == r2:
        r2 = nz(rng, -8, 9)
    b, c = -a * (r1 + r2), a * r1 * r2

    def poly() -> str:
        lead = "x²" if a == 1 else f"{a}x²"
        return f"{lead} + {b}x + {c}".replace("+ -", "- ").replace(" 1x", " x")

    if d == "easy":
        stem = f"What is the greater solution of the equation {poly()} = 0?"
        ans, dis = (
            Fraction(max(r1, r2)),
            [Fraction(min(r1, r2)), Fraction(-max(r1, r2)), Fraction(r1 + r2)],
        )
        expl = f"Factor: (x - {r1})(x - {r2}) = 0, so x = {r1} or x = {r2}. The greater is {max(r1, r2)}."
    elif d == "medium":
        stem = f"What is the product of the solutions of the equation {poly()} = 0?"
        ans, dis = Fraction(c), [Fraction(-c), Fraction(r1 + r2), Fraction(-b)]
        expl = f"The solutions are {r1} and {r2}; their product is {r1 * r2} (equal to c/a = {c})."
    else:
        stem = f"What is the sum of the solutions of the equation {poly()} = 0?"
        ans, dis = Fraction(-b, a), [Fraction(b, a), Fraction(-b), Fraction(c, a)]
        expl = f"For ax² + bx + c = 0 the sum of the solutions is -b/a = {-b}/{a} = {fmt(ans)}."
    return {
        "stem": stem,
        "answer": ans,
        "dis": dis,
        "expl": expl.replace("- -", "+ "),
        "params": {"a": a, "b": b, "c": c, "ask": d},
    }


def t_vertex(rng: random.Random, d: str) -> dict:
    a = rng.choice([1, 2, 3]) if d != "easy" else 1
    h, k = nz(rng, -6, 6), rng.randint(-12, 12)
    b, c = -2 * a * h, a * h * h + k
    expr = f"{'' if a == 1 else a}x² + {b}x + {c}".replace("+ -", "- ")
    if d == "hard":
        stem = f"The function f is defined by f(x) = {expr}. What is the minimum value of f(x)?"
        ans, dis = Fraction(k), [Fraction(h), Fraction(c), Fraction(-k)]
        expl = f"Completing the square: f(x) = {a}(x - {h})² + {k}, so the minimum value is {k}."
    else:
        stem = f"The graph of y = {expr} is a parabola. What is the x-coordinate of its vertex?"
        ans, dis = Fraction(h), [Fraction(-h), Fraction(k), Fraction(b)]
        expl = f"The vertex is at x = -b/(2a) = {-b}/{2 * a} = {h}."
    return {
        "stem": stem,
        "answer": ans,
        "dis": dis,
        "expl": expl.replace("- -", "+ "),
        "params": {"a": a, "b": b, "c": c, "ask": "min" if d == "hard" else "vertex_x"},
    }


def t_exponential(rng: random.Random, d: str) -> dict:
    p0 = rng.choice([200, 400, 500, 800, 1000, 1600, 2000, 2500])
    r = rng.choice([10, 20, 25, 50]) if d != "hard" else rng.choice([10, 20])
    t = {"easy": 1, "medium": 2, "hard": 3}[d]
    grow = rng.random() < 0.7 or d == "easy"
    factor = Fraction(100 + r, 100) if grow else Fraction(100 - r, 100)
    ans = p0 * factor**t
    word = "increases" if grow else "decreases"
    stem = (
        f"A quantity starts at {p0} and {word} by {r}% each year. To the nearest whole number, "
        f"what is the quantity after {t} year{'s' if t > 1 else ''}?"
    )
    ans_r = Fraction(round(ans))
    dis = [
        Fraction(round(p0 * (1 + (1 if grow else -1) * Fraction(r, 100) * t))),
        Fraction(round(p0 * factor ** (t + 1))),
        Fraction(round(p0 * factor ** max(t - 1, 0))),
    ]
    expl = f"Multiply by {fmt(factor)} each year: {p0} × ({fmt(factor)})^{t} = {float(ans):g} ≈ {ans_r}."
    return {
        "stem": stem,
        "answer": ans_r,
        "dis": dis,
        "expl": expl,
        "params": {"p0": p0, "r": r, "t": t, "grow": grow},
    }


def t_percent(rng: random.Random, d: str) -> dict:
    price = rng.choice([40, 50, 80, 120, 200, 250, 400, 600])
    up, down = rng.choice([10, 20, 25, 50]), rng.choice([10, 20, 25, 40])
    if d == "easy":
        stem = f"A jacket costs ${price}. Its price is increased by {up}%. What is the new price, in dollars?"
        ans = Fraction(price * (100 + up), 100)
        dis = [Fraction(price + up), Fraction(price * up, 100), Fraction(price * (100 - up), 100)]
        expl = f"New price = {price} × {fmt(Fraction(100 + up, 100))} = {fmt(ans)}."
        p = {"price": price, "up": up, "down": 0, "ask": "final"}
    else:
        final = Fraction(price * (100 + up) * (100 - down), 10000)
        if d == "medium":
            stem = (
                f"A price of ${price} is increased by {up}% and then the new price is decreased by "
                f"{down}%. What is the final price, in dollars?"
            )
            ans = final
            dis = [
                Fraction(price * (100 + up - down), 100),
                Fraction(price * (100 + up), 100),
                Fraction(price * (100 - down), 100),
            ]
            expl = f"{price} × {fmt(Fraction(100 + up, 100))} × {fmt(Fraction(100 - down, 100))} = {fmt(final)}."
            p = {"price": price, "up": up, "down": down, "ask": "final"}
        else:
            stem = (
                f"A price is increased by {up}% and then decreased by {down}%. The final price is "
                f"what percent of the original price?"
            )
            ans = Fraction((100 + up) * (100 - down), 100)
            dis = [Fraction(100 + up - down), Fraction(100 - up + down), Fraction(up * down, 100)]
            expl = f"(1 + {up}/100)(1 - {down}/100) = {fmt(ans / 100)}, which is {fmt(ans)}%."
            p = {"price": None, "up": up, "down": down, "ask": "percent"}
    return {"stem": stem, "answer": ans, "dis": dis, "expl": expl, "params": p}


def t_rate(rng: random.Random, d: str) -> dict:
    if d == "easy":
        cups, people, new = (
            rng.choice([2, 3, 4]),
            rng.choice([4, 6, 8]),
            rng.choice([12, 16, 20, 24]),
        )
        stem = f"A recipe uses {cups} cups of flour to serve {people} people. At this rate, how many cups of flour are needed to serve {new} people?"
        ans = Fraction(cups * new, people)
        dis = [Fraction(people * new, cups), Fraction(cups + new - people), Fraction(new, cups)]
        expl = f"Cups per person = {cups}/{people}; for {new} people: {cups}/{people} × {new} = {fmt(ans)}."
        p = {"kind": "recipe", "a": cups, "b": people, "n": new}
    elif d == "medium":
        kmh = rng.choice([9, 18, 27, 36, 45, 54, 63, 72, 81, 90, 108, 126, 144])
        stem = f"A car travels at a constant speed of {kmh} kilometers per hour. What is this speed in meters per second?"
        ans = Fraction(kmh * 1000, 3600)
        dis = [Fraction(kmh * 3600, 1000), Fraction(kmh * 60, 1000), Fraction(kmh, 60)]
        expl = f"{kmh} km/h × 1000 m/km ÷ 3600 s/h = {fmt(ans)} m/s."
        p = {"kind": "kmh", "a": kmh, "b": None, "n": None}
    else:
        a, b = rng.randint(2, 7), rng.randint(2, 7)
        while a == b:
            b = rng.randint(2, 7)
        total = (a + b) * rng.randint(3, 12)
        stem = f"The ratio of red marbles to blue marbles in a bag is {a} to {b}. If there are {total} marbles in the bag, how many are blue?"
        ans = Fraction(total * b, a + b)
        dis = [Fraction(total * a, a + b), Fraction(total, a + b), Fraction(total * b, a)]
        expl = f"Blue marbles are {b}/{a + b} of the total: {b}/{a + b} × {total} = {fmt(ans)}."
        p = {"kind": "ratio", "a": a, "b": b, "n": total}
    return {"stem": stem, "answer": ans, "dis": dis, "expl": expl, "params": p}


def t_stats(rng: random.Random, d: str) -> dict:
    n = {"easy": 5, "medium": 6, "hard": 5}[d]
    vals = sorted(rng.randint(2, 40) for _ in range(n))
    if d == "easy":
        while sum(vals) % n:
            vals[-1] += 1
        stem = f"What is the mean of the data set {', '.join(map(str, vals))}?"
        ans = Fraction(sum(vals), n)
        dis = [Fraction(vals[n // 2]), Fraction(sum(vals), n - 1), Fraction(vals[-1] - vals[0])]
        expl = f"Mean = {sum(vals)} / {n} = {fmt(ans)}."
        p = {"values": vals, "ask": "mean", "target": None}
    elif d == "medium":
        shuffled = vals[:]
        rng.shuffle(shuffled)
        stem = f"What is the median of the data set {', '.join(map(str, shuffled))}?"
        ans = Fraction(vals[2] + vals[3], 2)
        dis = [Fraction(shuffled[2] + shuffled[3], 2), Fraction(sum(vals), n), Fraction(vals[2])]
        expl = f"In order: {', '.join(map(str, vals))}. The median is the mean of {vals[2]} and {vals[3]}: {fmt(ans)}."
        p = {"values": shuffled, "ask": "median", "target": None}
    else:
        known = vals[:4]
        target = rng.randint(10, 30)
        missing = target * 5 - sum(known)
        if missing <= 0:
            target += (-missing) // 5 + 2
            missing = target * 5 - sum(known)
        stem = f"The mean of five numbers is {target}. Four of the numbers are {', '.join(map(str, known))}. What is the fifth number?"
        ans = Fraction(missing)
        dis = [Fraction(target * 4 - sum(known)), Fraction(target), Fraction(sum(known), 4)]
        expl = f"The five numbers sum to 5 × {target} = {5 * target}; the four known sum to {sum(known)}, so the fifth is {missing}."
        p = {"values": known, "ask": "missing", "target": target}
    return {"stem": stem, "answer": ans, "dis": dis, "expl": expl, "params": p}


def t_probability(rng: random.Random, d: str) -> dict:
    a, b, c, e = (rng.randint(5, 40) for _ in range(4))
    table = (
        f"In a survey, {a} juniors and {b} seniors prefer football, and {c} juniors and {e} seniors "
        f"prefer cricket."
    )
    if d == "easy":
        stem = f"{table} If one of these students is chosen at random, what is the probability the student prefers cricket?"
        ans = Fraction(c + e, a + b + c + e)
        dis = [Fraction(a + b, a + b + c + e), Fraction(c, a + b + c + e), Fraction(c + e, a + b)]
        expl = f"{c + e} of the {a + b + c + e} students prefer cricket, so P = {fmt(ans)}."
        ask = "cricket"
    elif d == "medium":
        stem = f"{table} If a senior is chosen at random, what is the probability the senior prefers football?"
        ans = Fraction(b, b + e)
        dis = [Fraction(b, a + b), Fraction(b, a + b + c + e), Fraction(e, b + e)]
        expl = f"There are {b + e} seniors and {b} of them prefer football, so P = {fmt(ans)}."
        ask = "football|senior"
    else:
        stem = f"{table} A student who prefers cricket is chosen at random. What is the probability the student is a junior?"
        ans = Fraction(c, c + e)
        dis = [Fraction(c, a + c), Fraction(c, a + b + c + e), Fraction(e, c + e)]
        expl = f"{c + e} students prefer cricket and {c} of them are juniors, so P = {fmt(ans)}."
        ask = "junior|cricket"
    return {
        "stem": stem,
        "answer": ans,
        "dis": dis,
        "expl": expl,
        "params": {"a": a, "b": b, "c": c, "e": e, "ask": ask},
    }


TRIPLES = [(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25), (20, 21, 29)]


def t_right_triangle(rng: random.Random, d: str) -> dict:
    p, q, r = rng.choice(TRIPLES)
    if rng.random() < 0.5:
        p, q = q, p
    s = rng.randint(1, 4) if d != "hard" else 1
    p, q, r = p * s, q * s, r * s
    if d == "easy":
        stem = f"A right triangle has legs of lengths {p} and {q}. What is the length of the hypotenuse?"
        ans, dis = Fraction(r), [Fraction(p + q), Fraction(r + 1), Fraction(abs(q - p))]
        expl = f"Hypotenuse = √({p}² + {q}²) = √{p * p + q * q} = {r}."
        ask = "hyp"
    elif d == "medium":
        stem = f"A right triangle has a hypotenuse of length {r} and one leg of length {p}. What is the length of the other leg?"
        ans, dis = Fraction(q), [Fraction(r - p), Fraction(r + p), Fraction(q + 1)]
        expl = f"Other leg = √({r}² - {p}²) = √{r * r - p * p} = {q}."
        ask = "leg"
    else:
        stem = f"In right triangle ABC, angle C is the right angle, BC = {p}, and AC = {q}. What is the value of sin A?"
        ans, dis = Fraction(p, r), [Fraction(q, r), Fraction(p, q), Fraction(r, p)]
        expl = f"AB = √({p}² + {q}²) = {r}. sin A = opposite/hypotenuse = BC/AB = {p}/{r}."
        ask = "sinA"
    return {
        "stem": stem,
        "answer": ans,
        "dis": dis,
        "expl": expl,
        "params": {"p": p, "q": q, "r": r, "ask": ask},
    }


def t_circle(rng: random.Random, d: str) -> dict:
    rad = rng.randint(2, 12)
    if d == "easy":
        stem = f"A circle has a radius of {rad}. What is the area of the circle?"
        ans, dis = Fraction(rad * rad), [Fraction(2 * rad), Fraction(rad), Fraction(4 * rad * rad)]
        expl = f"Area = πr² = π·{rad}² = {rad * rad}π."
        ask = "area_from_r"
    elif d == "medium":
        stem = f"A circle has a circumference of {2 * rad}π. What is the area of the circle?"
        ans, dis = Fraction(rad * rad), [Fraction(4 * rad * rad), Fraction(2 * rad), Fraction(rad)]
        expl = f"Circumference 2πr = {2 * rad}π gives r = {rad}, so area = {rad * rad}π."
        ask = "area_from_c"
    else:
        deg = rng.choice([30, 45, 60, 90, 120, 135, 150])
        stem = f"A sector of a circle with radius {rad} has a central angle of {deg}°. What is the area of the sector?"
        ans = Fraction(deg, 360) * rad * rad
        dis = [
            Fraction(deg, 180) * rad * rad,
            Fraction(deg, 360) * 2 * rad,
            Fraction(deg, 360) * rad,
        ]
        expl = f"Sector area = ({deg}/360)·π·{rad}² = {show(ans, 'pi')}."
        ask = f"sector:{deg}"
    return {
        "stem": stem,
        "answer": ans,
        "dis": dis,
        "expl": expl,
        "params": {"r": rad, "ask": ask},
        "kind": "pi",
    }


# (template, SAT domain, SAT skill, ACT domain or None, grid-in allowed on SAT)
TEMPLATES: list[tuple[str, Callable[[random.Random, str], dict], str, str, str | None, bool]] = [
    ("LIN1", t_linear, "Algebra", "Linear equations in one variable", "Algebra", True),
    (
        "SYS2",
        t_system,
        "Algebra",
        "Systems of two linear equations in two variables",
        "Algebra",
        True,
    ),
    ("LINF", t_line, "Algebra", "Linear functions", "Functions", True),
    (
        "QUAD",
        t_quadratic,
        "Advanced Math",
        "Nonlinear equations in one variable and systems of equations in two variables",
        "Algebra",
        True,
    ),
    ("VERT", t_vertex, "Advanced Math", "Nonlinear functions", "Functions", True),
    ("EXPO", t_exponential, "Advanced Math", "Nonlinear functions", None, False),
    (
        "PCT",
        t_percent,
        "Problem-Solving and Data Analysis",
        "Percentages",
        "Number and Quantity",
        True,
    ),
    (
        "RATE",
        t_rate,
        "Problem-Solving and Data Analysis",
        "Ratios, rates, proportional relationships, and units",
        "Number and Quantity",
        True,
    ),
    (
        "STAT",
        t_stats,
        "Problem-Solving and Data Analysis",
        "One-variable data: Distributions and measures of center and spread",
        "Statistics and Probability",
        True,
    ),
    (
        "PROB",
        t_probability,
        "Problem-Solving and Data Analysis",
        "Probability and conditional probability",
        "Statistics and Probability",
        False,
    ),
    (
        "RTRI",
        t_right_triangle,
        "Geometry and Trigonometry",
        "Right triangles and trigonometry",
        "Geometry",
        True,
    ),
    ("CIRC", t_circle, "Geometry and Trigonometry", "Circles", "Geometry", False),
]


def show(v: Fraction, kind: str) -> str:
    if kind == "pi":
        if v == 1:
            return "π"
        return f"{fmt(v)}π" if v.denominator == 1 else f"({fmt(v)})π"
    return fmt(v)


def options(
    rng: random.Random, ans: Fraction, dis: list[Fraction], n: int
) -> tuple[list[Fraction], int]:
    pool: list[Fraction] = []
    for v in dis:
        if v != ans and v not in pool:
            pool.append(v)
    step = 1
    while len(pool) < n - 1:
        for v in (ans + step, ans - step):
            if v != ans and v not in pool and len(pool) < n - 1:
                pool.append(v)
        step += 1
    chosen = pool[: n - 1] + [ans]
    rng.shuffle(chosen)
    return chosen, chosen.index(ans)


def build() -> list[dict]:
    rng = random.Random(20261217)
    out: list[dict] = []
    for exam in ("SAT", "ACT"):
        seen: set[str] = set()
        n_opts = 4 if exam == "SAT" else 5
        for code, fn, sat_domain, skill, act_domain, grid_ok in TEMPLATES:
            if exam == "ACT" and act_domain is None:
                continue
            domain = sat_domain if exam == "SAT" else act_domain
            for d in DIFFS:
                made = tries = 0
                while made < PER_CELL:
                    tries += 1
                    if tries > 500:
                        raise RuntimeError(f"not enough distinct {exam} {code} {d} questions")
                    q = fn(rng, d)
                    if q["stem"] in seen:
                        continue
                    seen.add(q["stem"])
                    kind = q.get("kind", "number")
                    grid = exam == "SAT" and grid_ok and kind == "number" and made % 3 == 2
                    item = {
                        "code": f"{exam}-{code}-{d[0].upper()}{made + 1:02d}",
                        "exam": exam,
                        "section": "Mathematics",
                        "domain": domain,
                        "skill": skill,
                        "difficulty": d,
                        "question_format": "grid_in" if grid else "multiple_choice",
                        "stem": tidy(q["stem"]),
                        "options": None,
                        "answer_key": None,
                        "answer_value": fmt(q["answer"]),
                        "answer_kind": kind,
                        "explanation": tidy(q["expl"]),
                        "template": code,
                        "params": q["params"],
                    }
                    if not grid:
                        opts, idx = options(rng, q["answer"], q["dis"], n_opts)
                        item["options"] = [show(v, kind) for v in opts]
                        item["answer_key"] = "ABCDE"[idx]
                    out.append(item)
                    made += 1
    return out


if __name__ == "__main__":
    items = build()
    OUT.write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"wrote {len(items)} questions to {OUT}")
