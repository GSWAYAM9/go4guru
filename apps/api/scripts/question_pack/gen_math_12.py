"""Class 12 Mathematics templates (answers computed)."""

from __future__ import annotations

import math
import random
from fractions import Fraction as F

from gen_core import chapter, fmt, mcq, numerical


def sgn(v) -> str:
    return "+" if v >= 0 else "−"


def term(c: int, var: str = "x") -> str:
    """'3x', 'x', '−x', '−3x' with sign handling for the first term."""
    if c == 1:
        return var
    if c == -1:
        return f"−{var}"
    return f"{c}{var}".replace("-", "−")


# ---------------- MAT12-01 Relations and Functions ----------------
@chapter("MAT12-01")
def num_functions(rng: random.Random):
    m, n = rng.randint(2, 5), rng.randint(2, 5)
    return mcq(rng, f"How many functions are there from a set with {m} elements to a set with {n} elements?", n**m,
               [m**n, m * n, 2 ** (m * n), math.perm(n, m) if n >= m else n**m + 1], solution="Each of the m elements has n images: nᵐ.", difficulty="medium")


@chapter("MAT12-01")
def num_bijections(rng: random.Random):
    n = rng.randint(2, 7)
    return numerical(f"How many one-one onto functions are there from a set with {n} elements to itself?", math.factorial(n),
                     solution=f"{n}! bijections.", difficulty="easy")


@chapter("MAT12-01")
def num_reflexive(rng: random.Random):
    n = rng.randint(2, 4)
    return numerical(f"How many reflexive relations are there on a set with {n} elements?", 2 ** (n * n - n),
                     solution=f"The {n} diagonal pairs must be present; the other n² − n pairs are free: 2^{n * n - n}.", difficulty="hard")


@chapter("MAT12-01")
def compose(rng: random.Random):
    a, b, c, d = rng.randint(1, 5), rng.randint(-5, 5), rng.randint(1, 5), rng.randint(-5, 5)
    x = rng.randint(-3, 3)
    v = a * (c * x + d) + b
    return numerical(f"If f(x) = {a}x {sgn(b)} {abs(b)} and g(x) = {c}x {sgn(d)} {abs(d)}, find (f∘g)({x}).", v,
                     solution=f"g({x}) = {c * x + d}; f of that = {v}.", difficulty="easy")


@chapter("MAT12-01")
def inverse_linear(rng: random.Random):
    a, b = rng.randint(2, 7), rng.randint(-9, 9)
    return mcq(rng, f"If f(x) = {a}x {sgn(b)} {abs(b)}, then f⁻¹(x) =", f"(x {sgn(-b)} {abs(b)})/{a}",
               [f"(x {sgn(b)} {abs(b)})/{a}", f"{a}x {sgn(-b)} {abs(b)}", f"x/{a} {sgn(b)} {abs(b)}"], solution="Solve y = f(x) for x.", difficulty="easy")


@chapter("MAT12-01")
def equivalence_classes(rng: random.Random):
    n = rng.randint(2, 7)
    return mcq(rng, f"R = {{(a, b) : a − b is divisible by {n}}} on ℤ is an equivalence relation. How many distinct equivalence classes does it have?",
               n, [n - 1, n + 1, "infinitely many", 2 * n], solution=f"The classes are the remainders 0, 1, ..., {n - 1}.", difficulty="medium")


# ---------------- MAT12-02 Inverse Trigonometric Functions ----------------
VALUES = [("sin⁻¹(1/2)", "π/6"), ("sin⁻¹(−1/2)", "−π/6"), ("cos⁻¹(1/2)", "π/3"), ("cos⁻¹(−1/2)", "2π/3"),
          ("tan⁻¹(1)", "π/4"), ("tan⁻¹(−1)", "−π/4"), ("tan⁻¹(√3)", "π/3"), ("cos⁻¹(0)", "π/2"),
          ("sin⁻¹(√3/2)", "π/3"), ("cos⁻¹(√3/2)", "π/6"), ("cot⁻¹(1)", "π/4"), ("cos⁻¹(−1)", "π"),
          ("sin⁻¹(1/√2)", "π/4"), ("tan⁻¹(1/√3)", "π/6"), ("cos⁻¹(−√3/2)", "5π/6"), ("sec⁻¹(2)", "π/3"),
          ("cosec⁻¹(2)", "π/6"), ("cot⁻¹(−1)", "3π/4")]
POOL = ["π/6", "−π/6", "π/3", "2π/3", "π/4", "−π/4", "π/2", "π", "5π/6", "3π/4"]


@chapter("MAT12-02")
def principal_value(rng: random.Random):
    e, v = rng.choice(VALUES)
    return mcq(rng, f"The principal value of {e} is", v, [p for p in POOL if p != v], solution="Use the principal value branch.", difficulty="easy")


def _pi(fr: F) -> str:
    if fr == 0:
        return "0"
    n, d = fr.numerator, fr.denominator
    sign = "−" if n < 0 else ""
    n = abs(n)
    top = "π" if n == 1 else f"{n}π"
    return f"{sign}{top}" if d == 1 else f"{sign}{top}/{d}"


def _reduce(fn: str, t: F) -> F:
    """Principal value of fn⁻¹(fn(tπ)) computed exactly for multiples of π/6, π/4, π/3."""
    import math as _m
    x = float(t) * _m.pi
    val = {"sin": _m.asin(_m.sin(x)), "cos": _m.acos(_m.cos(x)), "tan": _m.atan(_m.tan(x))}[fn]
    return F(val / _m.pi).limit_denominator(12)


