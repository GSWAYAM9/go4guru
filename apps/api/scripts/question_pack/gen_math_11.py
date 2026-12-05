"""Class 11 Mathematics templates (answers computed)."""

from __future__ import annotations

import math
import random
from fractions import Fraction as F

from gen_core import chapter, fmt, mcq, numerical


def sgn(v: int) -> str:
    return "+" if v >= 0 else "−"


# ---------------- MAT11-01 Sets ----------------
@chapter("MAT11-01")
def power_set(rng: random.Random):
    n = rng.randint(1, 7)
    return mcq(rng, f"A set has {n} elements. How many elements does its power set have?", 2**n, [2 * n, n**2, 2 ** (n + 1), 2**n - 1],
               solution="|P(A)| = 2ⁿ.", difficulty="easy")


@chapter("MAT11-01")
def proper_subsets(rng: random.Random):
    n = rng.randint(2, 7)
    return numerical(f"How many proper subsets does a set with {n} elements have?", 2**n - 1,
                     solution=f"All 2^{n} subsets except the set itself: {2**n - 1}.", difficulty="easy")


@chapter("MAT11-01")
def union_count(rng: random.Random):
    a, b = rng.randint(10, 60), rng.randint(10, 60)
    both = rng.randint(1, min(a, b) - 1)
    return mcq(rng, f"If n(A) = {a}, n(B) = {b} and n(A ∩ B) = {both}, then n(A ∪ B) =", a + b - both,
               [a + b, a + b + both, abs(a - b), a + b - 2 * both], solution="n(A ∪ B) = n(A) + n(B) − n(A ∩ B).", difficulty="easy")


@chapter("MAT11-01")
def survey(rng: random.Random):
    tea, coffee = rng.randint(20, 70), rng.randint(20, 70)
    both = rng.randint(5, min(tea, coffee) - 2)
    total = tea + coffee - both + rng.randint(0, 20)
    neither = total - (tea + coffee - both)
    return numerical(f"In a group of {total} people, {tea} like tea, {coffee} like coffee and {both} like both. How many like neither?",
                     neither, solution=f"Neither = {total} − ({tea} + {coffee} − {both}) = {neither}.", difficulty="medium")


@chapter("MAT11-01")
def intersection_list(rng: random.Random):
    A = sorted(rng.sample(range(1, 15), 5))
    B = sorted(rng.sample(range(1, 15), 5))
    inter = sorted(set(A) & set(B))
    if not inter:
        return None
    def show(s):
        return "{" + ", ".join(map(str, s)) + "}"
    return mcq(rng, f"If A = {show(A)} and B = {show(B)}, then A ∩ B =", show(inter),
               [show(sorted(set(A) | set(B))), show(sorted(set(A) - set(B))) if set(A) - set(B) else "∅", show(sorted(set(B) - set(A))) if set(B) - set(A) else "{0}", show(inter[:-1]) if len(inter) > 1 else "∅"],
               solution="Elements common to both sets.", difficulty="easy")


# ---------------- MAT11-02 Relations and Functions ----------------
@chapter("MAT11-02")
def cartesian_count(rng: random.Random):
    m, n = rng.randint(2, 6), rng.randint(2, 6)
    return mcq(rng, f"If n(A) = {m} and n(B) = {n}, the number of elements in A × B is", m * n, [m + n, 2 ** (m * n), m**n, m * n + 1],
               solution="n(A × B) = n(A)·n(B).", difficulty="easy")


@chapter("MAT11-02")
def relations_count(rng: random.Random):
    m, n = rng.randint(1, 3), rng.randint(1, 3)
    return numerical(f"If n(A) = {m} and n(B) = {n}, how many relations are there from A to B?", 2 ** (m * n),
                     solution=f"Relations are subsets of A × B: 2^{m * n} = {2 ** (m * n)}.", difficulty="medium")


@chapter("MAT11-02")
def func_value(rng: random.Random):
    a, b, c = rng.randint(1, 5), rng.randint(-6, 6), rng.randint(-9, 9)
    x = rng.randint(-4, 4)
    v = a * x * x + b * x + c
    return numerical(f"If f(x) = {a}x² {sgn(b)} {abs(b)}x {sgn(c)} {abs(c)}, find f({x}).", v, solution=f"f({x}) = {v}.", difficulty="easy")


@chapter("MAT11-02")
def domain_sqrt(rng: random.Random):
    a = rng.randint(1, 9)
    return mcq(rng, f"The domain of f(x) = √(x − {a}) is", f"[{a}, ∞)", [f"({a}, ∞)", f"(−∞, {a}]", f"[−{a}, {a}]", "ℝ"],
               solution=f"Need x − {a} ≥ 0.", difficulty="easy")


