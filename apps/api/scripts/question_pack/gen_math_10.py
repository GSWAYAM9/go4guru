"""Class 10 Mathematics templates (answers computed)."""

from __future__ import annotations

import math
import random
from fractions import Fraction as F

from gen_core import chapter, fmt, gcd, lcm, mcq, numerical

PRIMES = [2, 3, 5, 7, 11, 13]


# ---------------- MAT10-01 Real Numbers ----------------
def ordinal(n: int) -> str:
    suffix = "th" if 10 <= n % 100 <= 20 else {1: "st", 2: "nd", 3: "rd"}.get(n % 10, "th")
    return f"{n}{suffix}"


@chapter("MAT10-01")
def hcf_two(rng: random.Random):
    g = rng.choice([2, 3, 4, 5, 6, 7, 8, 9, 12, 14, 15, 18])
    a, b = g * rng.randint(2, 15), g * rng.randint(2, 15)
    if a == b:
        return None
    h = gcd(a, b)
    return mcq(rng, f"What is the HCF of {a} and {b}?", h, [h * 2, lcm(a, b), h // 2 or 1, a - b if a > b else b - a, 1],
               solution=f"Prime factorise both numbers; the common factors multiply to {h}.", difficulty="easy")


@chapter("MAT10-01")
def lcm_two(rng: random.Random):
    a, b = rng.randint(4, 40), rng.randint(4, 40)
    if a == b:
        return None
    l = lcm(a, b)
    return mcq(rng, f"What is the LCM of {a} and {b}?", l, [a * b, gcd(a, b), l * 2, l // 2],
               solution=f"LCM × HCF = product of the numbers, so LCM = {a}×{b}/{gcd(a, b)} = {l}.", difficulty="easy")


@chapter("MAT10-01")
def hcf_from_lcm(rng: random.Random):
    g = rng.randint(2, 12)
    x, y = rng.sample([p for p in range(2, 14) if True], 2)
    if gcd(x, y) != 1:
        return None
    a, b = g * x, g * y
    l = lcm(a, b)
    return numerical(f"The LCM of two numbers is {l} and their product is {a * b}. Find their HCF.", gcd(a, b),
                     solution=f"HCF = product ÷ LCM = {a * b} ÷ {l} = {gcd(a, b)}.", difficulty="easy")


@chapter("MAT10-01")
def prime_factor_exp(rng: random.Random):
    p, q = rng.sample([2, 3, 5, 7], 2)
    i, j = rng.randint(1, 4), rng.randint(1, 3)
    n = p**i * q**j
    return mcq(rng, f"In the prime factorisation of {n}, what is the exponent of {p}?", i, [i + 1, i - 1 if i > 1 else i + 2, j if j != i else i + 3, i + 2],
               solution=f"{n} = {p}^{i} × {q}^{j}.", difficulty="easy")


@chapter("MAT10-01")
def terminating(rng: random.Random):
    num = rng.randint(1, 30)
    den = rng.choice([8, 16, 20, 25, 40, 50, 125, 3, 6, 7, 9, 12, 14, 15, 21])
    if gcd(num, den) != 1:
        return None
    d = den
    for p in (2, 5):
        while d % p == 0:
            d //= p
    term = d == 1
    return mcq(rng, f"The decimal expansion of {num}/{den} is", "terminating" if term else "non-terminating repeating",
               ["non-terminating repeating" if term else "terminating", "non-terminating non-repeating", "an integer"],
               solution=f"In lowest terms the denominator is {den} = " + ("2^a·5^b only, so it terminates." if term else "not of the form 2^a·5^b, so it repeats."),
               difficulty="medium")


@chapter("MAT10-01")
def irrational_pick(rng: random.Random):
    k = rng.choice([2, 3, 5, 6, 7, 11])
    sq = rng.choice([4, 9, 16, 25, 36])
    r = rng.randint(2, 9)
    return mcq(rng, "Which of the following is irrational?", f"√{k}", [f"√{sq}", f"{r}/{r + 1}", f"{r}.25", "0"],
               solution=f"√{k} is not a perfect square root, so it is irrational; √{sq} = {math.isqrt(sq)}.", difficulty="easy")


# ---------------- MAT10-02 Polynomials ----------------
@chapter("MAT10-02")
def sum_zeroes(rng: random.Random):
    a = rng.choice([1, 2, 3])
    r1, r2 = rng.randint(-6, 6), rng.randint(-6, 6)
    b, c = -a * (r1 + r2), a * r1 * r2
    s = F(-b, a)
    return mcq(rng, f"Find the sum of the zeroes of {a}x² {'+' if b >= 0 else '−'} {abs(b)}x {'+' if c >= 0 else '−'} {abs(c)}.",
               s, [-s, F(c, a), F(-c, a), s + 1], solution=f"Sum of zeroes = −b/a = {fmt(s)}.", difficulty="easy")


@chapter("MAT10-02")
def product_zeroes(rng: random.Random):
    a = rng.choice([1, 2, 3, 4])
    b, c = rng.randint(-9, 9), rng.randint(-12, 12)
    if c == 0:
        return None
    p = F(c, a)
    return mcq(rng, f"Find the product of the zeroes of {a}x² {'+' if b >= 0 else '−'} {abs(b)}x {'+' if c >= 0 else '−'} {abs(c)}.",
               p, [-p, F(-b, a), F(b, a), p + 1], solution=f"Product of zeroes = c/a = {fmt(p)}.", difficulty="easy")


@chapter("MAT10-02")
def form_poly(rng: random.Random):
    s, p = rng.randint(-8, 8), rng.randint(-15, 15)
    def poly(s_, p_):
        return f"x² {'−' if s_ >= 0 else '+'} {abs(s_)}x {'+' if p_ >= 0 else '−'} {abs(p_)}"
    return mcq(rng, f"A quadratic polynomial whose zeroes have sum {s} and product {p} is",
               poly(s, p), [poly(-s, p), poly(s, -p), poly(p, s)],
               solution="x² − (sum)x + (product).", difficulty="medium")


@chapter("MAT10-02")
def degree(rng: random.Random):
    n = rng.randint(2, 7)
    return mcq(rng, f"What is the maximum number of zeroes a polynomial of degree {n} can have?", n, [n - 1, n + 1, 2 * n, 1],
               solution="A polynomial of degree n has at most n zeroes.", difficulty="easy")


@chapter("MAT10-02")
def value_at(rng: random.Random):
    a, b, c = rng.randint(1, 5), rng.randint(-6, 6), rng.randint(-9, 9)
    x = rng.randint(-3, 4)
    v = a * x * x + b * x + c
    return numerical(f"Find the value of p(x) = {a}x² {'+' if b >= 0 else '−'} {abs(b)}x {'+' if c >= 0 else '−'} {abs(c)} at x = {x}.", v,
                     solution=f"p({x}) = {a}({x})² + ({b})({x}) + ({c}) = {v}.", difficulty="easy")


# ---------------- MAT10-03 Pair of linear equations ----------------
@chapter("MAT10-03")
def solve_pair(rng: random.Random):
    x, y = rng.randint(-6, 9), rng.randint(-6, 9)
    a1, b1, a2, b2 = rng.randint(1, 5), rng.randint(1, 5), rng.randint(1, 5), rng.randint(-5, 5)
    if a1 * b2 - a2 * b1 == 0 or b2 == 0:
        return None
    c1, c2 = a1 * x + b1 * y, a2 * x + b2 * y
    sign = "+" if b2 > 0 else "−"
    return mcq(rng, f"Solve: {a1}x + {b1}y = {c1} and {a2}x {sign} {abs(b2)}y = {c2}.",
               f"x = {x}, y = {y}", [f"x = {y}, y = {x}", f"x = {x + 1}, y = {y - 1}", f"x = {-x}, y = {y}", f"x = {x}, y = {-y}"],
               solution=f"Eliminate one variable: x = {x}, y = {y}. Check in both equations.", difficulty="medium")


@chapter("MAT10-03")
def consistency(rng: random.Random):
    a, b = rng.randint(1, 6), rng.randint(1, 6)
    k = rng.randint(2, 4)
    kind = rng.choice(["unique", "infinite", "none"])
    c = rng.randint(1, 9)
    if kind == "unique":
        a2, b2, c2 = a + 1, b * k, c * k
        if a * b2 == a2 * b:
            return None
    elif kind == "infinite":
        a2, b2, c2 = a * k, b * k, c * k
    else:
        a2, b2, c2 = a * k, b * k, c * k + 1
    ans = {"unique": "exactly one solution", "infinite": "infinitely many solutions", "none": "no solution"}[kind]
    return mcq(rng, f"The pair {a}x + {b}y = {c} and {a2}x + {b2}y = {c2} has", ans,
               [v for v in ["exactly one solution", "infinitely many solutions", "no solution", "exactly two solutions"] if v != ans],
               solution="Compare a₁/a₂, b₁/b₂ and c₁/c₂.", difficulty="medium")


@chapter("MAT10-03")
def word_sum_diff(rng: random.Random):
    x, y = rng.randint(10, 60), rng.randint(5, 40)
    if x <= y:
        x, y = y + 3, x
    return mcq(rng, f"The sum of two numbers is {x + y} and their difference is {x - y}. The larger number is", x,
               [y, x + 1, (x + y) // 2, x - y], solution=f"Adding: 2x = {2 * x}, so x = {x}.", difficulty="easy")


@chapter("MAT10-03")
def word_cost(rng: random.Random):
    p, q = rng.randint(5, 40), rng.randint(5, 40)
    a1, b1, a2, b2 = rng.randint(1, 4), rng.randint(1, 4), rng.randint(1, 4), rng.randint(1, 4)
    if a1 * b2 == a2 * b1:
        return None
    return numerical(f"{a1} pens and {b1} pencils cost ₹{a1 * p + b1 * q}, while {a2} pens and {b2} pencils cost ₹{a2 * p + b2 * q}. Find the cost of one pen (in ₹).",
                     p, solution=f"Solving the pair gives pen = ₹{p}, pencil = ₹{q}.", difficulty="medium")


@chapter("MAT10-03")
def find_k_parallel(rng: random.Random):
    a, b = rng.randint(1, 6), rng.randint(1, 6)
    m = rng.randint(2, 5)
    return numerical(f"For what value of k do the lines {a}x + {b}y = 5 and {a * m}x + ky = 7 have no solution?", b * m,
                     solution=f"Need a₁/a₂ = b₁/b₂ ≠ c₁/c₂: k = {b}×{m} = {b * m}.", difficulty="medium")


# ---------------- MAT10-04 Quadratic Equations ----------------
@chapter("MAT10-04")
def roots_int(rng: random.Random):
    r1, r2 = rng.randint(-9, 9), rng.randint(-9, 9)
    if r1 == r2:
        return None
    b, c = -(r1 + r2), r1 * r2
    return mcq(rng, f"The roots of x² {'+' if b >= 0 else '−'} {abs(b)}x {'+' if c >= 0 else '−'} {abs(c)} = 0 are",
               f"{min(r1, r2)} and {max(r1, r2)}", [f"{-max(r1, r2)} and {-min(r1, r2)}", f"{min(r1, r2) + 1} and {max(r1, r2) - 1}", f"{r1 * 2} and {r2 * 2}", f"{abs(r1)} and {abs(r2) + 1}"],
               solution="Factorise by splitting the middle term.", difficulty="easy")


@chapter("MAT10-04")
def discriminant(rng: random.Random):
    a, b, c = rng.randint(1, 5), rng.randint(-10, 10), rng.randint(-10, 10)
    d = b * b - 4 * a * c
    return numerical(f"Find the discriminant of {a}x² {'+' if b >= 0 else '−'} {abs(b)}x {'+' if c >= 0 else '−'} {abs(c)} = 0.", d,
                     solution=f"D = b² − 4ac = {b * b} − {4 * a * c} = {d}.", difficulty="easy")


@chapter("MAT10-04")
def nature(rng: random.Random):
    a, b, c = rng.randint(1, 5), rng.randint(-8, 8), rng.randint(-6, 8)
    d = b * b - 4 * a * c
    ans = "two distinct real roots" if d > 0 else "two equal real roots" if d == 0 else "no real roots"
    return mcq(rng, f"The equation {a}x² {'+' if b >= 0 else '−'} {abs(b)}x {'+' if c >= 0 else '−'} {abs(c)} = 0 has", ans,
               [v for v in ["two distinct real roots", "two equal real roots", "no real roots", "more than two real roots"] if v != ans],
               solution=f"D = {d}; " + ("D > 0." if d > 0 else "D = 0." if d == 0 else "D < 0."), difficulty="medium")


@chapter("MAT10-04")
def equal_roots_k(rng: random.Random):
    a = rng.choice([1, 2, 3, 4])
    m = rng.randint(1, 6)
    c = m * m * a  # 4ac = b² with b = 2m·a → b = 2am, c = a m²
    b = 2 * a * m
    return numerical(f"Find the positive value of k for which {a}x² + kx + {c} = 0 has equal roots.", b,
                     solution=f"k² = 4·{a}·{c} = {b * b}, so k = {b}.", difficulty="medium")


@chapter("MAT10-04")
def word_product(rng: random.Random):
    n = rng.randint(5, 25)
    return numerical(f"The product of two consecutive positive integers is {n * (n + 1)}. Find the smaller integer.", n,
                     solution=f"x(x + 1) = {n * (n + 1)} gives x = {n}.", difficulty="medium")


# ---------------- MAT10-05 Arithmetic Progressions ----------------
@chapter("MAT10-05")
def nth_term(rng: random.Random):
    a, d, n = rng.randint(-10, 20), rng.choice([-5, -4, -3, -2, 2, 3, 4, 5, 6, 7]), rng.randint(8, 40)
    t = a + (n - 1) * d
    seq = ", ".join(str(a + i * d) for i in range(3))
    return mcq(rng, f"Find the {ordinal(n)} term of the AP {seq}, ...", t, [a + n * d, a + (n - 2) * d, t + a, n * d],
               solution=f"aₙ = a + (n − 1)d = {a} + {n - 1}×{d} = {t}.", difficulty="easy")


@chapter("MAT10-05")
def sum_n(rng: random.Random):
    a, d, n = rng.randint(1, 15), rng.randint(1, 8), rng.randint(5, 30)
    s = n * (2 * a + (n - 1) * d) // 2
    seq = ", ".join(str(a + i * d) for i in range(3))
    return numerical(f"Find the sum of the first {n} terms of the AP {seq}, ...", s,
                     solution=f"Sₙ = n/2 [2a + (n − 1)d] = {n}/2 × [{2 * a} + {(n - 1) * d}] = {s}.", difficulty="medium")


@chapter("MAT10-05")
def which_term(rng: random.Random):
    a, d, n = rng.randint(1, 20), rng.randint(2, 9), rng.randint(10, 60)
    t = a + (n - 1) * d
    return mcq(rng, f"Which term of the AP {a}, {a + d}, {a + 2 * d}, ... is {t}?", n, [n - 1, n + 1, t // d, n + 2],
               solution=f"{a} + (n − 1){d} = {t} ⇒ n = {n}.", difficulty="easy")


@chapter("MAT10-05")
def common_diff(rng: random.Random):
    a, d = rng.randint(-20, 30), rng.choice([-7, -3, -2, 2, 3, 5, 8, 11])
    return mcq(rng, f"The common difference of the AP {a}, {a + d}, {a + 2 * d}, {a + 3 * d}, ... is", d, [-d, a, d + 1, 2 * d],
               solution=f"d = {a + d} − {a} = {d}.", difficulty="easy")


@chapter("MAT10-05")
def sum_first_n_naturals(rng: random.Random):
    n = rng.randint(10, 100)
    return numerical(f"Find the sum of the first {n} natural numbers.", n * (n + 1) // 2,
                     solution=f"S = n(n + 1)/2 = {n}×{n + 1}/2 = {n * (n + 1) // 2}.", difficulty="easy")


# ---------------- MAT10-06 Triangles ----------------
@chapter("MAT10-06")
def bpt(rng: random.Random):
    ad, db, ae = rng.randint(2, 9), rng.randint(2, 9), rng.randint(2, 12)
    ec = F(ae * db, ad)
    return mcq(rng, f"In △ABC, DE ∥ BC with D on AB and E on AC. If AD = {ad} cm, DB = {db} cm and AE = {ae} cm, then EC =",
               ec, [F(ae * ad, db), ec + 1, F(ae, 2), ae + db - ad], unit="cm",
               solution=f"By BPT, AD/DB = AE/EC ⇒ EC = {ae}×{db}/{ad} = {fmt(ec)} cm.", difficulty="medium")


@chapter("MAT10-06")
def area_ratio(rng: random.Random):
    p, q = rng.randint(1, 9), rng.randint(1, 9)
    if p == q:
        return None
    return mcq(rng, f"Two similar triangles have corresponding sides in the ratio {p} : {q}. The ratio of their areas is",
               f"{p * p} : {q * q}", [f"{p} : {q}", f"{q * q} : {p * p}", f"{2 * p} : {2 * q}", f"{p ** 3} : {q ** 3}"],
               solution="Ratio of areas = square of ratio of corresponding sides.", difficulty="easy")


@chapter("MAT10-06")
def pythag(rng: random.Random):
    m, n = rng.randint(2, 6), rng.randint(1, 5)
    if m <= n:
        return None
    k = rng.randint(1, 3)
    a, b, c = k * (m * m - n * n), k * 2 * m * n, k * (m * m + n * n)
    return numerical(f"In a right triangle the two shorter sides are {a} cm and {b} cm. Find the hypotenuse (in cm).", c,
                     solution=f"√({a}² + {b}²) = {c} cm.", difficulty="easy")


@chapter("MAT10-06")
def is_right(rng: random.Random):
    trip = rng.choice([(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25), (6, 8, 10)])
    k = rng.randint(1, 3)
    good = tuple(k * t for t in trip)
    bad = [(good[0], good[1] + 1, good[2]), (good[0] + 1, good[1], good[2] + 1), (good[0], good[1], good[2] + 2)]
    return mcq(rng, "Which set of side lengths forms a right triangle?", ", ".join(map(str, good)), [", ".join(map(str, b)) for b in bad],
               solution=f"{good[0]}² + {good[1]}² = {good[2]}².", difficulty="easy")


@chapter("MAT10-06")
def similar_side(rng: random.Random):
    a, b, k = rng.randint(3, 12), rng.randint(3, 12), rng.choice([F(1, 2), F(2), F(3), F(3, 2)])
    return mcq(rng, f"△ABC ~ △PQR with AB = {a} cm, BC = {b} cm and PQ = {fmt(a * k)} cm. Find QR.",
               b * k, [b, a * k, b * k + 1, b / k], unit="cm",
               solution=f"Scale factor = PQ/AB = {fmt(k)}, so QR = {b}×{fmt(k)}.", difficulty="medium")


# ---------------- MAT10-07 Coordinate Geometry ----------------
@chapter("MAT10-07")
def distance(rng: random.Random):
    tri = rng.choice([(3, 4, 5), (6, 8, 10), (5, 12, 13), (8, 15, 17)])
    x1, y1 = rng.randint(-6, 6), rng.randint(-6, 6)
    sx, sy = rng.choice([-1, 1]), rng.choice([-1, 1])
    x2, y2 = x1 + sx * tri[0], y1 + sy * tri[1]
    return mcq(rng, f"Find the distance between ({x1}, {y1}) and ({x2}, {y2}).", tri[2], [tri[0] + tri[1], tri[2] + 1, tri[2] ** 2, abs(tri[1] - tri[0])],
               unit="units", solution=f"√({tri[0]}² + {tri[1]}²) = {tri[2]}.", difficulty="easy")


@chapter("MAT10-07")
def midpoint(rng: random.Random):
    x1, y1, x2, y2 = (rng.randint(-10, 10) for _ in range(4))
    mx, my = F(x1 + x2, 2), F(y1 + y2, 2)
    return mcq(rng, f"The mid-point of the segment joining ({x1}, {y1}) and ({x2}, {y2}) is",
               f"({fmt(mx)}, {fmt(my)})", [f"({fmt(my)}, {fmt(mx)})", f"({x1 + x2}, {y1 + y2})", f"({fmt(F(x2 - x1, 2))}, {fmt(F(y2 - y1, 2))})"],
               solution="Mid-point = ((x₁ + x₂)/2, (y₁ + y₂)/2).", difficulty="easy")


@chapter("MAT10-07")
def section(rng: random.Random):
    m, n = rng.randint(1, 4), rng.randint(1, 4)
    x1, y1, x2, y2 = (rng.randint(-8, 8) for _ in range(4))
    px, py = F(m * x2 + n * x1, m + n), F(m * y2 + n * y1, m + n)
    return mcq(rng, f"The point dividing the join of A({x1}, {y1}) and B({x2}, {y2}) internally in the ratio {m} : {n} is",
               f"({fmt(px)}, {fmt(py)})",
               [f"({fmt(F(n * x2 + m * x1, m + n))}, {fmt(F(n * y2 + m * y1, m + n))})", f"({fmt(px + 1)}, {fmt(py)})", f"({fmt(F(x1 + x2, 2))}, {fmt(F(y1 + y2, 2))})"],
               solution="Section formula: ((m x₂ + n x₁)/(m + n), (m y₂ + n y₁)/(m + n)).", difficulty="medium")


@chapter("MAT10-07")
def dist_origin(rng: random.Random):
    tri = rng.choice([(3, 4, 5), (6, 8, 10), (5, 12, 13), (9, 12, 15)])
    x, y = rng.choice([-1, 1]) * tri[0], rng.choice([-1, 1]) * tri[1]
    return numerical(f"Find the distance of the point ({x}, {y}) from the origin.", tri[2],
                     solution=f"√({x}² + {y}²) = {tri[2]}.", difficulty="easy")


@chapter("MAT10-07")
def axis_ratio(rng: random.Random):
    x1, x2 = -rng.randint(1, 9), rng.randint(1, 9)
    y1, y2 = rng.randint(-5, 5), rng.randint(-5, 5)
    a, b = -x1, x2
    g = gcd(a, b)
    return mcq(rng, f"In what ratio does the y-axis divide the segment joining ({x1}, {y1}) and ({x2}, {y2})?",
               f"{a // g} : {b // g}", [f"{b // g} : {a // g}", f"{a} : {a + b}", f"1 : {a + b}"],
               solution="On the y-axis x = 0: k·x₂ + x₁ = 0.", difficulty="medium")


# ---------------- MAT10-08 Trigonometry ----------------
STD = {0: (0, 1), 30: ("1/2", "√3/2"), 45: ("1/√2", "1/√2"), 60: ("√3/2", "1/2"), 90: (1, 0)}
TAN = {0: "0", 30: "1/√3", 45: "1", 60: "√3"}


@chapter("MAT10-08")
def std_values(rng: random.Random):
    ang = rng.choice([30, 45, 60])
    fn = rng.choice(["sin", "cos", "tan"])
    val = {"sin": STD[ang][0], "cos": STD[ang][1], "tan": TAN[ang]}[fn]
    pool = ["1/2", "√3/2", "1/√2", "1/√3", "√3", "1", "2"]
    return mcq(rng, f"The value of {fn} {ang}° is", str(val), [p for p in pool if p != str(val)][:5],
               solution=f"Standard value: {fn} {ang}° = {val}.", difficulty="easy")


@chapter("MAT10-08")
def identity_value(rng: random.Random):
    ang = rng.randint(1, 89)
    k = rng.randint(2, 9)
    return mcq(rng, f"The value of {k}(sin² {ang}° + cos² {ang}°) is", k, [k * 2, 1, 0, k - 1],
               solution="sin²θ + cos²θ = 1.", difficulty="easy")


@chapter("MAT10-08")
def ratio_from_one(rng: random.Random):
    tri = rng.choice([(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25)])
    o, a, h = tri
    return mcq(rng, f"If sin A = {o}/{h}, then tan A =", F(o, a), [F(a, o), F(a, h), F(h, a), F(o, h)],
               solution=f"Opposite = {o}, hypotenuse = {h}, so adjacent = {a}; tan A = {o}/{a}.", difficulty="medium")


@chapter("MAT10-08")
def complementary(rng: random.Random):
    a = rng.randint(10, 80)
    return mcq(rng, f"The value of sin {a}° / cos {90 - a}° is", 1, [0, 2, F(1, 2), -1],
               solution=f"cos(90° − θ) = sin θ, so cos {90 - a}° = sin {a}°.", difficulty="easy")


@chapter("MAT10-08")
def sec_tan(rng: random.Random):
    ang = rng.randint(5, 85)
    k = rng.randint(2, 7)
    return numerical(f"Evaluate {k}(sec² {ang}° − tan² {ang}°).", k, solution="sec²θ − tan²θ = 1.", difficulty="easy")


# ---------------- MAT10-09 Applications of trigonometry ----------------
@chapter("MAT10-09")
def height_45(rng: random.Random):
    d = rng.randint(10, 90)
    return mcq(rng, f"From a point {d} m from the foot of a tower, the angle of elevation of its top is 45°. The height of the tower is",
               d, [d * 2, F(d, 2), d + 10, d - 5], unit="m", solution="tan 45° = h/d = 1, so h = d.", difficulty="easy")


@chapter("MAT10-09")
def height_60(rng: random.Random):
    d = rng.randint(5, 40)
    return mcq(rng, f"The angle of elevation of the top of a pole from a point {d} m away is 60°. The height of the pole is",
               f"{d}√3 m", [f"{d}/√3 m", f"{2 * d} m", f"{d} m", f"{d}√2 m"], solution="h = d tan 60° = d√3.", difficulty="easy")


@chapter("MAT10-09")
def shadow_30(rng: random.Random):
    h = rng.randint(5, 40)
    return mcq(rng, f"A tower {h}√3 m tall casts a shadow when the sun's elevation is 30°. The shadow length is",
               f"{3 * h} m", [f"{h} m", f"{h}√3 m", f"{2 * h} m", f"{h * 6} m"],
               solution=f"tan 30° = {h}√3 / L ⇒ L = {h}√3 × √3 = {3 * h} m.", difficulty="medium")


@chapter("MAT10-09")
def ladder(rng: random.Random):
    l = rng.choice([4, 6, 8, 10, 12, 14, 16, 20])
    return numerical(f"A ladder {l} m long leans against a wall making 30° with the ground. How high up the wall does it reach (in m)?",
                     l / 2, solution=f"h = {l} sin 30° = {l / 2:g} m.", difficulty="easy", tolerance=0.01)


@chapter("MAT10-09")
def depression(rng: random.Random):
    h = rng.randint(10, 80)
    return mcq(rng, f"From the top of a {h} m high cliff, the angle of depression of a boat is 45°. How far is the boat from the foot of the cliff?",
               h, [2 * h, F(h, 2), h + 5, h * 3], unit="m", solution="Angle of depression = angle of elevation from the boat; tan 45° = 1.", difficulty="easy")


# ---------------- MAT10-10 Circles ----------------
@chapter("MAT10-10")
def tangent_length(rng: random.Random):
    r, t, d = rng.choice([(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25), (9, 40, 41), (6, 8, 10)])
    return mcq(rng, f"The length of the tangent from a point {d} cm from the centre of a circle of radius {r} cm is",
               t, [d - r, d + r, t + 1, r + t - d + 1], unit="cm", solution=f"√({d}² − {r}²) = {t} cm.", difficulty="easy")


@chapter("MAT10-10")
def radius_from_tangent(rng: random.Random):
    r, t, d = rng.choice([(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25), (20, 21, 29)])
    return numerical(f"A tangent of length {t} cm is drawn from a point {d} cm from the centre of a circle. Find the radius (in cm).", r,
                     solution=f"r = √({d}² − {t}²) = {r} cm.", difficulty="easy")


@chapter("MAT10-10")
def angle_tangents(rng: random.Random):
    a = rng.choice(range(30, 160, 5))
    return mcq(rng, f"Two tangents from an external point P touch a circle with centre O at A and B. If ∠AOB = {a}°, then ∠APB =",
               180 - a, [a, 90 - a // 2, 180 - a // 2, 90], unit="°", solution="OAPB has two right angles, so ∠APB = 180° − ∠AOB.", difficulty="medium")


@chapter("MAT10-10")
def chord_from_concentric(rng: random.Random):
    r, half, R = rng.choice([(3, 4, 5), (5, 12, 13), (8, 15, 17), (6, 8, 10), (7, 24, 25)])
    return numerical(f"Two concentric circles have radii {R} cm and {r} cm. Find the length (in cm) of the chord of the larger circle that touches the smaller circle.",
                     2 * half, solution=f"Half chord = √({R}² − {r}²) = {half}; chord = {2 * half} cm.", difficulty="medium")


# ---------------- MAT10-11 Areas related to circles ----------------
@chapter("MAT10-11")
def sector_area(rng: random.Random):
    r = rng.choice([7, 14, 21, 28, 35])
    th = rng.choice([30, 45, 60, 90, 120, 180])
    a = F(th, 360) * F(22, 7) * r * r
    return mcq(rng, f"Find the area of a sector of radius {r} cm and angle {th}° (use π = 22/7).", a, [a * 2, F(th, 360) * F(22, 7) * 2 * r, a + r, F(th, 180) * F(22, 7) * r],
               unit="cm²", solution=f"(θ/360)πr² = ({th}/360)×(22/7)×{r}² = {fmt(a)} cm².", difficulty="medium")


@chapter("MAT10-11")
def arc_length(rng: random.Random):
    r = rng.choice([7, 14, 21, 28, 42])
    th = rng.choice([30, 45, 60, 90, 120, 180])
    L = F(th, 360) * 2 * F(22, 7) * r
    return mcq(rng, f"Find the length of an arc of a circle of radius {r} cm subtending {th}° at the centre (π = 22/7).", L,
               [L * 2, F(th, 360) * F(22, 7) * r * r, L + 1, F(th, 360) * F(22, 7) * r], unit="cm",
               solution=f"(θ/360)×2πr = {fmt(L)} cm.", difficulty="medium")


@chapter("MAT10-11")
def minute_hand(rng: random.Random):
    r = rng.choice([7, 14, 21])
    m = rng.choice([5, 10, 15, 20, 30])
    a = F(6 * m, 360) * F(22, 7) * r * r
    return mcq(rng, f"The minute hand of a clock is {r} cm long. Find the area swept by it in {m} minutes (π = 22/7).", a,
               [a * 2, F(m, 60) * 2 * F(22, 7) * r, a + 7, F(m, 30) * F(22, 7) * r * r], unit="cm²",
               solution=f"In {m} min the hand turns {6 * m}°; area = ({6 * m}/360)πr².", difficulty="medium")


@chapter("MAT10-11")
def circle_area(rng: random.Random):
    r = rng.choice([7, 14, 21, 35, 3.5])
    a = F(22, 7) * F(r) ** 2 if isinstance(r, int) else F(22, 7) * F(7, 2) ** 2
    return mcq(rng, f"The area of a circle of radius {r} cm is (π = 22/7)", a, [a * 2, F(22, 7) * 2 * F(r), a / 2, a + 22], unit="cm²",
               solution="Area = πr².", difficulty="easy")


@chapter("MAT10-11")
def circumference(rng: random.Random):
    d = rng.choice([14, 28, 35, 42, 56, 70])
    c = F(22, 7) * d
    return numerical(f"Find the circumference (in cm) of a circle of diameter {d} cm (π = 22/7).", float(c),
                     solution=f"C = πd = (22/7)×{d} = {fmt(c)} cm.", difficulty="easy", tolerance=0.01)


# ---------------- MAT10-12 Surface areas and volumes ----------------
@chapter("MAT10-12")
def cyl_volume(rng: random.Random):
    r, h = rng.choice([7, 14, 21]), rng.randint(2, 20)
    v = F(22, 7) * r * r * h
    return mcq(rng, f"Find the volume of a cylinder of radius {r} cm and height {h} cm (π = 22/7).", v,
               [v * 2, F(22, 7) * 2 * r * h, F(1, 3) * v, v + 100], unit="cm³", solution="V = πr²h.", difficulty="easy")


@chapter("MAT10-12")
def cone_volume(rng: random.Random):
    r, h = rng.choice([7, 14, 21]), rng.choice([3, 6, 9, 12, 15])
    v = F(1, 3) * F(22, 7) * r * r * h
    return mcq(rng, f"Find the volume of a cone of radius {r} cm and height {h} cm (π = 22/7).", v,
               [v * 3, v * 2, F(22, 7) * r * h, v + 22], unit="cm³", solution="V = (1/3)πr²h.", difficulty="easy")


@chapter("MAT10-12")
def sphere_volume(rng: random.Random):
    r = rng.choice([7, 14, 21, F(7, 2)])
    v = F(4, 3) * F(22, 7) * F(r) ** 3
    return mcq(rng, f"Find the volume of a sphere of radius {fmt(F(r))} cm (π = 22/7).", v,
               [v * 2, 4 * F(22, 7) * F(r) ** 2, F(2, 3) * F(22, 7) * F(r) ** 3, v * 3], unit="cm³",
               solution="V = (4/3)πr³.", difficulty="medium")


@chapter("MAT10-12")
def hemi_tsa(rng: random.Random):
    r = rng.choice([7, 14, 21])
    a = 3 * F(22, 7) * r * r
    return mcq(rng, f"Find the total surface area of a solid hemisphere of radius {r} cm (π = 22/7).", a,
               [2 * F(22, 7) * r * r, 4 * F(22, 7) * r * r, F(22, 7) * r * r, a + 44], unit="cm²",
               solution="TSA = 3πr².", difficulty="medium")


@chapter("MAT10-12")
def cuboid(rng: random.Random):
    l, b, h = rng.randint(2, 15), rng.randint(2, 15), rng.randint(2, 15)
    return numerical(f"Find the total surface area (in cm²) of a cuboid {l} cm × {b} cm × {h} cm.", 2 * (l * b + b * h + h * l),
                     solution=f"2(lb + bh + hl) = {2 * (l * b + b * h + h * l)} cm².", difficulty="easy")


@chapter("MAT10-12")
def melt_spheres(rng: random.Random):
    r, R = rng.randint(1, 3), rng.randint(4, 9)
    n = F(R ** 3, r ** 3)
    if n.denominator != 1:
        return None
    return numerical(f"A metal sphere of radius {R} cm is melted and recast into small spheres of radius {r} cm. How many small spheres are made?",
                     int(n), solution=f"Number = R³/r³ = {R ** 3}/{r ** 3} = {int(n)}.", difficulty="medium")


# ---------------- MAT10-13 Statistics ----------------
@chapter("MAT10-13")
def mean_list(rng: random.Random):
    n = rng.randint(5, 9)
    xs = [rng.randint(1, 50) for _ in range(n)]
    m = F(sum(xs), n)
    return mcq(rng, f"Find the mean of {', '.join(map(str, xs))}.", m, [m + 1, F(sum(xs), n - 1), sorted(xs)[n // 2], m - 1],
               solution=f"Mean = {sum(xs)}/{n} = {fmt(m)}.", difficulty="easy")


@chapter("MAT10-13")
def median_list(rng: random.Random):
    n = rng.choice([5, 7, 9])
    xs = rng.sample(range(1, 80), n)
    med = sorted(xs)[n // 2]
    return mcq(rng, f"Find the median of {', '.join(map(str, xs))}.", med, [xs[n // 2], sorted(xs)[n // 2 - 1], sorted(xs)[n // 2 + 1], F(sum(xs), n)],
               solution="Arrange in order and take the middle value.", difficulty="easy")


@chapter("MAT10-13")
def mode_list(rng: random.Random):
    base = rng.sample(range(1, 30), 5)
    mode = base[0]
    xs = base + [mode, mode]
    rng.shuffle(xs)
    return numerical(f"Find the mode of {', '.join(map(str, xs))}.", mode, solution=f"{mode} occurs most often.", difficulty="easy")


@chapter("MAT10-13")
def empirical(rng: random.Random):
    mean, med = rng.randint(20, 60), rng.randint(20, 60)
    mode = 3 * med - 2 * mean
    if mean == med or abs(mean - med) > 8 or mode <= 0:
        return None  # keep to a realistic, moderately skewed distribution
    return numerical(f"For a moderately skewed distribution, mean = {mean} and median = {med}. Find the mode using the empirical relation.",
                     mode, solution=f"Mode = 3 Median − 2 Mean = {3 * med} − {2 * mean} = {mode}.", difficulty="medium")


@chapter("MAT10-13")
def class_mark(rng: random.Random):
    lo = rng.randint(0, 90)
    w = rng.choice([5, 10, 20])
    return mcq(rng, f"The class mark of the class {lo} – {lo + w} is", F(2 * lo + w, 2), [lo, lo + w, w, F(lo + w, 2)],
               solution="Class mark = (lower + upper)/2.", difficulty="easy")


# ---------------- MAT10-14 Probability ----------------
@chapter("MAT10-14")
def die_event(rng: random.Random):
    kind = rng.choice(["even", "prime", "greater than 4", "less than 3", "a multiple of 3", "odd"])
    fav = {"even": [2, 4, 6], "prime": [2, 3, 5], "greater than 4": [5, 6], "less than 3": [1, 2],
           "a multiple of 3": [3, 6], "odd": [1, 3, 5]}[kind]
    p = F(len(fav), 6)
    return mcq(rng, f"A die is thrown once. What is the probability of getting a number that is {kind}?", p,
               [1 - p if 1 - p != p else F(1, 6), F(len(fav), 12), F(1, 6) if p != F(1, 6) else F(5, 6), F(len(fav) + 1, 6)],
               solution=f"Favourable outcomes {fav} out of 6.", difficulty="easy")


@chapter("MAT10-14")
def balls(rng: random.Random):
    r, b, g = rng.randint(1, 9), rng.randint(1, 9), rng.randint(1, 9)
    col = rng.choice(["red", "blue", "green"])
    n = {"red": r, "blue": b, "green": g}[col]
    p = F(n, r + b + g)
    return mcq(rng, f"A bag has {r} red, {b} blue and {g} green balls. One ball is drawn at random. P({col}) =", p,
               [1 - p, F(n, r + b + g - n) if r + b + g - n else F(1, 2), F(1, 3), F(n + 1, r + b + g)],
               solution=f"{n} favourable out of {r + b + g}.", difficulty="easy")


@chapter("MAT10-14")
def complement(rng: random.Random):
    p = F(rng.randint(1, 19), 20)
    return mcq(rng, f"If P(E) = {fmt(p)}, then P(not E) =", 1 - p, [p, 1 + p, F(1, 2), 1 - p / 2],
               solution="P(not E) = 1 − P(E).", difficulty="easy")


@chapter("MAT10-14")
def two_coins(rng: random.Random):
    k = rng.choice([0, 1, 2])
    p = {0: F(1, 4), 1: F(1, 2), 2: F(1, 4)}[k]
    what = {0: "no head", 1: "exactly one head", 2: "two heads"}[k]
    return mcq(rng, f"Two coins are tossed together. The probability of getting {what} is", p, [F(1, 3), F(3, 4), F(2, 3), 1 - p if 1 - p != p else F(1, 8)],
               solution="Outcomes: HH, HT, TH, TT.", difficulty="easy")


@chapter("MAT10-14")
def cards(rng: random.Random):
    kind, n = rng.choice([("a king", 4), ("a red card", 26), ("a spade", 13), ("a face card", 12), ("an ace of hearts", 1), ("a black queen", 2)])
    p = F(n, 52)
    return mcq(rng, f"One card is drawn from a well-shuffled deck of 52 cards. P({kind}) =", p, [1 - p, F(n, 13), F(1, 4) if p != F(1, 4) else F(1, 2), F(n + 1, 52)],
               solution=f"{n} favourable cards out of 52.", difficulty="easy")


@chapter("MAT10-14")
def two_dice_sum(rng: random.Random):
    s = rng.randint(2, 12)
    ways = sum(1 for a in range(1, 7) for b in range(1, 7) if a + b == s)
    p = F(ways, 36)
    return mcq(rng, f"Two dice are thrown together. The probability that the sum is {s} is", p, [F(ways, 6), F(1, 6) if p != F(1, 6) else F(1, 12), F(ways + 1, 36), F(s, 36)],
               solution=f"{ways} of the 36 outcomes give sum {s}.", difficulty="medium")


@chapter("MAT10-10")
def circumscribed_quad(rng: random.Random):
    ab, cd, bc = rng.randint(4, 20), rng.randint(4, 20), rng.randint(4, 20)
    ad = ab + cd - bc
    if ad <= 0:
        return None
    return numerical(f"A quadrilateral ABCD is drawn to circumscribe a circle. If AB = {ab} cm, BC = {bc} cm and CD = {cd} cm, find AD (in cm).",
                     ad, solution=f"AB + CD = BC + AD ⇒ AD = {ab} + {cd} − {bc} = {ad} cm.", difficulty="medium")


@chapter("MAT10-10")
def equal_tangents(rng: random.Random):
    x = rng.randint(3, 25)
    return mcq(rng, f"PA and PB are tangents from an external point P to a circle. If PA = {x} cm, then PB =", x, [2 * x, x + 1, F(x, 2), x - 1],
               unit="cm", solution="Tangents from an external point are equal in length.", difficulty="easy")


@chapter("MAT10-10")
def angle_opa(rng: random.Random):
    apb = rng.choice(range(20, 160, 10))
    return mcq(rng, f"Tangents PA and PB from P touch a circle with centre O. If ∠APB = {apb}°, find ∠OPA.", F(apb, 2),
               [apb, 90 - F(apb, 2), 180 - apb, 90], unit="°", solution="OP bisects ∠APB.", difficulty="medium")


@chapter("MAT10-10")
def angle_aob(rng: random.Random):
    apb = rng.choice(range(20, 160, 5))
    return numerical(f"Tangents PA and PB from P touch a circle with centre O. If ∠APB = {apb}°, find ∠AOB in degrees.", 180 - apb,
                     solution=f"∠AOB = 180° − {apb}° = {180 - apb}°.", difficulty="medium")


@chapter("MAT10-10")
def tangent_op(rng: random.Random):
    r, t, d = rng.choice([(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25), (9, 40, 41), (6, 8, 10), (12, 16, 20), (15, 20, 25)])
    return numerical(f"The tangent from a point P to a circle of radius {r} cm has length {t} cm. Find the distance of P from the centre (in cm).",
                     d, solution=f"OP = √({r}² + {t}²) = {d} cm.", difficulty="easy")


@chapter("MAT10-11")
def segment_quadrant(rng: random.Random):
    r = rng.choice([7, 14, 21, 28])
    a = F(1, 4) * F(22, 7) * r * r - F(1, 2) * r * r
    return mcq(rng, f"Find the area of the minor segment of a circle of radius {r} cm cut off by a chord that subtends 90° at the centre (π = 22/7).", a,
               [F(1, 4) * F(22, 7) * r * r, F(1, 2) * r * r, a * 2, a + r], unit="cm²",
               solution="Segment = sector − triangle = (90/360)πr² − (1/2)r².", difficulty="hard")


@chapter("MAT10-11")
def ring_area(rng: random.Random):
    r1, r2 = sorted(rng.sample([7, 14, 21, 28, 35], 2))
    a = F(22, 7) * (r2 * r2 - r1 * r1)
    return numerical(f"Find the area (in cm²) of the ring between two concentric circles of radii {r2} cm and {r1} cm (π = 22/7).", float(a),
                     solution=f"π(R² − r²) = (22/7)({r2 * r2} − {r1 * r1}) = {fmt(a)} cm².", difficulty="medium", tolerance=0.01)


@chapter("MAT10-11")
def sector_perimeter(rng: random.Random):
    r = rng.choice([7, 14, 21, 28])
    th = rng.choice([45, 60, 90, 120])
    p = 2 * r + F(th, 360) * 2 * F(22, 7) * r
    return mcq(rng, f"Find the perimeter of a sector of radius {r} cm and angle {th}° (π = 22/7).", p,
               [F(th, 360) * 2 * F(22, 7) * r, p + r, 2 * r, p * 2], unit="cm", solution="Perimeter = 2r + arc length.", difficulty="medium")


@chapter("MAT10-11")
def wheel_revolutions(rng: random.Random):
    d = rng.choice([7, 14, 28, 35, 70])
    n = rng.randint(10, 500)
    dist = F(22, 7) * d * n
    if dist.denominator != 1:
        return None
    return numerical(f"A wheel of diameter {d} cm makes {n} revolutions. How far (in cm) does it travel? (π = 22/7)", int(dist),
                     solution=f"Distance = n × πd = {n} × (22/7) × {d} = {int(dist)} cm.", difficulty="medium")