@chapter("MAT12-02")
def inverse_of_function(rng: random.Random):
    fn = rng.choice(["sin", "cos", "tan"])
    t = F(rng.randint(1, 23), rng.choice([6, 4, 3]))
    if fn == "tan" and t.denominator == 2:
        return None
    if (fn == "tan" and (t * 2).denominator == 1 and (t * 2).numerator % 2 == 1):
        return None
    r = _reduce(fn, t)
    if r == t:
        return None
    wrong = [_pi(t), _pi(-r) if r else "π/2", _pi(r + 1), _pi(1 - r)]
    return mcq(rng, f"The value of {fn}⁻¹({fn}({_pi(t)})) is", _pi(r), wrong,
               solution=f"{fn}⁻¹ returns the angle in its principal range with the same {fn} value: {_pi(r)}.", difficulty="hard")


@chapter("MAT12-02")
def sum_identity(rng: random.Random):
    x = F(rng.randint(-9, 9), 10)
    return mcq(rng, f"sin⁻¹({fmt(x)}) + cos⁻¹({fmt(x)}) =", "π/2", ["π", "0", "π/4", "2π"], solution="sin⁻¹x + cos⁻¹x = π/2 for |x| ≤ 1.", difficulty="easy")


@chapter("MAT12-02")
def compose_inverse(rng: random.Random):
    x = F(rng.randint(-9, 9), 10)
    fn = rng.choice(["sin", "cos", "tan"])
    return mcq(rng, f"{fn}({fn}⁻¹({fmt(x)})) =", x, [-x if x else F(1, 2), 1 - x, x * 2 if x else 1], solution="f(f⁻¹(x)) = x in the domain.", difficulty="easy")


@chapter("MAT12-02")
def tan_sum(rng: random.Random):
    pairs = [("1/2", "1/3", "π/4"), ("2", "3", "3π/4"), ("1", "2", "π − tan⁻¹3"), ("1/4", "3/5", "π/4"),
             ("1/5", "2/3", "π/4"), ("1/7", "3/4", "π/4"), ("1/3", "1/2", "π/4"), ("3", "2", "3π/4")]
    a, b, s_ = rng.choice(pairs)
    if "tan⁻¹3" in s_:
        return None
    return mcq(rng, f"tan⁻¹({a}) + tan⁻¹({b}) =", s_, [p for p in POOL if p != s_],
               solution="tan⁻¹x + tan⁻¹y = tan⁻¹((x + y)/(1 − xy)), adjusting by π when xy > 1.", difficulty="medium")


@chapter("MAT12-02")
def sin_of_inverse(rng: random.Random):
    o, a_, h = rng.choice([(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25), (20, 21, 29)])
    fn = rng.choice(["cos", "tan"])
    v = F(a_, h) if fn == "cos" else F(o, a_)
    return mcq(rng, f"{fn}(sin⁻¹({o}/{h})) =", v, [F(o, h), F(h, a_), F(a_, o)], solution=f"Right triangle {o}-{a_}-{h}.", difficulty="medium")


@chapter("MAT12-02")
def domain_asin(rng: random.Random):
    a, b = rng.randint(1, 5), rng.randint(-4, 4)
    lo, hi = F(-1 - b, a), F(1 - b, a)
    return mcq(rng, f"The domain of sin⁻¹({a}x {sgn(b)} {abs(b)}) is", f"[{fmt(lo)}, {fmt(hi)}]", ["[−1, 1]", f"[{fmt(lo - 1)}, {fmt(hi + 1)}]", f"({fmt(lo)}, {fmt(hi)})"],
               solution=f"Need −1 ≤ {a}x {sgn(b)} {abs(b)} ≤ 1.", difficulty="medium")


# ---------------- MAT12-03 Matrices ----------------
def mat(a) -> str:
    return "[" + "; ".join(" ".join(str(x) for x in row) for row in a) + "]"


@chapter("MAT12-03")
def order_product(rng: random.Random):
    m, n, p = rng.randint(1, 5), rng.randint(1, 5), rng.randint(1, 5)
    return mcq(rng, f"A is {m} × {n} and B is {n} × {p}. The order of AB is", f"{m} × {p}", [f"{n} × {n}", f"{p} × {m}", f"{m} × {n}"],
               solution="(m × n)(n × p) = m × p.", difficulty="easy")


@chapter("MAT12-03")
def entry_of_product(rng: random.Random):
    A = [[rng.randint(-4, 5) for _ in range(2)] for _ in range(2)]
    B = [[rng.randint(-4, 5) for _ in range(2)] for _ in range(2)]
    i, j = rng.randint(0, 1), rng.randint(0, 1)
    v = A[i][0] * B[0][j] + A[i][1] * B[1][j]
    return numerical(f"A = {mat(A)} and B = {mat(B)} (rows separated by ';'). Find the entry in row {i + 1}, column {j + 1} of AB.", v,
                     solution=f"Row {i + 1} of A · column {j + 1} of B = {v}.", difficulty="medium")