@chapter("MAT11-02")
def domain_rational(rng: random.Random):
    a, b = rng.sample(range(-6, 7), 2)
    return mcq(rng, f"The domain of f(x) = 1/((x {sgn(-a)} {abs(a)})(x {sgn(-b)} {abs(b)})) is",
               f"ℝ − {{{min(a, b)}, {max(a, b)}}}", [f"ℝ − {{{-max(a, b)}, {-min(a, b)}}}", "ℝ", f"ℝ − {{{min(a, b)}}}", f"({min(a, b)}, {max(a, b)})"],
               solution="Exclude the zeros of the denominator.", difficulty="medium")


@chapter("MAT11-02")
def range_mod(rng: random.Random):
    k = rng.randint(1, 9)
    return mcq(rng, f"The range of f(x) = |x| + {k}, x ∈ ℝ is", f"[{k}, ∞)", [f"({k}, ∞)", "ℝ", f"[0, {k}]", f"[−{k}, ∞)"],
               solution=f"|x| ≥ 0, so f(x) ≥ {k}.", difficulty="medium")


# ---------------- MAT11-03 Trigonometric Functions ----------------
@chapter("MAT11-03")
def deg_to_rad(rng: random.Random):
    d = rng.choice([15, 18, 20, 30, 36, 40, 45, 60, 72, 75, 90, 120, 135, 150, 210, 225, 240, 270, 300, 315, 330])
    r = F(d, 180)
    def piform(fr):
        n, m = fr.numerator, fr.denominator
        top = "π" if n == 1 else f"{n}π"
        return top if m == 1 else f"{top}/{m}"
    return mcq(rng, f"{d}° in radians is", piform(r), [piform(F(d, 360)), piform(r * 2), piform(F(180, d)) if F(180, d) != r else piform(r + 1), piform(r + F(1, 6))],
               solution="Multiply by π/180.", difficulty="easy")


@chapter("MAT11-03")
def rad_to_deg(rng: random.Random):
    n, m = rng.choice([(1, 6), (1, 4), (1, 3), (2, 3), (3, 4), (5, 6), (5, 4), (7, 6), (4, 3), (5, 3), (7, 4), (11, 6)])
    deg = 180 * n // m
    return numerical(f"Convert {'' if n == 1 else n}π/{m} radians to degrees.", deg, solution=f"{n}π/{m} × 180/π = {deg}°.", difficulty="easy")


@chapter("MAT11-03")
def quadrant_sign(rng: random.Random):
    ang = rng.choice([100, 120, 150, 200, 220, 240, 300, 320, 340])
    fn = rng.choice(["sin", "cos", "tan"])
    q = 2 if ang < 180 else 3 if ang < 270 else 4
    pos = {"sin": q == 2, "cos": False, "tan": q == 3}[fn]
    return mcq(rng, f"The sign of {fn} {ang}° is", "positive" if pos else "negative", ["negative" if pos else "positive", "zero", "undefined"],
               solution=f"{ang}° is in quadrant {q}: ASTC rule.", difficulty="easy") if True else None


@chapter("MAT11-03")
def allied_value(rng: random.Random):
    base = rng.choice([30, 45, 60])
    k = rng.choice([1, 2, 3])
    fn = rng.choice(["sin", "cos"])
    ang = 180 * k + base if rng.random() < 0.5 else 180 * k - base
    rad = math.radians(ang)
    v = math.sin(rad) if fn == "sin" else math.cos(rad)
    names = {0.5: "1/2", -0.5: "−1/2", round(math.sqrt(3) / 2, 6): "√3/2", round(-math.sqrt(3) / 2, 6): "−√3/2",
             round(1 / math.sqrt(2), 6): "1/√2", round(-1 / math.sqrt(2), 6): "−1/√2"}
    key = round(v, 6)
    if key not in names:
        return None
    pool = ["1/2", "−1/2", "√3/2", "−√3/2", "1/√2", "−1/√2"]
    ans = names[key]
    return mcq(rng, f"The value of {fn} {ang}° is", ans, [p for p in pool if p != ans],
               solution=f"Reduce {ang}° using allied angles and the quadrant sign.", difficulty="medium")


@chapter("MAT11-03")
def period(rng: random.Random):
    k = rng.randint(2, 8)
    fn = rng.choice(["sin", "cos", "tan"])
    p = F(2, k) if fn != "tan" else F(1, k)
    def pf(fr):
        if fr.denominator == 1:
            return f"{fr.numerator}π" if fr.numerator != 1 else "π"
        return f"{'' if fr.numerator == 1 else fr.numerator}π/{fr.denominator}"
    return mcq(rng, f"The period of {fn}({k}x) is", pf(p), [pf(p * 2), pf(p / 2), pf(F(2 * k)) if F(2 * k) != p else "π/7", "2π"],
               solution=("Period of sin/cos(kx) is 2π/k." if fn != "tan" else "Period of tan(kx) is π/k."), difficulty="medium")


@chapter("MAT11-03")
def max_value(rng: random.Random):
    trip = {(3, 4): 5, (5, 12): 13, (6, 8): 10, (8, 15): 17, (9, 12): 15}
    pair = rng.choice(list(trip))
    return numerical(f"Find the maximum value of {pair[0]} sin x + {pair[1]} cos x.", trip[pair],
                     solution=f"Maximum of a sin x + b cos x is √(a² + b²) = {trip[pair]}.", difficulty="medium")