@chapter("MAT12-03")
def num_matrices(rng: random.Random):
    n = rng.choice([4, 6, 8, 9, 12])
    count = sum(1 for a in range(1, n + 1) if n % a == 0)
    return mcq(rng, f"How many different orders can a matrix with {n} elements have?", count, [count + 1, count - 1, n, 2],
               solution=f"One order for each factor pair of {n}.", difficulty="easy")


@chapter("MAT12-03")
def trace(rng: random.Random):
    A = [[rng.randint(-9, 9) for _ in range(3)] for _ in range(3)]
    return numerical(f"Find the sum of the diagonal elements of A = {mat(A)} (rows separated by ';').", sum(A[i][i] for i in range(3)),
                     solution="Add a₁₁ + a₂₂ + a₃₃.", difficulty="easy")


@chapter("MAT12-03")
def symmetric_count(rng: random.Random):
    n = rng.randint(2, 4)
    return numerical(f"How many independent entries does a {n} × {n} symmetric matrix have?", n * (n + 1) // 2,
                     solution="Diagonal plus entries above it: n(n + 1)/2.", difficulty="medium")


@chapter("MAT12-03")
def skew_diag(rng: random.Random):
    n = rng.randint(2, 5)
    return mcq(rng, f"The diagonal elements of a {n} × {n} skew-symmetric matrix are all", "0", ["1", "−1", "equal to the trace", "arbitrary"][:3] + ["equal to each other but non-zero"],
               solution="aᵢᵢ = −aᵢᵢ ⇒ aᵢᵢ = 0.", difficulty="easy")


# ---------------- MAT12-04 Determinants ----------------
@chapter("MAT12-04")
def det2(rng: random.Random):
    a, b, c, d = (rng.randint(-9, 9) for _ in range(4))
    v = a * d - b * c
    return mcq(rng, f"Evaluate the determinant |{a} {b}; {c} {d}|.", v, [a * d + b * c, -v if v else 1, a * c - b * d, v + 1], solution="ad − bc.", difficulty="easy")


@chapter("MAT12-04")
def det3(rng: random.Random):
    A = [[rng.randint(-4, 4) for _ in range(3)] for _ in range(3)]
    v = (A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0])
         + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]))
    return numerical(f"Find the determinant of {mat(A)} (rows separated by ';').", v, solution="Expand along the first row.", difficulty="medium")


@chapter("MAT12-04")
def det_scale(rng: random.Random):
    n, d, k = rng.randint(2, 3), rng.randint(-6, 6), rng.randint(2, 4)
    if d == 0:
        return None
    return mcq(rng, f"A is a square matrix of order {n} with |A| = {d}. Then |{k}A| =", k**n * d, [k * d, k ** (n + 1) * d, n * k * d], solution="|kA| = kⁿ|A|.", difficulty="medium")


@chapter("MAT12-04")
def det_adj(rng: random.Random):
    n, d = rng.randint(2, 3), rng.randint(2, 6)
    return numerical(f"A is a square matrix of order {n} with |A| = {d}. Find |adj A|.", d ** (n - 1), solution="|adj A| = |A|^(n−1).", difficulty="medium")


@chapter("MAT12-04")
def singular_k(rng: random.Random):
    a, b, d = rng.randint(1, 9), rng.randint(1, 9), rng.randint(1, 9)
    if (a * d) % b:
        return None
    k = a * d // b
    return numerical(f"For what value of k is the matrix [{a} {b}; {k if False else 'k'} {d}] singular?", k,
                     solution=f"{a}·{d} − {b}k = 0 ⇒ k = {k}.", difficulty="medium")


@chapter("MAT12-04")
def triangle_area(rng: random.Random):
    pts = [(rng.randint(-6, 6), rng.randint(-6, 6)) for _ in range(3)]
    (x1, y1), (x2, y2), (x3, y3) = pts
    a = F(abs(x1 * (y2 - y3) + x2 * (y3 - y1) + x3 * (y1 - y2)), 2)
    if a == 0:
        return None
    return mcq(rng, f"Using determinants, find the area of the triangle with vertices ({x1}, {y1}), ({x2}, {y2}), ({x3}, {y3}).", a,
               [a * 2, a + 1, a / 2], unit="sq units", solution="Area = (1/2)|det|.", difficulty="medium")


# ---------------- MAT12-05 Continuity and Differentiability ----------------
@chapter("MAT12-05")
def chain_rule(rng: random.Random):
    a, b, n = rng.randint(1, 5), rng.randint(-5, 5), rng.randint(2, 5)
    x0 = rng.randint(-2, 2)
    v = n * (a * x0 + b) ** (n - 1) * a
    return numerical(f"If y = ({a}x {sgn(b)} {abs(b)})^{n}, find dy/dx at x = {x0}.", v,
                     solution=f"dy/dx = {n}({a}x {sgn(b)} {abs(b)})^{n - 1}·{a}.", difficulty="medium")


@chapter("MAT12-05")
def continuity_k(rng: random.Random):
    a = rng.randint(1, 6)
    return numerical(f"f(x) = (x² − {a * a})/(x − {a}) for x ≠ {a} and f({a}) = k. For what k is f continuous at x = {a}?", 2 * a,
                     solution=f"lim = {a} + {a} = {2 * a}.", difficulty="medium")


@chapter("MAT12-05")
def derivative_std(rng: random.Random):
    f, d = rng.choice([("sin⁻¹x", "1/√(1 − x²)"), ("tan⁻¹x", "1/(1 + x²)"), ("log x", "1/x"), ("eˣ sin x", "eˣ(sin x + cos x)"),
                       ("x eˣ", "eˣ(x + 1)"), ("log(sin x)", "cot x"), ("e^(2x)", "2e^(2x)"), ("x log x", "1 + log x")])
    pool = ["1/√(1 − x²)", "1/(1 + x²)", "1/x", "eˣ(sin x + cos x)", "eˣ(x + 1)", "cot x", "2e^(2x)", "1 + log x", "−1/√(1 − x²)"]
    return mcq(rng, f"d/dx [{f}] =", d, [p for p in pool if p != d], solution="Standard derivatives / product and chain rules.", difficulty="medium")


@chapter("MAT12-05")
def implicit(rng: random.Random):
    r = rng.choice([5, 10, 13, 25])
    x, y = {5: (3, 4), 10: (6, 8), 13: (5, 12), 25: (7, 24)}[r]
    return mcq(rng, f"For x² + y² = {r * r}, find dy/dx at ({x}, {y}).", F(-x, y), [F(x, y), F(-y, x), F(y, x)], solution="2x + 2y y′ = 0 ⇒ y′ = −x/y.", difficulty="medium")


@chapter("MAT12-05")
def rolle_c(rng: random.Random):
    a, b = rng.randint(-5, 2), rng.randint(3, 9)
    c = F(a + b, 2)
    return mcq(rng, f"Find c from Rolle's theorem for f(x) = (x − {a})(x − {b}) on [{a}, {b}]." if a >= 0 else f"Find c from Rolle's theorem for f(x) = (x + {-a})(x − {b}) on [{a}, {b}].",
               c, [c + 1, F(b - a, 2), a + b], solution="f′(c) = 2c − (a + b) = 0.", difficulty="medium")


@chapter("MAT12-05")
def second_derivative(rng: random.Random):
    a, n = rng.randint(1, 6), rng.randint(3, 6)
    x0 = rng.randint(-2, 2)
    return numerical(f"If y = {a}x^{n}, find d²y/dx² at x = {x0}.", a * n * (n - 1) * x0 ** (n - 2),
                     solution=f"y″ = {a * n * (n - 1)}x^{n - 2}.", difficulty="easy")


# ---------------- MAT12-06 Application of Derivatives ----------------
@chapter("MAT12-06")
def slope_tangent(rng: random.Random):
    a, b, c = rng.randint(1, 5), rng.randint(-6, 6), rng.randint(-9, 9)
    x0 = rng.randint(-3, 3)
    return numerical(f"Find the slope of the tangent to y = {a}x² {sgn(b)} {abs(b)}x {sgn(c)} {abs(c)} at x = {x0}.", 2 * a * x0 + b,
                     solution="Slope = dy/dx at the point.", difficulty="easy")


@chapter("MAT12-06")
def max_quadratic(rng: random.Random):
    a, h, k = rng.randint(1, 5), rng.randint(-5, 5), rng.randint(-10, 20)
    b, c = 2 * a * h, k - a * h * h
    return numerical(f"Find the maximum value of f(x) = −{a}x² {sgn(b)} {abs(b)}x {sgn(c)} {abs(c)}.", k,
                     solution=f"Vertex at x = {h}; f({h}) = {k}.", difficulty="medium")


@chapter("MAT12-06")
def increasing_interval(rng: random.Random):
    h = rng.randint(-5, 5)
    return mcq(rng, f"f(x) = x² {sgn(-2 * h)} {abs(2 * h)}x + 7 is strictly increasing on", f"({h}, ∞)", [f"(−∞, {h})", f"({-h}, ∞)", "ℝ"],
               solution=f"f′(x) = 2(x − {h}) > 0 for x > {h}.", difficulty="easy")


@chapter("MAT12-06")
def rate_circle(rng: random.Random):
    r, dr = rng.randint(2, 12), rng.randint(1, 5)
    return mcq(rng, f"The radius of a circle increases at {dr} cm/s. How fast is the area increasing when r = {r} cm?",
               f"{2 * r * dr}π cm²/s", [f"{r * dr}π cm²/s", f"{r * r * dr}π cm²/s", f"{2 * r}π cm²/s"], solution="dA/dt = 2πr dr/dt.", difficulty="medium")


@chapter("MAT12-06")
def critical_points(rng: random.Random):
    a, b = sorted(rng.sample(range(-5, 6), 2))
    # f'(x) = 3(x − a)(x − b)
    return mcq(rng, f"The critical points of f(x) = x³ {sgn(-F(3, 2) * (a + b))} {fmt(abs(F(3, 2) * (a + b)))}x² {sgn(3 * a * b)} {abs(3 * a * b)}x are",
               f"x = {a} and x = {b}", [f"x = {-a} and x = {-b}", f"x = {a + b}", f"x = 0 and x = {a * b}"], solution=f"f′(x) = 3(x − {a})(x − {b}).", difficulty="medium")