# ---------------- MAT11-04 Complex Numbers and Quadratic Equations ----------------
@chapter("MAT11-04")
def i_power(rng: random.Random):
    n = rng.randint(5, 999)
    val = ["1", "i", "−1", "−i"][n % 4]
    return mcq(rng, f"The value of i^{n} is", val, [v for v in ["1", "i", "−1", "−i"] if v != val],
               solution=f"{n} = 4×{n // 4} + {n % 4}.", difficulty="easy")


@chapter("MAT11-04")
def modulus(rng: random.Random):
    a, b, c = rng.choice([(3, 4, 5), (5, 12, 13), (6, 8, 10), (8, 15, 17), (7, 24, 25)])
    sa, sb = rng.choice([1, -1]), rng.choice([1, -1])
    return numerical(f"Find the modulus of z = {sa * a} {sgn(sb)} {b}i.", c, solution=f"|z| = √({a}² + {b}²) = {c}.", difficulty="easy")


@chapter("MAT11-04")
def multiply(rng: random.Random):
    a, b, c, d = (rng.randint(-6, 6) for _ in range(4))
    re, im = a * c - b * d, a * d + b * c
    def z(x, y):
        return f"{x} {sgn(y)} {abs(y)}i"
    return mcq(rng, f"({z(a, b)})({z(c, d)}) =", z(re, im), [z(a * c + b * d, im), z(re, a * d - b * c), z(a * c, b * d), z(-re, im)],
               solution="Expand and use i² = −1.", difficulty="medium")


@chapter("MAT11-04")
def conjugate(rng: random.Random):
    a, b = rng.randint(-9, 9), rng.randint(1, 9)
    return mcq(rng, f"The conjugate of {a} + {b}i is", f"{a} − {b}i", [f"{-a} + {b}i", f"{-a} − {b}i", f"{b} + {a}i"],
               solution="Change the sign of the imaginary part.", difficulty="easy")


@chapter("MAT11-04")
def complex_roots(rng: random.Random):
    p, q = rng.randint(-5, 5), rng.randint(1, 6)
    b, c = -2 * p, p * p + q * q
    return mcq(rng, f"The roots of x² {sgn(b)} {abs(b)}x + {c} = 0 are", f"{p} ± {q}i", [f"{-p} ± {q}i", f"{p} ± {q}", f"{q} ± {p}i"],
               solution=f"x = [{-b} ± √({b * b} − {4 * c})]/2 = {p} ± {q}i.", difficulty="medium")


@chapter("MAT11-04")
def argument(rng: random.Random):
    z, ang = rng.choice([("1 + i", "π/4"), ("−1 + i", "3π/4"), ("1 − i", "−π/4"), ("√3 + i", "π/6"), ("1 + √3 i", "π/3"), ("−1 − i", "−3π/4"), ("i", "π/2")])
    pool = ["π/4", "3π/4", "−π/4", "π/6", "π/3", "−3π/4", "π/2", "2π/3"]
    return mcq(rng, f"The principal argument of {z} is", ang, [p for p in pool if p != ang], solution="Use tan θ = Im/Re and the quadrant.", difficulty="medium")


# ---------------- MAT11-05 Linear Inequalities ----------------
@chapter("MAT11-05")
def solve_linear(rng: random.Random):
    a = rng.choice([2, 3, 4, 5, -2, -3])
    x0 = rng.randint(-6, 8)
    b = rng.randint(-9, 9)
    c = a * x0 + b
    rel = rng.choice(["<", ">", "≤", "≥"])
    flip = {"<": ">", ">": "<", "≤": "≥", "≥": "≤"}
    final = rel if a > 0 else flip[rel]
    return mcq(rng, f"Solve {a}x {sgn(b)} {abs(b)} {rel} {c}.", f"x {final} {x0}", [f"x {flip[final]} {x0}", f"x {final} {-x0}", f"x {final} {x0 + 1}"],
               solution="Isolate x; reverse the sign when dividing by a negative number.", difficulty="easy")


@chapter("MAT11-05")
def integer_solutions(rng: random.Random):
    lo, hi = sorted(rng.sample(range(-8, 12), 2))
    if hi - lo < 2:
        return None
    count = hi - lo - 1
    return numerical(f"How many integers x satisfy {lo} < x < {hi}?", count, solution=f"Integers from {lo + 1} to {hi - 1}: {count}.", difficulty="easy")


@chapter("MAT11-05")
def double_ineq(rng: random.Random):
    a, b = rng.randint(1, 5), rng.randint(-6, 6)
    lo, hi = sorted(rng.sample(range(-5, 15), 2))
    L, H = a * lo + b, a * hi + b
    return mcq(rng, f"Solve {L} ≤ {a}x {sgn(b)} {abs(b)} ≤ {H}.", f"{lo} ≤ x ≤ {hi}", [f"{lo} < x < {hi}", f"{L} ≤ x ≤ {H}", f"{lo + 1} ≤ x ≤ {hi + 1}"],
               solution=f"Subtract {b} and divide by {a}.", difficulty="medium")