@chapter("MAT12-06")
def max_product(rng: random.Random):
    s = rng.choice(range(4, 60, 2))
    return numerical(f"Two positive numbers have sum {s}. Find the maximum value of their product.", (s // 2) ** 2,
                     solution=f"Product is maximum when both are {s // 2}.", difficulty="medium")


# ---------------- MAT12-07 Integrals ----------------
@chapter("MAT12-07")
def def_poly(rng: random.Random):
    a, b, c = rng.randint(1, 4), rng.randint(-4, 6), rng.randint(-5, 5)
    lo, hi = sorted(rng.sample(range(-2, 5), 2))
    v = F(a, 3) * (hi**3 - lo**3) + F(b, 2) * (hi**2 - lo**2) + c * (hi - lo)
    return mcq(rng, f"Evaluate ∫ from {lo} to {hi} of ({a}x² {sgn(b)} {abs(b)}x {sgn(c)} {abs(c)}) dx.", v,
               [v + 1, v * 2, F(a) * (hi**2 - lo**2) + b * (hi - lo), -v if v else 3], solution="Integrate term by term and apply the limits.", difficulty="medium")


@chapter("MAT12-07")
def indef_std(rng: random.Random):
    f, F_ = rng.choice([("cos x", "sin x + C"), ("sin x", "−cos x + C"), ("sec² x", "tan x + C"), ("1/x", "log|x| + C"),
                        ("eˣ", "eˣ + C"), ("1/(1 + x²)", "tan⁻¹x + C"), ("1/√(1 − x²)", "sin⁻¹x + C"), ("cosec² x", "−cot x + C")])
    pool = ["sin x + C", "−cos x + C", "tan x + C", "log|x| + C", "eˣ + C", "tan⁻¹x + C", "sin⁻¹x + C", "−cot x + C", "cos x + C"]
    return mcq(rng, f"∫ {f} dx =", F_, [p for p in pool if p != F_], solution="Standard integral.", difficulty="easy")


@chapter("MAT12-07")
def power_rule(rng: random.Random):
    a, n = rng.randint(1, 9), rng.randint(1, 6)
    def c(v: F) -> str:  # (4/5)x⁵, not the ambiguous 4/5x⁵
        return fmt(v) if v.denominator == 1 else f"({fmt(v)})"
    return mcq(rng, f"∫ {a}x^{n} dx =", f"{c(F(a, n + 1))}x^{n + 1} + C", [f"{a * n}x^{n - 1} + C", f"{a}x^{n + 1} + C", f"{c(F(a, n))}x^{n + 1} + C"],
               solution="∫xⁿ dx = xⁿ⁺¹/(n + 1) + C.", difficulty="easy")


@chapter("MAT12-07")
def def_linear(rng: random.Random):
    k = rng.randint(1, 9)
    a = rng.randint(1, 6)
    return numerical(f"Evaluate ∫ from 0 to {a} of {k} dx.", k * a, solution=f"{k}×{a}.", difficulty="easy")


@chapter("MAT12-07")
def odd_function(rng: random.Random):
    a = rng.randint(1, 5)
    f = rng.choice(["x³", "sin x", "x⁵ + x", "x cos x", "tan x"])
    return mcq(rng, f"∫ from −{a} to {a} of {f} dx =", 0, [2 * a, a, 1], solution="The integrand is odd, so the integral over a symmetric interval is 0.", difficulty="medium")


@chapter("MAT12-07")
def def_trig(rng: random.Random):
    fn, lo, hi, v = rng.choice([("sin x", "0", "π/2", 1), ("cos x", "0", "π/2", 1), ("sin x", "0", "π", 2), ("cos x", "0", "π", 0), ("sec² x", "0", "π/4", 1)])
    k = rng.randint(1, 6)
    return numerical(f"Evaluate ∫ from {lo} to {hi} of {'' if k == 1 else f'{k} '}{fn} dx.", k * v, solution="Use the antiderivative and the limits.", difficulty="medium")


# ---------------- MAT12-08 Application of Integrals ----------------
@chapter("MAT12-08")
def area_under_parabola(rng: random.Random):
    a = rng.randint(1, 6)
    v = F(a**3, 3)
    return mcq(rng, f"Find the area bounded by y = x², the x-axis and the lines x = 0 and x = {a}.", v, [a**3, F(a**2, 2), v * 2], unit="sq units",
               solution=f"∫₀^{a} x² dx = {fmt(v)}.", difficulty="medium")


@chapter("MAT12-08")
def area_line(rng: random.Random):
    m, a = rng.randint(1, 5), rng.randint(1, 8)
    return numerical(f"Find the area (in sq units) bounded by y = {m}x, the x-axis and x = {a}.", F(m * a * a, 2).__float__(),
                     solution=f"Triangle: (1/2)×{a}×{m * a}.", difficulty="easy", tolerance=0.01)


@chapter("MAT12-08")
def area_circle(rng: random.Random):
    r = rng.randint(1, 9)
    return mcq(rng, f"The area enclosed by x² + y² = {r * r} is", f"{r * r}π sq units", [f"{r}π sq units", f"{2 * r}π sq units", f"{r * r} sq units"],
               solution="Area = πr².", difficulty="easy")


@chapter("MAT12-08")
def area_between(rng: random.Random):
    a = rng.randint(1, 6)
    v = F(a**3, 6)  # between y = ax and y = x² from 0 to a
    return mcq(rng, f"Find the area enclosed between y = x² and y = {a}x.", v, [F(a**3, 3), F(a**2, 2), v * 2], unit="sq units",
               solution=f"∫₀^{a} ({a}x − x²) dx = {fmt(v)}.", difficulty="hard")


@chapter("MAT12-08")
def area_ellipse(rng: random.Random):
    a, b = rng.randint(2, 9), rng.randint(2, 9)
    if a == b:
        return None
    return mcq(rng, f"The area enclosed by the ellipse x²/{a * a} + y²/{b * b} = 1 is", f"{a * b}π sq units",
               [f"{(a * a) * (b * b)}π sq units", f"{a + b}π sq units", f"{2 * a * b}π sq units"], solution="Area = πab.", difficulty="medium")


# ---------------- MAT12-09 Differential Equations ----------------
@chapter("MAT12-09")
def order_degree(rng: random.Random):
    o, d = rng.randint(1, 3), rng.randint(1, 4)
    names = {1: "dy/dx", 2: "d²y/dx²", 3: "d³y/dx³"}
    lower = names[o - 1] if o > 1 else "y"
    eq = f"({names[o]})^{d} + {rng.randint(2, 7)}({lower}) + y = 0" if o > 1 else f"(dy/dx)^{d} + {rng.randint(2, 7)}y = 0"
    return mcq(rng, f"The order and degree of {eq} are", f"order {o}, degree {d}", [f"order {d}, degree {o}", f"order {o}, degree {d + 1}", f"order {o + 1}, degree {d}"] if o != d else [f"order {o}, degree {d + 1}", f"order {o + 1}, degree {d}", f"order {o + 1}, degree {d + 1}"],
               solution="Order = highest derivative; degree = its power.", difficulty="easy")


@chapter("MAT12-09")
def integrating_factor(rng: random.Random):
    p = rng.choice(["2", "3", "1/x", "2/x", "tan x", "−1"])
    ifac = {"2": "e^(2x)", "3": "e^(3x)", "1/x": "x", "2/x": "x²", "tan x": "sec x", "−1": "e^(−x)"}[p]
    pool = ["e^(2x)", "e^(3x)", "x", "x²", "sec x", "e^(−x)", "cos x", "e^x"]
    return mcq(rng, f"The integrating factor of dy/dx + ({p})y = x is", ifac, [q for q in pool if q != ifac], solution="IF = e^(∫P dx).", difficulty="medium")


@chapter("MAT12-09")
def separable_value(rng: random.Random):
    k, y0 = rng.randint(1, 4), rng.randint(1, 5)
    return mcq(rng, f"The solution of dy/dx = {k}y with y(0) = {y0} is", f"y = {y0}e^({k}x)", [f"y = {k}e^({y0}x)", f"y = {y0} + {k}x", f"y = e^({k}x) + {y0}"],
               solution="dy/y = k dx ⇒ y = Ce^(kx).", difficulty="medium")


@chapter("MAT12-09")
def arbitrary_constants(rng: random.Random):
    n = rng.randint(1, 4)
    return numerical(f"How many arbitrary constants does the general solution of a differential equation of order {n} contain?", n,
                     solution="Equal to the order.", difficulty="easy")


@chapter("MAT12-09")
def solve_simple(rng: random.Random):
    a, n, c = rng.randint(1, 6), rng.randint(1, 4), rng.randint(-5, 5)
    # dy/dx = a(n+1)x^n, y(0)=c → y(1) = a + c
    return numerical(f"Solve dy/dx = {a * (n + 1)}x^{n} with y(0) = {c}, and find y(1).", a + c,
                     solution=f"y = {a}x^{n + 1} + {c}.", difficulty="medium")


# ---------------- MAT12-10 Vector Algebra ----------------
def vec(a, b, c) -> str:
    return f"{a}î {sgn(b)} {abs(b)}ĵ {sgn(c)} {abs(c)}k̂"


@chapter("MAT12-10")
def dot(rng: random.Random):
    u = [rng.randint(-5, 5) for _ in range(3)]
    v = [rng.randint(-5, 5) for _ in range(3)]
    d = sum(x * y for x, y in zip(u, v))
    return numerical(f"Find a · b for a = {vec(*u)} and b = {vec(*v)}.", d, solution="Sum of products of components.", difficulty="easy")


@chapter("MAT12-10")
def magnitude(rng: random.Random):
    a, b, c, d = rng.choice([(1, 2, 2, 3), (2, 3, 6, 7), (1, 4, 8, 9), (2, 6, 9, 11), (3, 4, 12, 13)])
    s = [rng.choice([-1, 1]) for _ in range(3)]
    return mcq(rng, f"|{vec(s[0] * a, s[1] * b, s[2] * c)}| =", d, [a + b + c, d * d, d + 1], solution=f"√({a}² + {b}² + {c}²) = {d}.", difficulty="easy")


@chapter("MAT12-10")
def perpendicular_k(rng: random.Random):
    a, b, c, p, q = (rng.randint(1, 5) for _ in range(5))
    # a·(p, q, k) = 0 → ap + bq + ck = 0
    num = -(a * p + b * q)
    if num % c:
        return None
    return numerical(f"Find k so that {vec(a, b, c)} and {p}î + {q}ĵ + k k̂ are perpendicular.", num // c,
                     solution=f"{a * p} + {b * q} + {c}k = 0.", difficulty="medium")


@chapter("MAT12-10")
def cross_mag(rng: random.Random):
    u = [rng.randint(-3, 3) for _ in range(3)]
    v = [rng.randint(-3, 3) for _ in range(3)]
    cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    return mcq(rng, f"a × b for a = {vec(*u)} and b = {vec(*v)} is", vec(*cr), [vec(*[-x for x in cr]), vec(cr[1], cr[0], cr[2]), vec(cr[0], cr[1], -cr[2])] if any(cr) else [vec(1, 0, 0), vec(0, 1, 0), vec(0, 0, 1)],
               solution="Expand the 3 × 3 determinant.", difficulty="medium")


@chapter("MAT12-10")
def projection(rng: random.Random):
    v, m = rng.choice([((3, 4, 0), 5), ((0, 6, 8), 10), ((1, 2, 2), 3), ((2, 3, 6), 7)])
    u = [rng.randint(-5, 5) for _ in range(3)]
    p = F(sum(x * y for x, y in zip(u, v)), m)
    return mcq(rng, f"Find the projection of a = {vec(*u)} on b = {vec(*v)}.", p, [p * m, -p if p else 1, F(sum(x * y for x, y in zip(u, v)), m * m)],
               solution="(a · b)/|b|.", difficulty="medium")


@chapter("MAT12-10")
def parallelogram_area(rng: random.Random):
    a, b = rng.randint(1, 9), rng.randint(1, 9)
    return numerical(f"Find the area of the parallelogram with adjacent sides {a}î and {b}ĵ.", a * b, solution="|a × b| = ab.", difficulty="easy")


# ---------------- MAT12-11 Three Dimensional Geometry ----------------
@chapter("MAT12-11")
def dir_cos(rng: random.Random):
    a, b, c, d = rng.choice([(1, 2, 2, 3), (2, 3, 6, 7), (1, 4, 8, 9), (2, 6, 9, 11)])
    return mcq(rng, f"The direction cosines of the line with direction ratios {a}, {b}, {c} are",
               f"{a}/{d}, {b}/{d}, {c}/{d}", [f"{a}, {b}, {c}", f"{d}/{a}, {d}/{b}, {d}/{c}", f"{a}/{d * d}, {b}/{d * d}, {c}/{d * d}"],
               solution=f"Divide by √(a² + b² + c²) = {d}.", difficulty="easy")


@chapter("MAT12-11")
def angle_lines(rng: random.Random):
    u = [rng.randint(-4, 4) for _ in range(3)]
    v = [rng.randint(-4, 4) for _ in range(3)]
    if sum(x * y for x, y in zip(u, v)) != 0 or not any(u) or not any(v):
        return None
    return mcq(rng, f"The angle between lines with direction ratios {u[0]}, {u[1]}, {u[2]} and {v[0]}, {v[1]}, {v[2]} is", "90°", ["0°", "45°", "60°"],
               solution="a₁a₂ + b₁b₂ + c₁c₂ = 0, so they are perpendicular.", difficulty="medium")


@chapter("MAT12-11")
def plane_distance(rng: random.Random):
    a, b, c, d = rng.choice([(1, 2, 2, 3), (2, 3, 6, 7), (2, 1, 2, 3), (6, 2, 3, 7)])
    x, y, z = (rng.randint(-4, 4) for _ in range(3))
    k = rng.randint(-15, 15)
    dist = F(abs(a * x + b * y + c * z + k), d)
    return mcq(rng, f"Find the distance of ({x}, {y}, {z}) from the plane {a}x + {b}y + {c}z {sgn(k)} {abs(k)} = 0.", dist,
               [dist + 1, F(abs(a * x + b * y + c * z), d), dist * 2], solution="|ax₀ + by₀ + cz₀ + d|/√(a² + b² + c²).", difficulty="medium")


@chapter("MAT12-11")
def plane_intercept(rng: random.Random):
    a, b, c = rng.choice([1, 2, 3, 4, 6]), rng.choice([1, 2, 3, 4, 6]), rng.choice([1, 2, 3, 4, 6])
    k = a * b * c
    return numerical(f"The plane {k // a}x + {k // b}y + {k // c}z = {k} cuts the x-axis at x = ?", a, solution=f"Put y = z = 0: x = {a}.", difficulty="easy")


@chapter("MAT12-11")
def point_on_line(rng: random.Random):
    x0, y0, z0 = (rng.randint(-5, 5) for _ in range(3))
    a, b, c = (rng.randint(1, 4) for _ in range(3))
    t = rng.randint(-3, 3)
    p = (x0 + a * t, y0 + b * t, z0 + c * t)
    return mcq(rng, f"Which point lies on the line (x − {x0})/{a} = (y − {y0})/{b} = (z − {z0})/{c}?", f"({p[0]}, {p[1]}, {p[2]})",
               [f"({p[0] + 1}, {p[1]}, {p[2]})", f"({p[0]}, {p[1] + 1}, {p[2] - 1})", f"({a}, {b}, {c + 1})"], solution=f"Take λ = {t}.", difficulty="medium")


# ---------------- MAT12-12 Linear Programming ----------------
def convex_corners(rng: random.Random) -> list[tuple[int, int]] | None:
    """Corners (0,0), (p,0), (x,y), (0,q) of a convex feasible region cut by two constraints."""
    p, q = rng.randint(3, 10), rng.randint(3, 10)
    x, y = rng.randint(1, p - 1), rng.randint(1, q - 1)
    if x * q + y * p <= p * q:  # (x, y) must lie beyond the line joining (p, 0) and (0, q)
        return None
    return [(0, 0), (p, 0), (x, y), (0, q)]


@chapter("MAT12-12")
def corner_max(rng: random.Random):
    a, b = rng.randint(1, 9), rng.randint(1, 9)
    corners = convex_corners(rng)
    if corners is None:
        return None
    vals = [a * x + b * y for x, y in corners]
    best = max(vals)
    return numerical(f"The corner points of a feasible region are {', '.join(f'({x}, {y})' for x, y in corners)}. Find the maximum of Z = {a}x + {b}y.",
                     best, solution="Evaluate Z at each corner and take the largest.", difficulty="medium")


@chapter("MAT12-12")
def corner_min(rng: random.Random):
    a, b = rng.randint(1, 9), rng.randint(1, 9)
    base = convex_corners(rng)
    if base is None:
        return None
    dx, dy = rng.randint(1, 4), rng.randint(1, 4)
    corners = [(x + dx, y + dy) for x, y in base]  # a convex region away from the origin
    vals = [a * x + b * y for x, y in corners]
    return numerical(f"The corner points of a bounded feasible region are {', '.join(f'({x}, {y})' for x, y in corners)}. Find the minimum of Z = {a}x + {b}y.",
                     min(vals), solution="Evaluate Z at each corner and take the smallest.", difficulty="medium")


@chapter("MAT12-12")
def lp_terms(rng: random.Random):
    q, a = rng.choice([("The function to be maximised or minimised in an LPP is called the", "objective function"),
                       ("The common region satisfying all the constraints of an LPP is the", "feasible region"),
                       ("In an LPP, the optimal value (if it exists) occurs at a", "corner point of the feasible region"),
                       ("The conditions x ≥ 0, y ≥ 0 in an LPP are called", "non-negative constraints")])
    pool = ["objective function", "feasible region", "corner point of the feasible region", "non-negative constraints", "decision variable", "infeasible region", "slack"]
    return mcq(rng, q, a, [p for p in pool if p != a], solution="Definition from linear programming.", difficulty="easy")


@chapter("MAT12-12")
def check_feasible(rng: random.Random):
    a, b, c = rng.randint(1, 5), rng.randint(1, 5), rng.randint(10, 30)
    pts = [(rng.randint(0, 8), rng.randint(0, 8)) for _ in range(6)]
    good = [p for p in pts if a * p[0] + b * p[1] <= c]
    bad = [p for p in pts if a * p[0] + b * p[1] > c]
    if not good or len(bad) < 3:
        return None
    return mcq(rng, f"Which point lies in the region {a}x + {b}y ≤ {c}, x ≥ 0, y ≥ 0?", f"({good[0][0]}, {good[0][1]})", [f"({p[0]}, {p[1]})" for p in bad],
               solution="Substitute each point into the inequality.", difficulty="easy")


# ---------------- MAT12-13 Probability ----------------
@chapter("MAT12-13")
def conditional(rng: random.Random):
    b = F(rng.randint(3, 9), 10)
    ab = F(rng.randint(1, int(b * 10) - 1), 10)
    return mcq(rng, f"If P(B) = {fmt(b)} and P(A ∩ B) = {fmt(ab)}, then P(A | B) =", ab / b, [ab * b, b / ab, ab], solution="P(A|B) = P(A ∩ B)/P(B).", difficulty="easy")


@chapter("MAT12-13")
def independent(rng: random.Random):
    a, b = F(rng.randint(1, 9), 10), F(rng.randint(1, 9), 10)
    return mcq(rng, f"A and B are independent with P(A) = {fmt(a)} and P(B) = {fmt(b)}. P(A ∩ B) =", a * b, [a + b if a + b <= 1 else F(1, 7), a + b - a * b, min(a, b)],
               solution="P(A ∩ B) = P(A)P(B).", difficulty="easy")


@chapter("MAT12-13")
def binomial(rng: random.Random):
    n, k = rng.randint(3, 6), None
    k = rng.randint(0, n)
    p = F(1, 2)
    v = math.comb(n, k) * p**n
    return mcq(rng, f"A fair coin is tossed {n} times. The probability of exactly {k} heads is", v, [F(k, n) if F(k, n) != v else F(1, 3), p**n if p**n != v else F(1, 2), 1 - v],
               solution=f"C({n},{k})(1/2)^{n}.", difficulty="medium")


@chapter("MAT12-13")
def expectation(rng: random.Random):
    xs = sorted(rng.sample(range(0, 10), 3))
    ps = [F(1, 4), F(1, 4), F(1, 2)]
    e = sum(F(x) * p for x, p in zip(xs, ps))
    return mcq(rng, f"X takes values {xs[0]}, {xs[1]}, {xs[2]} with probabilities 1/4, 1/4, 1/2. E(X) =", e, [F(sum(xs), 3), e + 1, F(xs[2], 2)],
               solution="E(X) = Σ x·p.", difficulty="medium")


@chapter("MAT12-13")
def bayes(rng: random.Random):
    p1 = F(rng.randint(3, 7), 10)
    d1, d2 = F(rng.randint(1, 5), 100), F(rng.randint(1, 5), 100)
    p2 = 1 - p1
    post = p1 * d1 / (p1 * d1 + p2 * d2)
    return mcq(rng, f"Machine A makes {fmt(p1 * 100)}% and machine B makes {fmt(p2 * 100)}% of items; their defect rates are {fmt(d1 * 100)}% and {fmt(d2 * 100)}%. An item is defective. P(it came from A) =",
               post, [p1, d1, 1 - post if 1 - post != post else F(1, 3)], solution="Bayes' theorem.", difficulty="hard")