@chapter("MAT11-05")
def word_ineq(rng: random.Random):
    s1, s2 = rng.randint(50, 80), rng.randint(50, 80)
    need = rng.randint(65, 85)
    third = 3 * need - s1 - s2
    if third > 100 or third < 0:
        return None
    return numerical(f"A student scored {s1} and {s2} in two tests. What is the least score in the third test needed for an average of at least {need}?",
                     third, solution=f"(x + {s1} + {s2})/3 ≥ {need} ⇒ x ≥ {third}.", difficulty="medium")


# ---------------- MAT11-06 Permutations and Combinations ----------------
@chapter("MAT11-06")
def npr(rng: random.Random):
    n = rng.randint(4, 10)
    r = rng.randint(2, min(4, n))
    v = math.perm(n, r)
    return mcq(rng, f"The value of ⁿPᵣ for n = {n}, r = {r} is", v, [math.comb(n, r), v * 2, n**r, v // r if v // r != v else v + 1],
               solution=f"n!/(n − r)! = {v}.", difficulty="easy")


@chapter("MAT11-06")
def ncr(rng: random.Random):
    n = rng.randint(5, 14)
    r = rng.randint(2, min(5, n - 1))
    return numerical(f"In how many ways can {r} students be chosen from {n}?", math.comb(n, r), solution=f"ⁿCᵣ = {math.comb(n, r)}.", difficulty="easy")


@chapter("MAT11-06")
def word_arrange(rng: random.Random):
    word = rng.choice(["MOTHER", "PENCIL", "GARDEN", "PLANET", "DREAM", "SMART", "FOCUS", "CABLE", "NUMBER", "ORANGE"])
    if len(set(word)) != len(word):
        return None
    n = len(word)
    return mcq(rng, f"How many arrangements of the letters of the word {word} are possible?", math.factorial(n),
               [math.factorial(n - 1), n**n, math.factorial(n) // 2, n * (n - 1)], solution=f"{n} distinct letters: {n}!.", difficulty="easy")


@chapter("MAT11-06")
def repeated_letters(rng: random.Random):
    word = rng.choice(["BANANA", "APPLE", "LETTER", "BALLOON", "COMMITTEE", "SUCCESS", "PEPPER", "ASSASSIN", "TOMATO", "MISSISSIPPI"])
    total = math.factorial(len(word))
    for ch in set(word):
        total //= math.factorial(word.count(ch))
    return numerical(f"How many distinct arrangements of the letters of {word} are there?", total,
                     solution="n! divided by the factorial of each repeated letter count.", difficulty="medium")


@chapter("MAT11-06")
def committee(rng: random.Random):
    m, w = rng.randint(4, 9), rng.randint(3, 8)
    a, b = rng.randint(1, 3), rng.randint(1, 3)
    if a > m or b > w:
        return None
    v = math.comb(m, a) * math.comb(w, b)
    return numerical(f"A committee of {a} {'man' if a == 1 else 'men'} and {b} {'woman' if b == 1 else 'women'} is to be formed from {m} men and {w} women. In how many ways can it be done?", v,
                     solution=f"C({m},{a}) × C({w},{b}) = {v}.", difficulty="medium")


@chapter("MAT11-06")
def handshakes(rng: random.Random):
    n = rng.randint(5, 30)
    return numerical(f"Each of {n} people shakes hands once with every other person. How many handshakes take place?", math.comb(n, 2),
                     solution=f"C({n}, 2) = {math.comb(n, 2)}.", difficulty="easy")


# ---------------- MAT11-07 Binomial Theorem ----------------
@chapter("MAT11-07")
def num_terms(rng: random.Random):
    n = rng.randint(4, 20)
    return mcq(rng, f"The number of terms in the expansion of (a + b)^{n} is", n + 1, [n, n + 2, 2 * n, n - 1], solution="(a + b)ⁿ has n + 1 terms.", difficulty="easy")


@chapter("MAT11-07")
def coeff(rng: random.Random):
    n = rng.randint(4, 9)
    r = rng.randint(1, n - 1)
    a = rng.choice([1, 2, 3])
    v = math.comb(n, r) * a ** (n - r)
    return numerical(f"Find the coefficient of x^{r} in ({a} + x)^{n}.", v, solution=f"C({n},{r})·{a}^{n - r} = {v}.", difficulty="medium")


@chapter("MAT11-07")
def middle_term_coeff(rng: random.Random):
    n = rng.choice([2, 4, 6, 8, 10])
    return numerical(f"Find the coefficient of the middle term in the expansion of (1 + x)^{n}.", math.comb(n, n // 2),
                     solution=f"Middle term is T_{n // 2 + 1}; coefficient C({n},{n // 2}).", difficulty="medium")


@chapter("MAT11-07")
def sum_coeffs(rng: random.Random):
    a, b, n = rng.randint(1, 3), rng.randint(1, 3), rng.randint(2, 7)
    return numerical(f"Find the sum of the coefficients in the expansion of ({a}x + {b}y)^{n}.", (a + b) ** n,
                     solution=f"Put x = y = 1: ({a + b})^{n}.", difficulty="medium")


@chapter("MAT11-07")
def term_independent(rng: random.Random):
    n = rng.choice([2, 4, 6, 8])
    r = n // 2
    return numerical(f"Find the term independent of x in (x + 1/x)^{n}.", math.comb(n, r),
                     solution=f"Power of x: {n} − 2r = 0 ⇒ r = {r}; term = C({n},{r}).", difficulty="medium")


# ---------------- MAT11-08 Sequences and Series ----------------
@chapter("MAT11-08")
def gp_term(rng: random.Random):
    a, r, n = rng.randint(1, 5), rng.choice([2, 3, -2]), rng.randint(4, 8)
    t = a * r ** (n - 1)
    return mcq(rng, f"Find the {n}th term of the GP {a}, {a * r}, {a * r * r}, ...", t, [a * r**n, a * r ** (n - 2), t * 2, -t],
               solution=f"aₙ = a·r^(n−1) = {a}·{r}^{n - 1}.", difficulty="easy")


@chapter("MAT11-08")
def gp_sum(rng: random.Random):
    a, r, n = rng.randint(1, 5), rng.choice([2, 3]), rng.randint(3, 8)
    s = a * (r**n - 1) // (r - 1)
    return numerical(f"Find the sum of the first {n} terms of the GP {a}, {a * r}, {a * r * r}, ...", s,
                     solution=f"Sₙ = a(rⁿ − 1)/(r − 1) = {s}.", difficulty="medium")


@chapter("MAT11-08")
def infinite_gp(rng: random.Random):
    a = rng.randint(1, 20)
    r = rng.choice([F(1, 2), F(1, 3), F(1, 4), F(2, 3), F(-1, 2), F(3, 4)])
    s = F(a) / (1 - r)
    return mcq(rng, f"Find the sum to infinity of the GP with first term {a} and common ratio {fmt(r)}.", s, [F(a) / (1 + r), F(a) * r, s + 1, F(a) / r],
               solution="S∞ = a/(1 − r).", difficulty="medium")


@chapter("MAT11-08")
def am_gm(rng: random.Random):
    p, q = rng.randint(1, 9), rng.randint(1, 9)
    a, b = p * p, q * q
    if a == b:
        return None
    return mcq(rng, f"Find the geometric mean of {a} and {b}.", p * q, [F(a + b, 2), a * b, p + q], solution=f"GM = √({a}×{b}) = {p * q}.", difficulty="easy")


@chapter("MAT11-08")
def sum_squares(rng: random.Random):
    n = rng.randint(5, 25)
    return numerical(f"Find 1² + 2² + ... + {n}².", n * (n + 1) * (2 * n + 1) // 6, solution="n(n + 1)(2n + 1)/6.", difficulty="medium")


@chapter("MAT11-08")
def sum_cubes(rng: random.Random):
    n = rng.randint(4, 20)
    return numerical(f"Find 1³ + 2³ + ... + {n}³.", (n * (n + 1) // 2) ** 2, solution="[n(n + 1)/2]².", difficulty="medium")


# ---------------- MAT11-09 Straight Lines ----------------
@chapter("MAT11-09")
def slope_two_points(rng: random.Random):
    x1, y1, x2, y2 = (rng.randint(-9, 9) for _ in range(4))
    if x1 == x2:
        return None
    m = F(y2 - y1, x2 - x1)
    return mcq(rng, f"The slope of the line through ({x1}, {y1}) and ({x2}, {y2}) is", m, [-m, 1 / m if m else F(1, 1), m + 1, F(x2 - x1, y2 - y1) if y2 != y1 else F(2)],
               solution="m = (y₂ − y₁)/(x₂ − x₁).", difficulty="easy")


@chapter("MAT11-09")
def perp_slope(rng: random.Random):
    m = F(rng.choice([-5, -3, -2, -1, 1, 2, 3, 4]), rng.choice([1, 2, 3]))
    return mcq(rng, f"A line is perpendicular to a line of slope {fmt(m)}. Its slope is", -1 / m, [1 / m, -m, m], solution="m₁m₂ = −1.", difficulty="easy")


@chapter("MAT11-09")
def point_line_distance(rng: random.Random):
    a, b, c = rng.choice([(3, 4, 5), (6, 8, 10), (5, 12, 13), (8, 15, 17)])
    x0, y0 = rng.randint(-5, 5), rng.randint(-5, 5)
    k = rng.randint(-20, 20)
    d = F(abs(a * x0 + b * y0 + k), c)
    return mcq(rng, f"The perpendicular distance of ({x0}, {y0}) from {a}x + {b}y {sgn(k)} {abs(k)} = 0 is", d, [d + 1, F(abs(a * x0 + b * y0), c), d * 2, F(abs(k), c)],
               solution="|ax₀ + by₀ + c|/√(a² + b²).", difficulty="medium")


@chapter("MAT11-09")
def intercept_form(rng: random.Random):
    a, b = rng.choice([2, 3, 4, 5, 6, -2, -3]), rng.choice([2, 3, 4, 5, 6, -4])
    return mcq(rng, f"A line cuts intercepts {a} and {b} on the x- and y-axes. Its equation is",
               f"x/{a} + y/{b} = 1", [f"x/{b} + y/{a} = 1", f"{a}x + {b}y = 1", f"x/{a} − y/{b} = 1"], solution="Intercept form x/a + y/b = 1.", difficulty="easy")


@chapter("MAT11-09")
def y_intercept(rng: random.Random):
    a, b, c = rng.randint(1, 9), rng.choice([1, 2, 3, 4, 5]), rng.randint(-20, 20)
    yi = F(-c, b)
    return mcq(rng, f"The y-intercept of {a}x + {b}y {sgn(c)} {abs(c)} = 0 is", yi, [-yi, F(-c, a), F(c, b) + 1 if F(c, b) + 1 != yi else 7, F(a, b)],
               solution="Put x = 0.", difficulty="easy")


# ---------------- MAT11-10 Conic Sections ----------------
@chapter("MAT11-10")
def circle_radius(rng: random.Random):
    h, k, r = rng.randint(-6, 6), rng.randint(-6, 6), rng.randint(1, 9)
    D, E, c = -2 * h, -2 * k, h * h + k * k - r * r
    return numerical(f"Find the radius of the circle x² + y² {sgn(D)} {abs(D)}x {sgn(E)} {abs(E)}y {sgn(c)} {abs(c)} = 0.", r,
                     solution=f"Centre ({h}, {k}); r = √({h * h} + {k * k} − ({c})) = {r}.", difficulty="medium")


@chapter("MAT11-10")
def circle_centre(rng: random.Random):
    h, k, r = rng.randint(-6, 6), rng.randint(-6, 6), rng.randint(1, 9)
    D, E, c = -2 * h, -2 * k, h * h + k * k - r * r
    return mcq(rng, f"The centre of the circle x² + y² {sgn(D)} {abs(D)}x {sgn(E)} {abs(E)}y {sgn(c)} {abs(c)} = 0 is",
               f"({h}, {k})", [f"({-h}, {-k})", f"({k}, {h})", f"({D}, {E})"], solution="Centre (−g, −f).", difficulty="easy")


@chapter("MAT11-10")
def parabola_focus(rng: random.Random):
    a = rng.choice([1, 2, 3, 4, 5, 6, 8])
    axis = rng.choice(["x", "y"])
    eq = f"y² = {4 * a}x" if axis == "x" else f"x² = {4 * a}y"
    f_ = f"({a}, 0)" if axis == "x" else f"(0, {a})"
    return mcq(rng, f"The focus of the parabola {eq} is", f_, [f"(0, {a})" if axis == "x" else f"({a}, 0)", f"({4 * a}, 0)" if axis == "x" else f"(0, {4 * a})", f"({-a}, 0)" if axis == "x" else f"(0, {-a})"],
               solution="For y² = 4ax the focus is (a, 0).", difficulty="easy")


@chapter("MAT11-10")
def latus_rectum(rng: random.Random):
    a = rng.randint(1, 10)
    return numerical(f"Find the length of the latus rectum of the parabola y² = {4 * a}x.", 4 * a, solution="Length = 4a.", difficulty="easy")


@chapter("MAT11-10")
def ellipse_ecc(rng: random.Random):
    a, b, c = rng.choice([(5, 4, 3), (5, 3, 4), (13, 12, 5), (13, 5, 12), (10, 8, 6), (17, 15, 8)])
    return mcq(rng, f"The eccentricity of the ellipse x²/{a * a} + y²/{b * b} = 1 is", F(c, a), [F(b, a), F(c, b), F(a, c)],
               solution=f"c = √(a² − b²) = {c}; e = c/a.", difficulty="medium")


@chapter("MAT11-10")
def hyperbola_ecc(rng: random.Random):
    a, b, c = rng.choice([(3, 4, 5), (4, 3, 5), (5, 12, 13), (12, 5, 13), (8, 15, 17)])
    return mcq(rng, f"The eccentricity of the hyperbola x²/{a * a} − y²/{b * b} = 1 is", F(c, a), [F(a, c), F(b, a), F(c, b)],
               solution=f"c = √(a² + b²) = {c}; e = c/a.", difficulty="medium")


# ---------------- MAT11-11 Introduction to 3D Geometry ----------------
@chapter("MAT11-11")
def dist3d(rng: random.Random):
    combos = [(1, 2, 2, 3), (2, 3, 6, 7), (1, 4, 8, 9), (2, 6, 9, 11), (3, 4, 12, 13), (2, 10, 11, 15)]
    a, b, c, d = rng.choice(combos)
    x, y, z = (rng.randint(-5, 5) for _ in range(3))
    sx, sy, sz = (rng.choice([-1, 1]) for _ in range(3))
    return numerical(f"Find the distance between ({x}, {y}, {z}) and ({x + sx * a}, {y + sy * b}, {z + sz * c}).", d,
                     solution=f"√({a}² + {b}² + {c}²) = {d}.", difficulty="easy")


@chapter("MAT11-11")
def octant(rng: random.Random):
    s = [rng.choice([-1, 1]) for _ in range(3)]
    p = [s[i] * rng.randint(1, 9) for i in range(3)]
    order = {(1, 1, 1): "I", (-1, 1, 1): "II", (-1, -1, 1): "III", (1, -1, 1): "IV",
             (1, 1, -1): "V", (-1, 1, -1): "VI", (-1, -1, -1): "VII", (1, -1, -1): "VIII"}
    ans = order[tuple(s)]
    return mcq(rng, f"In which octant does the point ({p[0]}, {p[1]}, {p[2]}) lie?", ans, [v for v in order.values() if v != ans],
               solution="Use the signs of x, y and z.", difficulty="easy")


@chapter("MAT11-11")
def midpoint3d(rng: random.Random):
    a = [rng.randint(-8, 8) for _ in range(3)]
    b = [rng.randint(-8, 8) for _ in range(3)]
    m = [F(a[i] + b[i], 2) for i in range(3)]
    def show(v):
        return "(" + ", ".join(fmt(x) for x in v) + ")"
    return mcq(rng, f"The mid-point of the segment joining {show(a)} and {show(b)} is", show(m),
               [show([a[i] + b[i] for i in range(3)]), show([F(b[i] - a[i], 2) for i in range(3)]), show([m[1], m[0], m[2]]) if m[0] != m[1] else show([m[0] + 1, m[1], m[2]])],
               solution="Average each coordinate.", difficulty="easy")


@chapter("MAT11-11")
def dist_from_axis(rng: random.Random):
    trip = rng.choice([(3, 4, 5), (6, 8, 10), (5, 12, 13)])
    x = rng.randint(-9, 9)
    return numerical(f"Find the distance of the point ({x}, {trip[0]}, {trip[1]}) from the x-axis.", trip[2],
                     solution=f"Distance from x-axis = √(y² + z²) = {trip[2]}.", difficulty="medium")


# ---------------- MAT11-12 Limits and Derivatives ----------------
@chapter("MAT11-12")
def limit_poly(rng: random.Random):
    a, b, c = rng.randint(1, 5), rng.randint(-6, 6), rng.randint(-9, 9)
    x0 = rng.randint(-3, 4)
    return numerical(f"Evaluate lim (x→{x0}) ({a}x² {sgn(b)} {abs(b)}x {sgn(c)} {abs(c)}).", a * x0 * x0 + b * x0 + c,
                     solution="Polynomials are continuous: substitute.", difficulty="easy")


@chapter("MAT11-12")
def limit_factor(rng: random.Random):
    a = rng.randint(1, 9)
    n = rng.randint(2, 5)
    return numerical(f"Evaluate lim (x→{a}) (x^{n} − {a ** n})/(x − {a}).", n * a ** (n - 1),
                     solution=f"lim (xⁿ − aⁿ)/(x − a) = n·a^(n−1) = {n * a ** (n - 1)}.", difficulty="medium")


@chapter("MAT11-12")
def limit_sin(rng: random.Random):
    p, q = rng.randint(1, 9), rng.randint(1, 9)
    return mcq(rng, f"Evaluate lim (x→0) sin({p}x)/({q}x).", F(p, q), [F(q, p), 1, 0, F(p * q)], solution="sin(kx)/x → k.", difficulty="medium")


@chapter("MAT11-12")
def derivative_poly(rng: random.Random):
    a, n, b = rng.randint(1, 9), rng.randint(2, 6), rng.randint(1, 9)
    x0 = rng.randint(-3, 3)
    v = a * n * x0 ** (n - 1) + b
    return numerical(f"If f(x) = {a}x^{n} + {b}x, find f′({x0}).", v, solution=f"f′(x) = {a * n}x^{n - 1} + {b}.", difficulty="easy")


@chapter("MAT11-12")
def derivative_rule(rng: random.Random):
    fn, d = rng.choice([("sin x", "cos x"), ("cos x", "−sin x"), ("tan x", "sec² x"), ("eˣ", "eˣ"), ("log x", "1/x"), ("√x", "1/(2√x)")])
    pool = ["cos x", "−sin x", "sec² x", "eˣ", "1/x", "1/(2√x)", "sin x", "−cos x"]
    return mcq(rng, f"d/dx ({fn}) =", d, [p for p in pool if p != d], solution="Standard derivative.", difficulty="easy")


# ---------------- MAT11-13 Statistics ----------------
@chapter("MAT11-13")
def variance(rng: random.Random):
    xs = [rng.randint(1, 15) for _ in range(rng.choice([4, 5]))]
    n = len(xs)
    m = F(sum(xs), n)
    var = sum((F(x) - m) ** 2 for x in xs) / n
    return mcq(rng, f"Find the variance of {', '.join(map(str, xs))}.", var, [var * n / (n - 1), var + 1, m, var * 2] if var else [1, 2, 3],
               solution=f"Mean = {fmt(m)}; variance = Σ(x − mean)²/n = {fmt(var)}.", difficulty="medium")


@chapter("MAT11-13")
def sd_from_var(rng: random.Random):
    s = rng.randint(2, 15)
    return numerical(f"The variance of a data set is {s * s}. Find its standard deviation.", s, solution="SD = √variance.", difficulty="easy")


@chapter("MAT11-13")
def cv(rng: random.Random):
    mean = rng.choice([20, 25, 40, 50, 80, 100])
    sd = rng.randint(2, 20)
    return numerical(f"Mean = {mean} and standard deviation = {sd}. Find the coefficient of variation (in %).", 100 * sd / mean,
                     solution="CV = (σ/mean) × 100.", difficulty="easy", tolerance=0.01)


@chapter("MAT11-13")
def mean_dev(rng: random.Random):
    xs = sorted(rng.sample(range(1, 30), rng.choice([5, 7])))
    m = F(sum(xs), len(xs))
    md = sum(abs(F(x) - m) for x in xs) / len(xs)
    return mcq(rng, f"Find the mean deviation about the mean of {', '.join(map(str, xs))}.", md, [md + 1, m, md * 2, md + F(1, 2)],
               solution=f"Mean = {fmt(m)}; average |x − mean| = {fmt(md)}.", difficulty="medium")


@chapter("MAT11-13")
def scaled_variance(rng: random.Random):
    v, k, c = rng.randint(2, 20), rng.randint(2, 5), rng.randint(1, 20)
    return numerical(f"The variance of x₁, ..., xₙ is {v}. Find the variance of {k}x₁ + {c}, ..., {k}xₙ + {c}.", k * k * v,
                     solution=f"Adding a constant doesn't change variance; scaling by {k} multiplies it by {k * k}.", difficulty="medium")


# ---------------- MAT11-14 Probability ----------------
@chapter("MAT11-14")
def union_prob(rng: random.Random):
    a, b = F(rng.randint(2, 6), 10), F(rng.randint(2, 6), 10)
    both = F(rng.randint(1, 2), 10)
    return mcq(rng, f"If P(A) = {fmt(a)}, P(B) = {fmt(b)} and P(A ∩ B) = {fmt(both)}, then P(A ∪ B) =", a + b - both,
               [a + b, a * b, a + b - 2 * both, 1 - both], solution="P(A ∪ B) = P(A) + P(B) − P(A ∩ B).", difficulty="easy")


@chapter("MAT11-14")
def three_coins(rng: random.Random):
    k = rng.randint(0, 3)
    p = F(math.comb(3, k), 8)
    return mcq(rng, f"Three coins are tossed. The probability of exactly {k} heads is", p, [F(1, 8) if p != F(1, 8) else F(1, 4), F(k, 3) if F(k, 3) != p else F(1, 2), F(3, 4), 1 - p],
               solution=f"C(3,{k}) of the 8 outcomes.", difficulty="easy")


@chapter("MAT11-14")
def word_letter(rng: random.Random):
    word = rng.choice(["PROBABILITY", "MATHEMATICS", "STATISTICS", "INDEPENDENCE", "ASSASSINATION", "EXAMINATION"])
    letter = rng.choice(sorted(set(word)))
    p = F(word.count(letter), len(word))
    return mcq(rng, f"A letter is chosen at random from the word {word}. The probability that it is {letter} is", p,
               [F(1, len(word)) if p != F(1, len(word)) else F(2, len(word)), F(word.count(letter), len(set(word))), 1 - p, F(1, 26)],
               solution=f"{word.count(letter)} of the {len(word)} letters are {letter}.", difficulty="easy")


@chapter("MAT11-14")
def exclusive(rng: random.Random):
    a, b = F(rng.randint(1, 4), 10), F(rng.randint(1, 4), 10)
    return mcq(rng, f"A and B are mutually exclusive with P(A) = {fmt(a)} and P(B) = {fmt(b)}. Find P(neither A nor B).", 1 - a - b,
               [a + b, 1 - a * b, (1 - a) * (1 - b)], solution="P(A ∪ B) = P(A) + P(B) for exclusive events.", difficulty="medium")


@chapter("MAT11-14")
def committee_prob(rng: random.Random):
    b, g, k = rng.randint(3, 7), rng.randint(3, 7), rng.randint(2, 3)
    p = F(math.comb(g, k), math.comb(b + g, k))
    return mcq(rng, f"From {b} boys and {g} girls, {k} children are chosen at random. The probability that all are girls is", p,
               [F(g, b + g), F(math.comb(b, k), math.comb(b + g, k)), 1 - p, F(k, b + g)], solution=f"C({g},{k})/C({b + g},{k}).", difficulty="medium")
