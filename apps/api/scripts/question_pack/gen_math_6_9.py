"""Classes 6-9 Mathematics templates (NCERT Ganita Prakash / Ganita Manjari chapters)."""

from __future__ import annotations

import math
import random
from fractions import Fraction as F

from gen_core import chapter, fmt, gcd, lcm, mcq, numerical, text_mcq


def sgn(v) -> str:
    return "+" if v >= 0 else "−"


def is_prime(n: int) -> bool:
    return n > 1 and all(n % p for p in range(2, int(n**0.5) + 1))


def indian(n: int) -> str:
    s = str(n)
    if len(s) <= 3:
        return s
    head, tail = s[:-3], s[-3:]
    parts = []
    while len(head) > 2:
        parts.insert(0, head[-2:])
        head = head[:-2]
    if head:
        parts.insert(0, head)
    return ",".join(parts + [tail])


def intl(n: int) -> str:
    return f"{n:,}"


# ======================= CLASS 6 =======================
@chapter("MAT06-01")
def next_in_pattern(rng: random.Random):
    kind = rng.choice(["odd", "square", "triangular", "power2", "arith", "cube"])
    start = rng.randint(1, 6)
    if kind == "odd":
        seq = [2 * i - 1 for i in range(start, start + 5)]
    elif kind == "square":
        seq = [i * i for i in range(start, start + 5)]
    elif kind == "triangular":
        seq = [i * (i + 1) // 2 for i in range(start, start + 5)]
    elif kind == "power2":
        seq = [2**i for i in range(start - 1, start + 4)]
    elif kind == "cube":
        seq = [i**3 for i in range(start, start + 5)]
    else:
        d = rng.randint(2, 12)
        a = rng.randint(1, 30)
        seq = [a + d * i for i in range(5)]
    nxt = seq[-1] + (seq[-1] - seq[-2]) if kind == "arith" else {
        "odd": seq[-1] + 2, "square": (start + 5) ** 2, "triangular": (start + 5) * (start + 6) // 2,
        "power2": seq[-1] * 2, "cube": (start + 5) ** 3}[kind]
    shown = ", ".join(map(str, seq[:4]))
    return mcq(rng, f"What comes next in the pattern {shown}, {seq[4]}, ...?", nxt, [nxt + 1, nxt - 1, seq[-1] + (seq[-1] - seq[-2]) + 2, nxt * 2],
               solution=f"Look at how the terms grow; the next term is {nxt}.", difficulty="easy")


@chapter("MAT06-01")
def sum_odd(rng: random.Random):
    n = rng.randint(3, 40)
    return numerical(f"What is the sum of the first {n} odd numbers (1 + 3 + 5 + ...)?", n * n,
                     solution=f"The sum of the first n odd numbers is n², so {n}² = {n * n}.", difficulty="easy")


@chapter("MAT06-01")
def sum_counting(rng: random.Random):
    n = rng.randint(5, 60)
    return numerical(f"Find 1 + 2 + 3 + ... + {n}.", n * (n + 1) // 2, solution=f"n(n + 1)/2 = {n * (n + 1) // 2} (a triangular number).", difficulty="easy")


@chapter("MAT06-01")
def up_down(rng: random.Random):
    n = rng.randint(3, 20)
    return numerical(f"Find 1 + 2 + ... + {n} + ... + 2 + 1 (count up to {n} and back down).", n * n,
                     solution=f"Counting up to n and back down gives n² = {n * n}.", difficulty="medium")


@chapter("MAT06-01")
def shape_count(rng: random.Random):
    k = rng.randint(3, 30)
    return mcq(rng, f"Dots are arranged in squares: 1, 4, 9, 16, ... How many dots are in the {k}th square?", k * k, [k * 4, k * k + k, (k + 1) ** 2, 2 * k],
               solution=f"The kth square number is k² = {k * k}.", difficulty="easy")


@chapter("MAT06-02")
def angle_type(rng: random.Random):
    a = rng.choice(list(range(5, 360, 5)))
    t = "acute" if a < 90 else "right" if a == 90 else "obtuse" if a < 180 else "straight" if a == 180 else "reflex"
    return text_mcq(rng, f"An angle of {a}° is", f"{t} angle" if t != "right" else "right angle",
                    [f"{x} angle" for x in ["acute", "right", "obtuse", "straight", "reflex"] if x != t],
                    solution="Acute < 90°, right = 90°, obtuse between 90° and 180°, straight = 180°, reflex > 180°.")


@chapter("MAT06-02")
def turn_degrees(rng: random.Random):
    fr = rng.choice([F(1, 4), F(1, 2), F(3, 4), F(1), F(1, 3), F(2, 3), F(1, 6), F(1, 8), F(3, 2)])
    return mcq(rng, f"How many degrees are there in {fmt(fr)} of a full turn?", fr * 360, [fr * 180, fr * 90, fr * 360 + 10, 360 - fr * 180], unit="°",
               solution="A full turn is 360°.", difficulty="easy")


@chapter("MAT06-02")
def clock_angle(rng: random.Random):
    h = rng.randint(1, 11)
    ang = min(30 * h, 360 - 30 * h)
    return mcq(rng, f"What is the smaller angle between the hour and minute hands of a clock at {h}:00?", ang, [30 * h if 30 * h != ang else 360 - ang, ang + 30, ang - 30 if ang > 30 else 45], unit="°",
               solution="Each hour mark is 30° apart.", difficulty="medium")


@chapter("MAT06-02")
def straight_line_rest(rng: random.Random):
    a = rng.randint(10, 170)
    return numerical(f"Two angles together make a straight angle. One is {a}°. Find the other (in degrees).", 180 - a,
                     solution=f"180° − {a}° = {180 - a}°.", difficulty="easy")


@chapter("MAT06-02")
def right_angle_rest(rng: random.Random):
    a = rng.randint(5, 85)
    return numerical(f"A right angle is split into two parts. One part is {a}°. Find the other part (in degrees).", 90 - a,
                     solution=f"90° − {a}° = {90 - a}°.", difficulty="easy")


@chapter("MAT06-03")
def digit_sum(rng: random.Random):
    n = rng.randint(100, 99999)
    return numerical(f"What is the sum of the digits of {n}?", sum(int(d) for d in str(n)), solution="Add the digits.", difficulty="easy")


@chapter("MAT06-03")
def palindrome_check(rng: random.Random):
    half = str(rng.randint(10, 999))
    pal = int(half + half[::-1][1:]) if rng.random() < 0.5 else int(half + half[::-1])
    others = [pal + rng.randint(1, 9) * 10, pal + 1, int(str(pal)[::-1][::-1]) + 100]
    others = [o for o in others if str(o) != str(o)[::-1]]
    if len(others) < 3:
        return None
    return mcq(rng, "Which of these numbers is a palindrome (reads the same forwards and backwards)?", pal, others,
               solution=f"{pal} reversed is {str(pal)[::-1]}.", difficulty="easy")


@chapter("MAT06-03")
def reverse_add(rng: random.Random):
    n = rng.randint(12, 98)
    if n % 10 == 0:
        return None
    r = int(str(n)[::-1])
    return numerical(f"Reverse the digits of {n} and add the result to {n}. What do you get?", n + r, solution=f"{n} + {r} = {n + r}.", difficulty="easy")


@chapter("MAT06-03")
def place_value(rng: random.Random):
    n = rng.randint(10000, 999999)
    s = str(n)
    i = rng.randint(0, len(s) - 2)
    d = int(s[i])
    if d == 0:
        return None
    pv = d * 10 ** (len(s) - 1 - i)
    ordinal = ["1st", "2nd", "3rd", "4th", "5th", "6th"][i]
    return mcq(rng, f"In {n}, what is the place value of the {ordinal} digit from the left ({d})?", pv,
               [d, pv * 10, pv // 10 if pv >= 10 else pv + 1, d * 100 if d * 100 != pv else d * 1000],
               solution=f"It is in the {10 ** (len(s) - 1 - i)}s place.", difficulty="easy")


@chapter("MAT06-03")
def smallest_largest(rng: random.Random):
    digits = rng.sample(range(1, 10), rng.choice([3, 4, 5]))
    big = int("".join(map(str, sorted(digits, reverse=True))))
    small = int("".join(map(str, sorted(digits))))
    return numerical(f"Using each of the digits {', '.join(map(str, digits))} exactly once, find the difference between the largest and smallest numbers you can make.",
                     big - small, solution=f"{big} − {small} = {big - small}.", difficulty="medium")


@chapter("MAT06-04")
def table_total(rng: random.Random):
    items = rng.sample(["mangoes", "apples", "bananas", "guavas", "oranges", "grapes"], 4)
    counts = [rng.randint(3, 40) for _ in items]
    table = "; ".join(f"{i}: {c}" for i, c in zip(items, counts))
    q = rng.choice(["total", "most", "diff"])
    if q == "total":
        return numerical(f"A fruit seller's sales were — {table}. How many fruits were sold in all?", sum(counts), solution="Add all the counts.", difficulty="easy")
    if q == "most":
        if counts.count(max(counts)) > 1:
            return None
        return text_mcq(rng, f"A fruit seller's sales were — {table}. Which fruit sold the most?", items[counts.index(max(counts))], items + ["papayas"],
                        solution="Pick the largest count.")
    a, b = rng.sample(range(4), 2)
    return numerical(f"A fruit seller's sales were — {table}. How many more {items[a]} than {items[b]} were sold? (Answer can be negative.)",
                     counts[a] - counts[b], solution=f"{counts[a]} − {counts[b]}.", difficulty="easy")


@chapter("MAT06-04")
def pictograph(rng: random.Random):
    k = rng.choice([2, 5, 10, 20, 50, 100])
    n = rng.randint(2, 12)
    return numerical(f"In a pictograph, one symbol stands for {k} students. A row shows {n} symbols. How many students does it represent?",
                     k * n, solution=f"{n} × {k} = {k * n}.", difficulty="easy")


@chapter("MAT06-04")
def tally(rng: random.Random):
    n = rng.randint(6, 39)
    return mcq(rng, f"In tally marks, each '||||' with a line across stands for 5. How many full groups of five are needed to show {n}?", n // 5,
               [n // 5 + 1, n, n % 5 if n % 5 != n // 5 else n // 5 + 2], solution=f"{n} = 5 × {n // 5} + {n % 5}.", difficulty="easy")


@chapter("MAT06-04")
def bar_scale(rng: random.Random):
    scale = rng.choice([5, 10, 20, 25, 50, 100])
    h = rng.randint(2, 15)
    return numerical(f"On a bar graph, 1 unit of height stands for {scale} books. A bar is {h} units tall. How many books does it show?", scale * h,
                     solution=f"{h} × {scale}.", difficulty="easy")


@chapter("MAT06-05")
def is_prime_pick(rng: random.Random):
    primes = [p for p in range(11, 100) if is_prime(p)]
    comps = [c for c in range(10, 100) if not is_prime(c) and c % 2 and c % 5]
    p = rng.choice(primes)
    return mcq(rng, "Which of these numbers is prime?", p, rng.sample(comps, 4), solution=f"{p} has no factors other than 1 and itself.", difficulty="easy")


@chapter("MAT06-05")
def count_factors(rng: random.Random):
    n = rng.randint(12, 120)
    c = sum(1 for d in range(1, n + 1) if n % d == 0)
    return numerical(f"How many factors does {n} have?", c, solution=f"List the factors of {n} in pairs.", difficulty="medium")


@chapter("MAT06-05")
def primes_upto(rng: random.Random):
    n = rng.choice([10, 20, 30, 40, 50, 60, 70, 80, 90, 100])
    return numerical(f"How many prime numbers are there between 1 and {n}?", sum(1 for i in range(2, n + 1) if is_prime(i)),
                     solution="Use the sieve of Eratosthenes.", difficulty="medium")


@chapter("MAT06-05")
def coprime(rng: random.Random):
    a, b = rng.randint(4, 40), rng.randint(4, 40)
    ans = "Yes" if gcd(a, b) == 1 else "No"
    return text_mcq(rng, f"Are {a} and {b} co-prime?", ans, ["Yes" if ans == "No" else "No", "Only if both are prime", "Only if both are even"],
                    solution=f"Their HCF is {gcd(a, b)}.")


@chapter("MAT06-05")
def divisible_by(rng: random.Random):
    d = rng.choice([3, 4, 6, 8, 9, 11])
    good = d * rng.randint(100, 999)
    bad = [good + k for k in (1, 2, 4) if (good + k) % d]
    return mcq(rng, f"Which number is divisible by {d}?", good, bad + [good + 5 if (good + 5) % d else good + 7],
               solution=f"Use the divisibility rule for {d}.", difficulty="easy")


@chapter("MAT06-05")
def prime_factorise(rng: random.Random):
    ps = sorted(rng.choices([2, 3, 5, 7], k=rng.randint(3, 5)))
    n = math.prod(ps)
    return mcq(rng, f"The prime factorisation of {n} is", " × ".join(map(str, ps)),
               [" × ".join(map(str, ps[:-1] + [ps[-1] + 2])), " × ".join(map(str, [1] + ps)), " × ".join(map(str, ps[1:] + [ps[0] * 2])) if len(ps) > 1 else "1 × " + str(n)],
               solution="Divide repeatedly by primes.", difficulty="medium")


@chapter("MAT06-06")
def rect_perimeter(rng: random.Random):
    l, b = rng.randint(2, 40), rng.randint(2, 40)
    return mcq(rng, f"Find the perimeter of a rectangle {l} cm long and {b} cm wide.", 2 * (l + b), [l * b, l + b, 2 * l + b, 4 * l], unit="cm",
               solution="Perimeter = 2(l + b).", difficulty="easy")


@chapter("MAT06-06")
def rect_area(rng: random.Random):
    l, b = rng.randint(2, 30), rng.randint(2, 30)
    return numerical(f"Find the area (in cm²) of a rectangle {l} cm by {b} cm.", l * b, solution="Area = l × b.", difficulty="easy")


@chapter("MAT06-06")
def square_side(rng: random.Random):
    s = rng.randint(2, 30)
    q = rng.choice(["area", "perimeter"])
    if q == "area":
        return numerical(f"The perimeter of a square is {4 * s} m. Find its area (in m²).", s * s, solution=f"Side = {s} m; area = {s * s} m².", difficulty="medium")
    return numerical(f"The area of a square is {s * s} cm². Find its perimeter (in cm).", 4 * s, solution=f"Side = {s} cm; perimeter = {4 * s} cm.", difficulty="medium")


@chapter("MAT06-06")
def fence_cost(rng: random.Random):
    l, b, r = rng.randint(5, 50), rng.randint(5, 50), rng.randint(5, 40)
    return numerical(f"A rectangular park is {l} m by {b} m. Fencing costs ₹{r} per metre. Find the cost of fencing it (in ₹).", 2 * (l + b) * r,
                     solution=f"Perimeter {2 * (l + b)} m × ₹{r}.", difficulty="medium")


@chapter("MAT06-06")
def triangle_half(rng: random.Random):
    b, h = rng.randint(2, 30), rng.randint(2, 30)
    return mcq(rng, f"A triangle has base {b} cm and height {h} cm. Its area is", F(b * h, 2), [b * h, b + h, F(b * h, 3)], unit="cm²",
               solution="A triangle is half of a rectangle with the same base and height.", difficulty="easy")


@chapter("MAT06-07")
def equivalent(rng: random.Random):
    a, b = rng.randint(1, 9), rng.randint(2, 12)
    if a >= b or gcd(a, b) != 1:
        return None
    k = rng.randint(2, 9)
    return numerical(f"Fill in the blank: {a}/{b} = ?/{b * k}", a * k, solution=f"Multiply numerator and denominator by {k}.", difficulty="easy")


@chapter("MAT06-07")
def add_like(rng: random.Random):
    d = rng.randint(3, 15)
    a, b = rng.randint(1, d - 1), rng.randint(1, d - 1)
    return mcq(rng, f"{a}/{d} + {b}/{d} =", F(a + b, d), [F(a + b, 2 * d), F(a * b, d), F(a + b, d) + F(1, d)], solution="Add the numerators.", difficulty="easy")


@chapter("MAT06-07")
def add_unlike(rng: random.Random):
    a, b, c, d = rng.randint(1, 5), rng.randint(2, 9), rng.randint(1, 5), rng.randint(2, 9)
    if b == d:
        return None
    return mcq(rng, f"{a}/{b} + {c}/{d} =", F(a, b) + F(c, d), [F(a + c, b + d), F(a * c, b * d), F(a, b) - F(c, d) if F(a, b) != F(c, d) else F(1, 2)],
               solution="Use a common denominator.", difficulty="medium")


@chapter("MAT06-07")
def fraction_of(rng: random.Random):
    d = rng.randint(2, 10)
    n = rng.randint(1, d - 1)
    q = d * rng.randint(2, 20)
    return numerical(f"What is {n}/{d} of {q}?", n * q // d, solution=f"{q} ÷ {d} × {n} = {n * q // d}.", difficulty="easy")


@chapter("MAT06-07")
def compare(rng: random.Random):
    a, b, c, d = rng.randint(1, 9), rng.randint(2, 12), rng.randint(1, 9), rng.randint(2, 12)
    x, y = F(a, b), F(c, d)
    if x == y or x >= 1 or y >= 1:
        return None
    big = f"{a}/{b}" if x > y else f"{c}/{d}"
    return text_mcq(rng, f"Which is greater: {a}/{b} or {c}/{d}?", big, [f"{a}/{b}" if big != f"{a}/{b}" else f"{c}/{d}", "They are equal", "Cannot be decided"],
                    solution="Compare by cross-multiplying.")


@chapter("MAT06-08")
def radius_diameter(rng: random.Random):
    r = rng.randint(1, 30)
    if rng.random() < 0.5:
        return numerical(f"A circle drawn with a compass has radius {r} cm. What is its diameter (in cm)?", 2 * r, solution="Diameter = 2 × radius.", difficulty="easy")
    return numerical(f"A circle has diameter {2 * r} cm. What compass opening (radius, in cm) draws it?", r, solution="Radius = diameter ÷ 2.", difficulty="easy")


@chapter("MAT06-08")
def rect_diagonals(rng: random.Random):
    a, b, c = rng.choice([(3, 4, 5), (6, 8, 10), (5, 12, 13), (9, 12, 15), (8, 15, 17)])
    return mcq(rng, f"A rectangle is {a} cm by {b} cm and one diagonal is {c} cm. How long is the other diagonal?", c, [a + b, c + 1, b], unit="cm",
               solution="The diagonals of a rectangle are equal.", difficulty="easy")


@chapter("MAT06-08")
def square_from_rect(rng: random.Random):
    s = rng.randint(2, 20)
    return mcq(rng, f"To construct a square of side {s} cm you draw four sides of {s} cm and make every corner", "90°", ["60°", "45°", "120°"],
               solution="All angles of a square are right angles.", difficulty="easy")


@chapter("MAT06-08")
def points_on_circle(rng: random.Random):
    r = rng.randint(2, 15)
    d = rng.choice([r, r - 1, r + 1, 2 * r])
    where = "on" if d == r else "inside" if d < r else "outside"
    return text_mcq(rng, f"A circle has centre O and radius {r} cm. A point P is {d} cm from O. P lies", f"{where} the circle",
                    [f"{w} the circle" for w in ["on", "inside", "outside"] if w != where] + ["at the centre"], solution="Compare OP with the radius.")


@chapter("MAT06-09")
def polygon_lines(rng: random.Random):
    n = rng.randint(3, 20)
    names = {3: "an equilateral triangle", 4: "a square", 5: "a regular pentagon", 6: "a regular hexagon", 8: "a regular octagon"}
    name = names.get(n, f"a regular polygon with {n} sides")
    return mcq(rng, f"How many lines of symmetry does {name} have?", n, [n - 1, n + 1, 2 * n, 1], solution="A regular n-gon has n lines of symmetry.", difficulty="easy")


@chapter("MAT06-09")
def rotation_order(rng: random.Random):
    n = rng.randint(3, 20)
    return numerical(f"What is the order of rotational symmetry of a regular polygon with {n} sides?", n,
                     solution=f"It looks the same after turns of 360°/{n}, {n} times in a full turn.", difficulty="medium")


@chapter("MAT06-09")
def rotation_angle(rng: random.Random):
    n = rng.choice([3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 20, 24, 36])
    return numerical(f"What is the smallest angle (in degrees) through which a regular {n}-sided polygon can be turned to look the same?", 360 // n if 360 % n == 0 else 360 / n,
                     solution=f"360° ÷ {n}.", difficulty="medium", tolerance=0.01)


@chapter("MAT06-09")
def letter_symmetry(rng: random.Random):
    vertical = set("AHIMOTUVWXY")
    letters = [c for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZ"]
    good = rng.choice(sorted(vertical))
    bad = [c for c in letters if c not in vertical and c not in "BCDEK"]
    return mcq(rng, "Which capital letter has a vertical line of symmetry?", good, rng.sample(bad, 4), solution=f"{good} looks the same in a vertical mirror.", difficulty="easy")


@chapter("MAT06-10")
def add_integers(rng: random.Random):
    a, b = rng.randint(-50, 50), rng.randint(-50, 50)
    return mcq(rng, f"({a}) + ({b}) =", a + b, [a - b, -(a + b) if a + b else 1, abs(a) + abs(b) if abs(a) + abs(b) != a + b else 3], solution="Add with signs.", difficulty="easy")


@chapter("MAT06-10")
def subtract_integers(rng: random.Random):
    a, b = rng.randint(-50, 50), rng.randint(-50, 50)
    return numerical(f"Find ({a}) − ({b}).", a - b, solution=f"Subtracting {b} is adding {-b}.", difficulty="easy")


@chapter("MAT06-10")
def temperature(rng: random.Random):
    t, d = rng.randint(-15, 20), rng.randint(3, 25)
    return numerical(f"The temperature was {t}°C in the morning and fell by {d}°C by night. What was the night temperature (°C)?", t - d,
                     solution=f"{t} − {d} = {t - d}.", difficulty="easy")


@chapter("MAT06-10")
def lift(rng: random.Random):
    start, up, down = rng.randint(-3, 5), rng.randint(1, 9), rng.randint(1, 12)
    return numerical(f"A lift is at floor {start} (negative floors are below ground). It goes up {up} floors and then down {down} floors. Which floor is it on?",
                     start + up - down, solution=f"{start} + {up} − {down}.", difficulty="easy")


@chapter("MAT06-10")
def order_integers(rng: random.Random):
    xs = rng.sample(range(-30, 30), 4)
    return mcq(rng, f"Which is the smallest: {', '.join(map(str, xs))}?", min(xs), [x for x in xs if x != min(xs)], solution="On the number line the leftmost is smallest.", difficulty="easy")


# ======================= CLASS 7 =======================
@chapter("MAT07-01")
def indian_commas(rng: random.Random):
    n = rng.randint(100000, 999999999)
    return text_mcq(rng, f"Write {n} with commas in the Indian system.", indian(n), [intl(n), indian(n * 10)[:len(indian(n))], indian(n).replace(",", "", 1)],
                    solution="Indian system: first comma after 3 digits from the right, then after every 2 digits.")


@chapter("MAT07-01")
def lakh_crore(rng: random.Random):
    x = rng.randint(1, 99)
    unit, v = rng.choice([("lakh", 100000), ("crore", 10000000)])
    return mcq(rng, f"{x} {unit} =", x * v, [x * v * 10, x * v // 10, x * 1000000], solution=f"1 {unit} = {v:,}.", difficulty="easy")


@chapter("MAT07-01")
def million(rng: random.Random):
    x = rng.randint(1, 99)
    return mcq(rng, f"{x} million is equal to how many lakh?", 10 * x, [x, 100 * x, x // 10 if x >= 10 else x + 1], solution="1 million = 10 lakh.", difficulty="easy")


@chapter("MAT07-01")
def round_to(rng: random.Random):
    n = rng.randint(10000, 9999999)
    place = rng.choice([100, 1000, 10000])
    r = int(round(n / place) * place) if (n % place) * 2 != place else (n // place + 1) * place
    return numerical(f"Round {n:,} to the nearest {place:,}.", r, solution="Look at the digit to the right of the rounding place.", difficulty="medium")


@chapter("MAT07-02")
def bodmas(rng: random.Random):
    a, b, c, d = rng.randint(2, 20), rng.randint(2, 12), rng.randint(2, 12), rng.randint(1, 30)
    forms = {"a + b × c − d": a + b * c - d, "(a + b) × c − d": (a + b) * c - d,
             "a × b − c × d": a * b - c * d, "a + b × (c − d)": a + b * (c - d)}
    form = rng.choice(list(forms))
    v = forms[form]
    expr = form.replace("a", str(a)).replace("b", str(b)).replace("c", str(c)).replace("d", str(d))
    return numerical(f"Evaluate {expr}.", v, solution="Brackets first, then × and ÷, then + and −.", difficulty="easy")


@chapter("MAT07-02")
def brackets_matter(rng: random.Random):
    a, b, c = rng.randint(2, 15), rng.randint(2, 15), rng.randint(2, 9)
    return mcq(rng, f"What is the value of {a} + {b} × {c}?", a + b * c, [(a + b) * c, a * b + c, a + b + c], solution="Multiplication before addition.", difficulty="easy")


@chapter("MAT07-02")
def word_expr(rng: random.Random):
    p, q, n, m = rng.randint(5, 50), rng.randint(5, 50), rng.randint(2, 9), rng.randint(2, 9)
    return numerical(f"Riya buys {n} notebooks at ₹{p} each and {m} pens at ₹{q} each. How much does she spend (₹)?", n * p + m * q,
                     solution=f"{n}×{p} + {m}×{q}.", difficulty="easy")


@chapter("MAT07-02")
def swap_terms(rng: random.Random):
    a, b, c = rng.randint(10, 99), rng.randint(10, 99), rng.randint(10, 99)
    return numerical(f"Evaluate {a} − {b} + {c} − {a}.", c - b, solution=f"Rearrange: ({a} − {a}) + {c} − {b} = {c - b}.", difficulty="medium")


@chapter("MAT07-03")
def dec_add(rng: random.Random):
    a, b = round(rng.uniform(0.1, 99), 2), round(rng.uniform(0.1, 99), 2)
    return numerical(f"Find {a} + {b}.", round(a + b, 2), solution="Line up the decimal points.", difficulty="easy", tolerance=0.001)


@chapter("MAT07-03")
def dec_compare(rng: random.Random):
    xs = sorted({round(rng.uniform(0, 10), rng.choice([1, 2, 3])) for _ in range(4)})
    if len(xs) < 4:
        return None
    return mcq(rng, f"Which is the largest: {', '.join(map(str, rng.sample(xs, 4)))}?", xs[-1], xs[:-1], solution="Compare place by place.", difficulty="easy")


@chapter("MAT07-03")
def unit_convert(rng: random.Random):
    v = rng.randint(1, 9999)
    a, b, f = rng.choice([("mm", "cm", 10), ("cm", "m", 100), ("g", "kg", 1000), ("m", "km", 1000), ("mL", "L", 1000)])
    return numerical(f"Convert {v} {a} to {b}.", v / f, solution=f"Divide by {f}.", difficulty="easy", tolerance=0.0001)


@chapter("MAT07-03")
def dec_place(rng: random.Random):
    n = round(rng.uniform(1, 99), 3)
    s = f"{n:.3f}"
    d = s.split(".")[1]
    k = rng.randint(0, 2)
    name = ["tenths", "hundredths", "thousandths"][k]
    return mcq(rng, f"In {s}, which digit is in the {name} place?", int(d[k]), [int(x) for x in "0123456789" if x != d[k]][:4],
               solution="The digits after the point are tenths, hundredths, thousandths.", difficulty="easy")


@chapter("MAT07-04")
def eval_expr(rng: random.Random):
    a, b, c = rng.randint(1, 9), rng.randint(-9, 9), rng.randint(-5, 5)
    return numerical(f"Find the value of {a}x {sgn(b)} {abs(b)} when x = {c}.", a * c + b, solution=f"{a}×({c}) + ({b}).", difficulty="easy")


@chapter("MAT07-04")
def simplify_like(rng: random.Random):
    a, b, c = rng.randint(1, 12), rng.randint(1, 12), rng.randint(1, 12)
    return mcq(rng, f"Simplify {a}p + {b}p − {c}p.", f"{a + b - c}p", [f"{a + b + c}p", f"{a - b - c}p", f"{a + b - c}p²"], solution="Combine like terms.", difficulty="easy")


@chapter("MAT07-04")
def form_expr(rng: random.Random):
    k = rng.randint(2, 9)
    m = rng.randint(1, 20)
    return text_mcq(rng, f"'{m} more than {k} times a number n' is written as", f"{k}n + {m}", [f"{m}n + {k}", f"{k}(n + {m})", f"{k} + {m}n"],
                    solution="'k times n' is kn; 'm more' adds m.")


@chapter("MAT07-04")
def matchstick(rng: random.Random):
    a, b, n = rng.randint(2, 5), rng.randint(0, 3), rng.randint(5, 40)
    return numerical(f"A pattern uses {a}n + {b} matchsticks for n shapes. How many matchsticks are needed for {n} shapes?", a * n + b,
                     solution=f"{a}×{n} + {b}.", difficulty="easy")


@chapter("MAT07-05")
def vertical_opp(rng: random.Random):
    a = rng.randint(10, 170)
    return mcq(rng, f"Two lines intersect and one angle is {a}°. The angle vertically opposite to it is", a, [180 - a, 90 - a if a < 90 else a - 90, 360 - a], unit="°",
               solution="Vertically opposite angles are equal.", difficulty="easy")


@chapter("MAT07-05")
def linear_pair(rng: random.Random):
    a = rng.randint(10, 170)
    return numerical(f"Two lines intersect and one angle is {a}°. Find the adjacent angle (in degrees).", 180 - a, solution="A linear pair adds to 180°.", difficulty="easy")


@chapter("MAT07-05")
def parallel_angles(rng: random.Random):
    a = rng.randint(20, 160)
    kind = rng.choice(["corresponding", "alternate interior", "co-interior (same side interior)"])
    ans = 180 - a if kind.startswith("co-interior") else a
    return numerical(f"A transversal cuts two parallel lines. One angle is {a}°. Find the {kind} angle to it (in degrees).", ans,
                     solution="Corresponding and alternate angles are equal; co-interior angles add to 180°.", difficulty="medium")


@chapter("MAT07-05")
def angles_at_point(rng: random.Random):
    a, b, c = rng.randint(30, 120), rng.randint(30, 120), rng.randint(30, 100)
    if a + b + c >= 360:
        return None
    return numerical(f"Four angles meet at a point. Three of them are {a}°, {b}° and {c}°. Find the fourth (in degrees).", 360 - a - b - c,
                     solution="Angles at a point add to 360°.", difficulty="medium")


@chapter("MAT07-06")
def parity(rng: random.Random):
    k = rng.randint(2, 9)
    odd_count = rng.randint(1, 9)
    even = odd_count % 2 == 0
    return text_mcq(rng, f"You add {odd_count} odd numbers and {k} even numbers. Is the sum odd or even?", "even" if even else "odd",
                    ["odd" if even else "even", "it depends on the numbers", "zero"], solution="An even count of odd numbers gives an even sum.")


@chapter("MAT07-06")
def magic_square(rng: random.Random):
    s = rng.randint(1, 20)
    total = 3 * (s + 4)  # 3x3 with consecutive numbers s..s+8
    return numerical(f"A 3 × 3 magic square uses the numbers {s} to {s + 8}. What is the magic sum of each row?", total,
                     solution=f"Total {9 * s + 36} ÷ 3 rows = {total}.", difficulty="medium")


@chapter("MAT07-06")
def divisibility_digits(rng: random.Random):
    n = rng.randint(1000, 99999)
    d = rng.choice([2, 3, 4, 5, 9, 10])
    ans = "Yes" if n % d == 0 else "No"
    return text_mcq(rng, f"Is {n} divisible by {d}?", ans, ["No" if ans == "Yes" else "Yes", "Only by 1", "Cannot tell"], solution=f"Apply the test for {d}.")


@chapter("MAT07-06")
def consecutive_sum(rng: random.Random):
    a, k = rng.randint(1, 50), rng.choice([3, 5])
    s = sum(range(a, a + k))
    return numerical(f"The sum of {k} consecutive numbers is {s}. What is the middle number?", s // k, solution=f"Middle = sum ÷ {k}.", difficulty="medium")


@chapter("MAT07-07")
def third_angle(rng: random.Random):
    a, b = rng.randint(20, 100), rng.randint(20, 100)
    if a + b >= 170:
        return None
    return mcq(rng, f"Two angles of a triangle are {a}° and {b}°. The third angle is", 180 - a - b, [180 - a, 360 - a - b, a + b], unit="°",
               solution="Angles of a triangle add to 180°.", difficulty="easy")


@chapter("MAT07-07")
def exterior_angle(rng: random.Random):
    a, b = rng.randint(20, 80), rng.randint(20, 80)
    return numerical(f"The two interior opposite angles of a triangle are {a}° and {b}°. Find the exterior angle (in degrees).", a + b,
                     solution="Exterior angle = sum of interior opposite angles.", difficulty="easy")


@chapter("MAT07-07")
def triangle_inequality(rng: random.Random):
    a, b = rng.randint(2, 15), rng.randint(2, 15)
    c = rng.randint(1, 30)
    ok = a + b > c and a + c > b and b + c > a
    return text_mcq(rng, f"Can a triangle have sides {a} cm, {b} cm and {c} cm?", "Yes" if ok else "No", ["No" if ok else "Yes", "Only if it is right-angled", "Only if it is isosceles"],
                    solution="The sum of any two sides must exceed the third.")


@chapter("MAT07-07")
def classify_triangle(rng: random.Random):
    a, b = rng.randint(10, 100), rng.randint(10, 100)
    c = 180 - a - b
    if c <= 0:
        return None
    m = max(a, b, c)
    t = "acute-angled" if m < 90 else "right-angled" if m == 90 else "obtuse-angled"
    return text_mcq(rng, f"A triangle has angles {a}°, {b}° and {c}°. It is", t, [x for x in ["acute-angled", "right-angled", "obtuse-angled", "equiangular"] if x != t],
                    solution="Classify by the largest angle.")


@chapter("MAT07-08")
def multiply_frac(rng: random.Random):
    a, b, c, d = rng.randint(1, 9), rng.randint(2, 9), rng.randint(1, 9), rng.randint(2, 9)
    return mcq(rng, f"{a}/{b} × {c}/{d} =", F(a * c, b * d), [F(a + c, b + d), F(a * d, b * c), F(a * c, b + d)], solution="Multiply numerators and denominators.", difficulty="easy")


@chapter("MAT07-08")
def divide_frac(rng: random.Random):
    a, b, c, d = rng.randint(1, 9), rng.randint(2, 9), rng.randint(1, 9), rng.randint(2, 9)
    return mcq(rng, f"{a}/{b} ÷ {c}/{d} =", F(a * d, b * c), [F(a * c, b * d), F(b * c, a * d), F(a, b) - F(c, d) if F(a, b) != F(c, d) else F(3, 7)],
               solution="Multiply by the reciprocal.", difficulty="medium")


@chapter("MAT07-08")
def of_of(rng: random.Random):
    a, b, c, d = rng.randint(1, 4), rng.randint(2, 6), rng.randint(1, 4), rng.randint(2, 6)
    q = b * d * rng.randint(1, 10)
    return numerical(f"Find {a}/{b} of {c}/{d} of {q}.", a * c * q // (b * d), solution="'Of' means multiply.", difficulty="medium")


@chapter("MAT07-08")
def mixed_to_improper(rng: random.Random):
    w, n, d = rng.randint(1, 9), rng.randint(1, 8), rng.randint(2, 9)
    if n >= d:
        return None
    return mcq(rng, f"Write {w} {n}/{d} as an improper fraction.", F(w * d + n, d), [F(w * n + d, d), F(w + n, d), F(w * d, n)], solution="whole × denominator + numerator.", difficulty="easy")


@chapter("MAT07-09")
def congruence_rule(rng: random.Random):
    rule, desc = rng.choice([("SSS", "all three pairs of sides equal"), ("SAS", "two sides and the included angle equal"),
                             ("ASA", "two angles and the included side equal"), ("RHS", "hypotenuse and one side of right triangles equal")])
    return text_mcq(rng, f"Two triangles have {desc}. Which congruence condition applies?", rule, [r for r in ["SSS", "SAS", "ASA", "RHS", "AAA"] if r != rule],
                    solution=f"This is the {rule} condition.")


@chapter("MAT07-09")
def corresponding_part(rng: random.Random):
    a, b, c = rng.randint(3, 15), rng.randint(3, 15), rng.randint(3, 15)
    side = rng.choice(["QR", "PR", "PQ"])
    val = {"PQ": a, "QR": b, "PR": c}[side]
    return mcq(rng, f"△ABC ≅ △PQR with AB = {a} cm, BC = {b} cm and AC = {c} cm. Find {side}.", val, [x for x in [a, b, c, a + 1, b + 1, c + 1] if x != val], unit="cm",
               solution="Corresponding parts of congruent triangles are equal.", difficulty="easy")


@chapter("MAT07-09")
def congruent_angle(rng: random.Random):
    a, b = rng.randint(20, 90), rng.randint(20, 80)
    c = 180 - a - b
    if c <= 0:
        return None
    return numerical(f"△ABC ≅ △DEF. ∠A = {a}° and ∠B = {b}°. Find ∠F (in degrees).", c, solution="∠F = ∠C = 180° − ∠A − ∠B.", difficulty="medium")


@chapter("MAT07-10")
def mult_int(rng: random.Random):
    a, b = rng.randint(-20, 20), rng.randint(-20, 20)
    return mcq(rng, f"({a}) × ({b}) =", a * b, [-(a * b) if a * b else 1, a + b, abs(a * b) + 1], solution="Like signs give +, unlike signs give −.", difficulty="easy")


@chapter("MAT07-10")
def div_int(rng: random.Random):
    b = rng.choice([x for x in range(-12, 13) if x])
    q = rng.randint(-15, 15)
    return numerical(f"Find ({b * q}) ÷ ({b}).", q, solution="Divide and apply the sign rule.", difficulty="easy")


@chapter("MAT07-10")
def sign_product(rng: random.Random):
    n = rng.randint(2, 12)
    ans = "positive" if n % 2 == 0 else "negative"
    return text_mcq(rng, f"The product of {n} negative integers is", ans, ["positive" if ans == "negative" else "negative", "zero", "cannot be decided"],
                    solution="An even number of negative factors gives a positive product.")


@chapter("MAT07-10")
def int_expr(rng: random.Random):
    a, b, c = rng.randint(-10, 10), rng.randint(-10, 10), rng.randint(-10, 10)
    return numerical(f"Evaluate ({a}) × ({b}) + ({c}).", a * b + c, solution="Multiply first, then add.", difficulty="easy")


@chapter("MAT07-11")
def hcf_word(rng: random.Random):
    g = rng.randint(3, 25)
    a, b = g * rng.randint(2, 9), g * rng.randint(2, 9)
    if a == b:
        return None
    return numerical(f"Two ribbons are {a} cm and {b} cm long. What is the longest piece length (in cm) that cuts both exactly?", gcd(a, b),
                     solution=f"HCF({a}, {b}) = {gcd(a, b)}.", difficulty="medium")


@chapter("MAT07-11")
def lcm_word(rng: random.Random):
    a, b = rng.randint(2, 15), rng.randint(2, 15)
    if a == b:
        return None
    return numerical(f"Two bells ring every {a} and {b} minutes. They ring together now. After how many minutes will they next ring together?", lcm(a, b),
                     solution=f"LCM({a}, {b}) = {lcm(a, b)}.", difficulty="medium")


@chapter("MAT07-11")
def common_factor_count(rng: random.Random):
    a, b = rng.randint(10, 80), rng.randint(10, 80)
    g = gcd(a, b)
    return numerical(f"How many common factors do {a} and {b} have?", sum(1 for d in range(1, g + 1) if g % d == 0),
                     solution=f"The common factors are the factors of their HCF, {g}.", difficulty="medium")


@chapter("MAT07-11")
def hcf_three(rng: random.Random):
    g = rng.randint(2, 12)
    xs = [g * rng.randint(1, 12) for _ in range(3)]
    return mcq(rng, f"Find the HCF of {xs[0]}, {xs[1]} and {xs[2]}.", math.gcd(*xs), [g * 2, min(xs), 1 if math.gcd(*xs) != 1 else 2, math.lcm(*xs)],
               solution="Find the common prime factors.", difficulty="medium")


@chapter("MAT07-12")
def dec_mult(rng: random.Random):
    a, b = round(rng.uniform(0.1, 20), 1), round(rng.uniform(0.1, 9), 1)
    return numerical(f"Find {a} × {b}.", round(a * b, 2), solution="Multiply as whole numbers, then place the decimal point.", difficulty="easy", tolerance=0.001)


@chapter("MAT07-12")
def dec_div_power(rng: random.Random):
    a = round(rng.uniform(1, 999), 2)
    p = rng.choice([10, 100, 1000])
    return numerical(f"Find {a} ÷ {p}.", a / p, solution=f"Move the decimal point {len(str(p)) - 1} places left.", difficulty="easy", tolerance=0.00001)


@chapter("MAT07-12")
def dec_div(rng: random.Random):
    b = rng.choice([0.2, 0.4, 0.5, 0.25, 1.5, 2.5, 0.8])
    q = rng.randint(2, 60)
    a = round(b * q, 2)
    return numerical(f"Find {a} ÷ {b}.", q, solution="Make the divisor a whole number by shifting both decimal points.", difficulty="medium", tolerance=0.001)


@chapter("MAT07-12")
def money_dec(rng: random.Random):
    p, n = round(rng.uniform(5, 99), 2), rng.randint(2, 12)
    return numerical(f"One packet costs ₹{p}. How much do {n} packets cost (₹)?", round(p * n, 2), solution=f"{p} × {n}.", difficulty="easy", tolerance=0.001)


@chapter("MAT07-13")
def mean7(rng: random.Random):
    xs = [rng.randint(10, 99) for _ in range(rng.choice([4, 5, 6]))]
    m = F(sum(xs), len(xs))
    return mcq(rng, f"Find the average of {', '.join(map(str, xs))}.", m, [m + 1, F(sum(xs), len(xs) + 1), max(xs) - min(xs)], solution="Sum ÷ count.", difficulty="easy")


@chapter("MAT07-13")
def range7(rng: random.Random):
    xs = [rng.randint(1, 99) for _ in range(6)]
    return numerical(f"Find the range of {', '.join(map(str, xs))}.", max(xs) - min(xs), solution="Range = largest − smallest.", difficulty="easy")


@chapter("MAT07-13")
def missing_value(rng: random.Random):
    n, m = rng.randint(3, 6), rng.randint(10, 60)
    xs = [rng.randint(5, 90) for _ in range(n - 1)]
    last = n * m - sum(xs)
    if last < 0:
        return None
    return numerical(f"The average of {n} numbers is {m}. The first {n - 1} are {', '.join(map(str, xs))}. Find the last number.", last,
                     solution=f"Total = {n * m}; subtract the known numbers.", difficulty="medium")


@chapter("MAT07-13")
def median7(rng: random.Random):
    xs = rng.sample(range(1, 99), rng.choice([5, 7]))
    return numerical(f"Find the median of {', '.join(map(str, xs))}.", sorted(xs)[len(xs) // 2], solution="Sort and take the middle value.", difficulty="easy")


@chapter("MAT07-14")
def interior_angle(rng: random.Random):
    n = rng.choice([3, 4, 5, 6, 8, 9, 10, 12, 15, 18, 20])
    v = F(180 * (n - 2), n)
    return mcq(rng, f"Each interior angle of a regular polygon with {n} sides is", v, [F(360, n), 180 * (n - 2), v + 10], unit="°",
               solution="(n − 2) × 180° ÷ n.", difficulty="medium")


@chapter("MAT07-14")
def tiles_plane(rng: random.Random):
    good = rng.choice(["equilateral triangles", "squares", "regular hexagons"])
    return text_mcq(rng, "Which regular shape can tile a floor by itself with no gaps?", good, ["regular pentagons", "regular octagons", "regular heptagons", "circles"],
                    solution="Its interior angle divides 360° exactly.")


@chapter("MAT07-14")
def angle_sum_poly(rng: random.Random):
    n = rng.randint(3, 20)
    return numerical(f"What is the sum of the interior angles of a polygon with {n} sides (in degrees)?", 180 * (n - 2), solution="(n − 2) × 180°.", difficulty="easy")


@chapter("MAT07-14")
def tiles_around(rng: random.Random):
    n, k = rng.choice([(3, 6), (4, 4), (6, 3)])
    return mcq(rng, f"How many regular {n}-sided tiles meet at each corner when they tile a floor?", k, [k + 1, k - 1, n], solution="360° ÷ interior angle.", difficulty="medium")


@chapter("MAT07-15")
def solve_one_step(rng: random.Random):
    a, x, b = rng.randint(2, 12), rng.randint(-10, 20), rng.randint(-20, 20)
    return mcq(rng, f"Solve {a}x {sgn(b)} {abs(b)} = {a * x + b}.", x, [x + 1, -x if x else 2, a * x + b - b // a if a else x + 2], solution="Undo + then ×.", difficulty="easy")


@chapter("MAT07-15")
def think_of_number(rng: random.Random):
    x, k, m = rng.randint(2, 50), rng.randint(2, 9), rng.randint(1, 30)
    return numerical(f"I think of a number, multiply it by {k} and add {m}. I get {k * x + m}. What is the number?", x,
                     solution=f"({k * x + m} − {m}) ÷ {k} = {x}.", difficulty="easy")


@chapter("MAT07-15")
def age_problem(rng: random.Random):
    child, k, yrs = rng.randint(5, 15), rng.randint(2, 4), rng.randint(2, 10)
    parent = k * child
    return numerical(f"A mother is {k} times as old as her son. In {yrs} years their ages will add up to {parent + child + 2 * yrs}. How old is the son now?",
                     child, solution=f"{k}x + x + {2 * yrs} = {parent + child + 2 * yrs} ⇒ x = {child}.", difficulty="medium")


@chapter("MAT07-15")
def perimeter_unknown(rng: random.Random):
    b, l = rng.randint(2, 15), rng.randint(3, 25)
    if l <= b:
        return None  # length is the longer side
    return numerical(f"A rectangle has perimeter {2 * (l + b)} cm and breadth {b} cm. Find its length (in cm).", l, solution=f"2(l + {b}) = {2 * (l + b)}.", difficulty="easy")


# ======================= CLASS 8 =======================
@chapter("MAT08-01")
def square_root(rng: random.Random):
    n = rng.randint(11, 99)
    return mcq(rng, f"√{n * n} =", n, [n + 1, n - 1, n * 2], solution=f"{n} × {n} = {n * n}.", difficulty="easy")


@chapter("MAT08-01")
def cube_root(rng: random.Random):
    n = rng.randint(2, 25)
    return numerical(f"Find the cube root of {n ** 3}.", n, solution=f"{n}³ = {n ** 3}.", difficulty="easy")


@chapter("MAT08-01")
def units_digit_sq(rng: random.Random):
    n = rng.randint(11, 999)
    return mcq(rng, f"What is the units digit of {n}²?", (n % 10) ** 2 % 10, [x for x in range(10) if x != (n % 10) ** 2 % 10][:4],
               solution=f"Square the units digit {n % 10}.", difficulty="easy")


@chapter("MAT08-01")
def perfect_square_pick(rng: random.Random):
    n = rng.randint(11, 70)
    sq = n * n
    others = [sq + k for k in (1, 3, 5, 7) if math.isqrt(sq + k) ** 2 != sq + k]
    return mcq(rng, "Which of these is a perfect square?", sq, others, solution=f"{sq} = {n}².", difficulty="easy")


@chapter("MAT08-01")
def smallest_multiplier(rng: random.Random):
    n = rng.randint(12, 500)
    k, m, p = 1, n, 2
    while m > 1:
        e = 0
        while m % p == 0:
            m //= p
            e += 1
        if e % 2:
            k *= p
        p += 1
    if k == 1:
        return None
    return numerical(f"By what smallest number must {n} be multiplied to make it a perfect square?", k,
                     solution=f"Pair up the prime factors of {n}; the unpaired ones multiply to {k}.", difficulty="medium")


@chapter("MAT08-02")
def exp_laws(rng: random.Random):
    a, m, n = rng.choice([2, 3, 5, 7, 10]), rng.randint(2, 9), rng.randint(2, 9)
    op = rng.choice(["mul", "div", "pow"])
    if op == "mul":
        return mcq(rng, f"{a}^{m} × {a}^{n} =", f"{a}^{m + n}", [f"{a}^{m * n}", f"{a * a}^{m + n}", f"{a}^{abs(m - n)}"], solution="aᵐ × aⁿ = aᵐ⁺ⁿ.", difficulty="easy")
    if op == "div":
        return mcq(rng, f"{a}^{m + n} ÷ {a}^{n} =", f"{a}^{m}", [f"{a}^{m + 2 * n}", f"{a}^{n}", f"1^{m}"], solution="aᵐ ÷ aⁿ = aᵐ⁻ⁿ.", difficulty="easy")
    return mcq(rng, f"({a}^{m})^{n} =", f"{a}^{m * n}", [f"{a}^{m + n}", f"{a ** m}^{m}", f"{a}^{m ** n}"], solution="(aᵐ)ⁿ = aᵐⁿ.", difficulty="easy")


@chapter("MAT08-02")
def eval_power(rng: random.Random):
    a, n = rng.randint(2, 9), rng.randint(2, 5)
    return numerical(f"Find {a}^{n}.", a**n, solution=f"Multiply {a} by itself {n} times.", difficulty="easy")


@chapter("MAT08-02")
def zero_neg(rng: random.Random):
    a = rng.randint(2, 12)
    k = rng.choice(["0", "−1", "−2"])
    v = {"0": F(1), "−1": F(1, a), "−2": F(1, a * a)}[k]
    return mcq(rng, f"{a}^({k}) =", v, [F(0) if v != 0 else 1, F(-a), F(a)], solution="a⁰ = 1, a⁻ⁿ = 1/aⁿ.", difficulty="medium")


@chapter("MAT08-02")
def standard_form(rng: random.Random):
    m = rng.randint(11, 99)
    e = rng.randint(4, 12)
    n = m * 10 ** (e - 1)
    return text_mcq(rng, f"Write {n:,} in standard form.", f"{m / 10} × 10^{e}", [f"{m / 10} × 10^{e - 1}", f"{m / 100} × 10^{e}", f"{m} × 10^{e}"],
                    solution="Standard form has one non-zero digit before the decimal point.")


@chapter("MAT08-03")
def roman(rng: random.Random):
    n = rng.randint(1, 3999)
    vals = [(1000, "M"), (900, "CM"), (500, "D"), (400, "CD"), (100, "C"), (90, "XC"), (50, "L"), (40, "XL"), (10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")]
    out, m = "", n
    for v, sym in vals:
        while m >= v:
            out += sym
            m -= v
    return numerical(f"What number does the Roman numeral {out} stand for?", n, solution="Add values; a smaller symbol before a larger one is subtracted.", difficulty="medium")


@chapter("MAT08-03")
def binary_to_dec(rng: random.Random):
    n = rng.randint(3, 255)
    return numerical(f"The base-2 (binary) number {bin(n)[2:]} equals what in base 10?", n, solution="Add the place values (1, 2, 4, 8, ...) that have a 1.", difficulty="medium")


@chapter("MAT08-03")
def dec_to_binary(rng: random.Random):
    n = rng.randint(3, 63)
    wrong = {bin(n + 1)[2:], bin(n - 1)[2:], bin(n)[2:][::-1]} - {bin(n)[2:]}
    if len(wrong) < 3:
        wrong |= {bin(n + 2)[2:]}
    return text_mcq(rng, f"Write {n} in base 2.", bin(n)[2:], sorted(wrong), solution="Repeatedly divide by 2 and read the remainders upwards.")


@chapter("MAT08-03")
def place_value_base(rng: random.Random):
    b = rng.choice([5, 8])
    n = rng.randint(b, b**3 - 1)
    digits = []
    m = n
    while m:
        digits.append(str(m % b))
        m //= b
    return numerical(f"The base-{b} number {''.join(reversed(digits))} equals what in base 10?", n, solution=f"Place values are 1, {b}, {b * b}, ...", difficulty="hard")


@chapter("MAT08-04")
def quad_missing(rng: random.Random):
    a, b, c = rng.randint(50, 130), rng.randint(50, 130), rng.randint(50, 130)
    d = 360 - a - b - c
    if not 20 <= d < 180:  # keep to convex quadrilaterals at this level
        return None
    return mcq(rng, f"Three angles of a quadrilateral are {a}°, {b}° and {c}°. The fourth angle is", d, [180 - (a + b + c) % 180, d + 10, 360 - a - b], unit="°",
               solution="Angles of a quadrilateral add to 360°.", difficulty="easy")


@chapter("MAT08-04")
def parallelogram_angle(rng: random.Random):
    a = rng.randint(30, 150)
    return numerical(f"One angle of a parallelogram is {a}°. Find the angle adjacent to it (in degrees).", 180 - a, solution="Adjacent angles of a parallelogram are supplementary.", difficulty="easy")


@chapter("MAT08-04")
def rhombus_side(rng: random.Random):
    a, b, c = rng.choice([(6, 8, 5), (10, 24, 13), (16, 30, 17), (12, 16, 10), (18, 24, 15)])
    return numerical(f"The diagonals of a rhombus are {a} cm and {b} cm. Find its side (in cm).", c,
                     solution=f"Diagonals bisect at right angles: side = √({a // 2}² + {b // 2}²) = {c}.", difficulty="medium")


@chapter("MAT08-04")
def property_pick(rng: random.Random):
    shape, prop = rng.choice([("rectangle", "diagonals are equal"), ("rhombus", "diagonals are perpendicular bisectors"),
                              ("square", "all sides equal and all angles 90°"), ("parallelogram", "opposite sides are parallel and equal"),
                              ("kite", "two pairs of equal adjacent sides"), ("trapezium", "exactly one pair of parallel sides")])
    return text_mcq(rng, f"Which quadrilateral is defined by: {prop}?", shape, [s for s in ["rectangle", "rhombus", "square", "parallelogram", "kite", "trapezium"] if s != shape],
                    solution=f"This describes a {shape}.")


@chapter("MAT08-05")
def digit_puzzle(rng: random.Random):
    a, b = rng.randint(1, 9), rng.randint(0, 9)
    ab, ba = 10 * a + b, 10 * b + a
    return numerical(f"Take the 2-digit number {ab}, reverse its digits and subtract the smaller from the larger. Divide the result by 9. What do you get?",
                     abs(ab - ba) // 9, solution=f"|{ab} − {ba}| = 9 × |{a} − {b}|.", difficulty="medium")


@chapter("MAT08-05")
def div_by_11(rng: random.Random):
    n = rng.randint(1000, 99999)
    ans = "Yes" if n % 11 == 0 else "No"
    if rng.random() < 0.5:
        n = 11 * rng.randint(100, 9000)
        ans = "Yes"
    return text_mcq(rng, f"Is {n} divisible by 11?", ans, ["No" if ans == "Yes" else "Yes", "Only by 1", "Cannot tell"],
                    solution="Alternating digit sum must be divisible by 11.")


@chapter("MAT08-05")
def remainder(rng: random.Random):
    n, d = rng.randint(100, 9999), rng.choice([3, 4, 5, 9, 10, 11])
    return numerical(f"What is the remainder when {n} is divided by {d}?", n % d, solution=f"{n} = {d}×{n // d} + {n % d}.", difficulty="easy")


@chapter("MAT08-05")
def missing_digit(rng: random.Random):
    d = rng.choice([3, 9])
    n = [rng.randint(1, 9)] + [rng.randint(0, 9) for _ in range(3)]
    pos = rng.randint(1, 3)
    rest = sum(n) - n[pos]
    choices = [x for x in range(10) if (rest + x) % d == 0]
    if len(choices) != 1:
        return None
    shown = "".join("□" if i == pos else str(v) for i, v in enumerate(n))
    return numerical(f"Find the digit □ so that {shown} is divisible by {d}.", choices[0], solution=f"The digit sum must be a multiple of {d}.", difficulty="medium")


@chapter("MAT08-06")
def identity_num(rng: random.Random):
    a = rng.choice([101, 99, 102, 98, 103, 97, 1001, 999, 51, 49])
    return numerical(f"Use an identity to find {a}².", a * a, solution="(a ± b)² = a² ± 2ab + b².", difficulty="medium")


@chapter("MAT08-06")
def diff_squares(rng: random.Random):
    a, b = rng.randint(20, 200), rng.randint(1, 19)
    return numerical(f"Find {a}² − {b}² using a² − b² = (a + b)(a − b).", a * a - b * b, solution=f"({a + b})({a - b}).", difficulty="medium")


@chapter("MAT08-06")
def distribute(rng: random.Random):
    a, b, c = rng.randint(2, 20), rng.randint(10, 99), rng.randint(1, 9)
    return numerical(f"Find {a} × {b} + {a} × {c} quickly.", a * (b + c), solution=f"{a} × ({b} + {c}).", difficulty="easy")


@chapter("MAT08-06")
def expand(rng: random.Random):
    a, b = rng.randint(1, 9), rng.randint(1, 9)
    return mcq(rng, f"(x + {a})(x + {b}) =", f"x² + {a + b}x + {a * b}", [f"x² + {a * b}x + {a + b}", f"x² + {a + b}x + {a + b}", f"x² + {a * b}"], solution="(x + a)(x + b) = x² + (a + b)x + ab.", difficulty="easy")


@chapter("MAT08-07")
def ratio_share(rng: random.Random):
    a, b, k = rng.randint(1, 9), rng.randint(1, 9), rng.randint(2, 50)
    return numerical(f"₹{(a + b) * k} is shared in the ratio {a} : {b}. How much is the first share (₹)?", a * k, solution=f"{(a + b) * k} × {a}/{a + b}.", difficulty="easy")


@chapter("MAT08-07")
def simplify_ratio(rng: random.Random):
    g, a, b = rng.randint(2, 20), rng.randint(1, 9), rng.randint(1, 9)
    if gcd(a, b) != 1 or a == b:
        return None
    return text_mcq(rng, f"Simplify the ratio {a * g} : {b * g}.", f"{a} : {b}", [f"{b} : {a}", f"{a * 2} : {b}", f"{g} : 1"], solution=f"Divide both by {g}.")


@chapter("MAT08-07")
def unitary(rng: random.Random):
    n, p, m = rng.randint(2, 12), rng.randint(5, 60), rng.randint(2, 20)
    return numerical(f"{n} pens cost ₹{n * p}. How much do {m} pens cost (₹)?", m * p, solution=f"One pen costs ₹{p}.", difficulty="easy")


@chapter("MAT08-07")
def proportion_check(rng: random.Random):
    a, b, k = rng.randint(1, 12), rng.randint(1, 12), rng.randint(2, 6)
    d = b * k + rng.choice([0, 0, 1])
    ans = "Yes" if a * d == b * a * k else "No"
    return text_mcq(rng, f"Are {a} : {b} and {a * k} : {d} in proportion?", ans, ["No" if ans == "Yes" else "Yes", "Only if both are equal to 1", "Cannot tell"],
                    solution="Check whether the product of extremes equals the product of means.")


@chapter("MAT08-08")
def percent_of(rng: random.Random):
    p, n = rng.choice([5, 10, 12.5, 15, 20, 25, 30, 40, 50, 75]), rng.randint(4, 80) * 8
    return numerical(f"Find {p}% of {n}.", p * n / 100, solution=f"{p}/100 × {n}.", difficulty="easy", tolerance=0.001)


@chapter("MAT08-08")
def frac_to_percent(rng: random.Random):
    a, b = rng.choice([(1, 2), (1, 4), (3, 4), (1, 5), (2, 5), (1, 8), (3, 8), (1, 10), (7, 20), (9, 25), (1, 20)])
    return mcq(rng, f"{a}/{b} as a percentage is", F(100 * a, b), [F(a, b), F(100 * b, a), F(100 * a, b) + 5], unit="%", solution="Multiply by 100%.", difficulty="easy")


@chapter("MAT08-08")
def percent_change(rng: random.Random):
    old = rng.randint(4, 50) * 10
    p = rng.choice([10, 20, 25, 30, 40, 50])
    up = rng.random() < 0.5
    new = old * (100 + (p if up else -p)) // 100
    return numerical(f"A price changes from ₹{old} to ₹{new}. By what percentage did it {'increase' if up else 'decrease'}?", p,
                     solution=f"Change {abs(new - old)} ÷ {old} × 100.", difficulty="medium")


@chapter("MAT08-08")
def discount(rng: random.Random):
    mp, d = rng.randint(2, 50) * 20, rng.choice([5, 10, 15, 20, 25, 30])
    return numerical(f"A shirt marked ₹{mp} is sold at {d}% discount. Find the selling price (₹).", mp * (100 - d) / 100, solution="SP = MP − discount.", difficulty="easy", tolerance=0.001)


@chapter("MAT08-08")
def simple_interest(rng: random.Random):
    pr, r, t = rng.randint(2, 50) * 100, rng.choice([4, 5, 6, 8, 10, 12]), rng.randint(1, 5)
    return numerical(f"Find the simple interest on ₹{pr} at {r}% per year for {t} years (₹).", pr * r * t / 100, solution="SI = PRT/100.", difficulty="easy", tolerance=0.001)


@chapter("MAT08-09")
def hyp8(rng: random.Random):
    a, b, c = rng.choice([(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25), (20, 21, 29), (9, 40, 41), (6, 8, 10), (12, 16, 20)])
    k = rng.randint(1, 3)
    return numerical(f"A right triangle has legs {a * k} cm and {b * k} cm. Find the hypotenuse (in cm).", c * k, solution="Baudhayana-Pythagoras: c² = a² + b².", difficulty="easy")


@chapter("MAT08-09")
def leg8(rng: random.Random):
    a, b, c = rng.choice([(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25), (20, 21, 29), (9, 40, 41)])
    return numerical(f"The hypotenuse of a right triangle is {c} cm and one leg is {a} cm. Find the other leg (in cm).", b, solution=f"√({c}² − {a}²) = {b}.", difficulty="easy")


@chapter("MAT08-09")
def triple_check(rng: random.Random):
    m, n = rng.randint(2, 7), rng.randint(1, 6)
    if m <= n:
        return None
    t = (m * m - n * n, 2 * m * n, m * m + n * n)
    fake = (t[0], t[1], t[2] + 1)
    return mcq(rng, "Which is a Baudhayana-Pythagorean triple?", ", ".join(map(str, t)), [", ".join(map(str, fake)), ", ".join(map(str, (t[0] + 1, t[1], t[2]))), ", ".join(map(str, (t[0], t[1] + 2, t[2])))],
               solution="Check a² + b² = c².", difficulty="medium")


@chapter("MAT08-09")
def ladder8(rng: random.Random):
    a, b, c = rng.choice([(6, 8, 10), (5, 12, 13), (9, 12, 15), (8, 15, 17)])
    return numerical(f"A {c} m ladder rests against a wall with its foot {a} m from the wall. How high up the wall does it reach (in m)?", b, solution="Use c² = a² + b².", difficulty="easy")


@chapter("MAT08-10")
def inverse_work(rng: random.Random):
    w, d = rng.randint(2, 12), rng.randint(2, 30)
    w2 = rng.choice([x for x in range(2, 40) if (w * d) % x == 0 and x != w])
    return numerical(f"{w} workers finish a job in {d} days. How many days will {w2} workers take (same rate)?", w * d // w2, solution="Workers × days is constant.", difficulty="medium")


@chapter("MAT08-10")
def speed_time(rng: random.Random):
    s, t = rng.randint(20, 90), rng.randint(2, 8)
    s2 = rng.choice([x for x in range(10, 150) if (s * t) % x == 0 and x != s])
    return numerical(f"At {s} km/h a trip takes {t} hours. How long (in hours) at {s2} km/h?", s * t // s2, solution="Speed × time = distance stays the same.", difficulty="medium")


@chapter("MAT08-10")
def direct(rng: random.Random):
    a, b, c = rng.randint(2, 20), rng.randint(5, 100), rng.randint(2, 40)
    return numerical(f"{a} kg of rice costs ₹{a * b}. What do {c} kg cost (₹)?", b * c, solution="Cost varies directly with weight.", difficulty="easy")


@chapter("MAT08-10")
def which_kind(rng: random.Random):
    q, a = rng.choice([("number of workers and days to finish a job", "inverse proportion"), ("distance travelled and petrol used", "direct proportion"),
                       ("speed and time for a fixed distance", "inverse proportion"), ("number of pens and their total cost", "direct proportion"),
                       ("number of taps and time to fill a tank", "inverse proportion"), ("hours worked and wages earned", "direct proportion")])
    return text_mcq(rng, f"The {q} are in", a, ["direct proportion" if a == "inverse proportion" else "inverse proportion", "no proportion", "equal ratio of 1 : 1"],
                    solution="Ask: when one doubles, does the other double or halve?")


@chapter("MAT08-11")
def euler(rng: random.Random):
    _solid, f, v, e = rng.choice([("cube", 6, 8, 12), ("triangular prism", 5, 6, 9), ("square pyramid", 5, 5, 8), ("tetrahedron", 4, 4, 6),
                                 ("hexagonal prism", 8, 12, 18), ("pentagonal pyramid", 6, 6, 10), ("octahedron", 8, 6, 12), ("pentagonal prism", 7, 10, 15)])
    ask = rng.choice(["F", "V", "E"])
    val = {"F": f, "V": v, "E": e}[ask]
    given = {"F": f"{v} vertices and {e} edges", "V": f"{f} faces and {e} edges", "E": f"{f} faces and {v} vertices"}[ask]
    word = {"F": "faces", "V": "vertices", "E": "edges"}[ask]
    return numerical(f"A polyhedron has {given}. Using Euler's formula F + V − E = 2, how many {word} does it have?", val,
                     solution="F + V − E = 2.", difficulty="medium")


@chapter("MAT08-11")
def solid_faces(rng: random.Random):
    n = rng.randint(3, 12)
    kind = rng.choice(["prism", "pyramid"])
    f = n + 2 if kind == "prism" else n + 1
    return numerical(f"How many faces does a {kind} with an {n}-sided base have?".replace("an 3", "a 3"), f,
                     solution="A prism has n + 2 faces; a pyramid has n + 1 faces.", difficulty="medium")


@chapter("MAT08-11")
def solid_edges(rng: random.Random):
    n = rng.randint(3, 12)
    kind = rng.choice(["prism", "pyramid"])
    e = 3 * n if kind == "prism" else 2 * n
    return numerical(f"How many edges does a {kind} with a {n}-sided base have?", e, solution="A prism has 3n edges; a pyramid has 2n edges.", difficulty="medium")


@chapter("MAT08-11")
def net_of(rng: random.Random):
    shape, net = rng.choice([("cube", "6 squares"), ("cuboid", "6 rectangles"), ("triangular prism", "2 triangles and 3 rectangles"),
                             ("square pyramid", "1 square and 4 triangles"), ("tetrahedron", "4 triangles")])
    return text_mcq(rng, f"The net of a {shape} is made of", net, [n for n in ["6 squares", "6 rectangles", "2 triangles and 3 rectangles", "1 square and 4 triangles", "4 triangles"] if n != net],
                    solution=f"Unfold the {shape}.")


@chapter("MAT08-12")
def point_quadrant(rng: random.Random):
    x, y = rng.choice([-1, 1]) * rng.randint(1, 9), rng.choice([-1, 1]) * rng.randint(1, 9)
    q = "I" if x > 0 and y > 0 else "II" if x < 0 < y else "III" if x < 0 and y < 0 else "IV"
    return text_mcq(rng, f"In which quadrant does the point ({x}, {y}) lie?", q, [v for v in ["I", "II", "III", "IV"] if v != q] + ["on an axis"],
                    solution="Signs of (x, y): I (+,+), II (−,+), III (−,−), IV (+,−).")


@chapter("MAT08-12")
def line_graph_read(rng: random.Random):
    days = ["Mon", "Tue", "Wed", "Thu", "Fri"]
    temps = [rng.randint(18, 40) for _ in days]
    a, b = rng.sample(range(5), 2)
    return numerical(f"A line graph of temperatures shows — {', '.join(f'{d}: {t}°C' for d, t in zip(days, temps))}. By how many degrees did the temperature change from {days[a]} to {days[b]}? (Rise is positive.)",
                     temps[b] - temps[a], solution=f"{temps[b]} − {temps[a]}.", difficulty="easy")


@chapter("MAT08-12")
def point_on_line(rng: random.Random):
    m, c = rng.randint(1, 5), rng.randint(-5, 5)
    x = rng.randint(-4, 6)
    return numerical(f"On the line y = {m}x {sgn(c)} {abs(c)}, what is y when x = {x}?", m * x + c, solution="Substitute x.", difficulty="easy")


@chapter("MAT08-12")
def axis_point(rng: random.Random):
    v = rng.randint(1, 9)
    axis = rng.choice(["x", "y"])
    p = f"({v}, 0)" if axis == "x" else f"(0, {v})"
    return text_mcq(rng, f"The point {p} lies on the", f"{axis}-axis", ["y-axis" if axis == "x" else "x-axis", "first quadrant", "origin"],
                    solution=f"Its {'y' if axis == 'x' else 'x'}-coordinate is 0.")


@chapter("MAT08-13")
def factorise_common(rng: random.Random):
    a, b, c = rng.randint(2, 9), rng.randint(2, 9), rng.randint(2, 9)
    return mcq(rng, f"Factorise {a * b}x + {a * c}y.", f"{a}({b}x + {c}y)", [f"{a}({b}x + {a * c}y)", f"{b}({a}x + {c}y)", f"{a * b}(x + {c}y)"], solution=f"Take out the common factor {a}.", difficulty="easy")


@chapter("MAT08-13")
def factorise_quad(rng: random.Random):
    a, b = rng.randint(1, 9), rng.randint(1, 9)
    return mcq(rng, f"Factorise x² + {a + b}x + {a * b}.", f"(x + {a})(x + {b})", [f"(x + {a + b})(x + 1)", f"(x − {a})(x − {b})", f"(x + {a * b})(x + 1)"], solution="Find two numbers with that sum and product.", difficulty="medium")


@chapter("MAT08-13")
def evaluate_alg(rng: random.Random):
    a, b = rng.randint(-5, 9), rng.randint(-5, 9)
    return numerical(f"Find a² + 2ab + b² when a = {a} and b = {b}.", (a + b) ** 2, solution=f"It equals (a + b)² = {(a + b) ** 2}.", difficulty="easy")


@chapter("MAT08-13")
def like_terms(rng: random.Random):
    a, b, c, d = rng.randint(1, 9), rng.randint(1, 9), rng.randint(1, 9), rng.randint(1, 9)
    return mcq(rng, f"Simplify ({a}x + {b}y) + ({c}x − {d}y).", f"{a + c}x {sgn(b - d)} {abs(b - d)}y", [f"{a + c}x + {b + d}y", f"{a - c}x {sgn(b - d)} {abs(b - d)}y", f"{a + b + c + d}xy"],
               solution="Add like terms.", difficulty="easy")


@chapter("MAT08-14")
def trapezium(rng: random.Random):
    a, b, h = rng.randint(2, 30), rng.randint(2, 30), rng.randint(2, 20)
    return mcq(rng, f"Find the area of a trapezium with parallel sides {a} cm and {b} cm and height {h} cm.", F((a + b) * h, 2), [(a + b) * h, F(a * b * h, 2), a + b + h], unit="cm²",
               solution="Area = ½(a + b)h.", difficulty="easy")


@chapter("MAT08-14")
def parallelogram_area(rng: random.Random):
    b, h = rng.randint(2, 40), rng.randint(2, 30)
    return numerical(f"Find the area (in cm²) of a parallelogram with base {b} cm and height {h} cm.", b * h, solution="Area = base × height.", difficulty="easy")


@chapter("MAT08-14")
def rhombus_area(rng: random.Random):
    d1, d2 = rng.randint(2, 30), rng.randint(2, 30)
    return mcq(rng, f"Find the area of a rhombus with diagonals {d1} cm and {d2} cm.", F(d1 * d2, 2), [d1 * d2, d1 + d2, F(d1 * d2, 4)], unit="cm²", solution="Area = ½ d₁d₂.", difficulty="easy")


@chapter("MAT08-14")
def floor_tiles(rng: random.Random):
    L, B, t = rng.randint(2, 12), rng.randint(2, 12), rng.choice([F(1, 2), F(1, 4), F(1, 5)])
    n = F(L * B) / (t * t)
    if n.denominator != 1:
        return None
    return numerical(f"How many square tiles of side {fmt(t)} m are needed to cover a floor {L} m by {B} m?", int(n), solution="Floor area ÷ tile area.", difficulty="medium")


# ======================= CLASS 9 =======================
@chapter("MAT09-01")
def quadrant9(rng: random.Random):
    x, y = rng.choice([-1, 1]) * rng.randint(1, 15), rng.choice([-1, 1]) * rng.randint(1, 15)
    q = "I" if x > 0 and y > 0 else "II" if x < 0 < y else "III" if x < 0 and y < 0 else "IV"
    return text_mcq(rng, f"The point ({x}, {y}) lies in quadrant", q, [v for v in ["I", "II", "III", "IV"] if v != q], solution="Look at the signs of x and y.")


@chapter("MAT09-01")
def reflect(rng: random.Random):
    x, y = rng.randint(-9, 9), rng.randint(-9, 9)
    axis = rng.choice(["x-axis", "y-axis", "origin"])
    r = {"x-axis": (x, -y), "y-axis": (-x, y), "origin": (-x, -y)}[axis]
    return mcq(rng, f"The reflection of ({x}, {y}) in the {axis} is", f"({r[0]}, {r[1]})", [f"({-r[0]}, {r[1]})", f"({r[0]}, {-r[1]})", f"({y}, {x})"],
               solution="Reflection in the x-axis changes the sign of y, in the y-axis the sign of x, in the origin both.", difficulty="easy")


@chapter("MAT09-01")
def dist_axis(rng: random.Random):
    x, y = rng.randint(-15, 15), rng.randint(-15, 15)
    axis = rng.choice(["x", "y"])
    return numerical(f"How far is the point ({x}, {y}) from the {axis}-axis?", abs(y) if axis == "x" else abs(x),
                     solution=f"Distance from the {axis}-axis is |{'y' if axis == 'x' else 'x'}|.", difficulty="easy")


@chapter("MAT09-01")
def horiz_dist(rng: random.Random):
    x1, x2, y = rng.randint(-10, 10), rng.randint(-10, 10), rng.randint(-5, 5)
    if x1 == x2:
        return None
    return numerical(f"Find the distance between ({x1}, {y}) and ({x2}, {y}).", abs(x1 - x2), solution="Same y: distance = |x₁ − x₂|.", difficulty="easy")


@chapter("MAT09-02")
def zero_linear(rng: random.Random):
    a, b = rng.choice([x for x in range(-9, 10) if x]), rng.randint(-20, 20)
    return mcq(rng, f"The zero of p(x) = {a}x {sgn(b)} {abs(b)} is", F(-b, a), [F(b, a), F(-a, b) if b else 1, F(a, 1)], solution="Solve p(x) = 0.", difficulty="easy")


@chapter("MAT09-02")
def eval_linear(rng: random.Random):
    a, b, x = rng.randint(-9, 9), rng.randint(-20, 20), rng.randint(-10, 10)
    return numerical(f"If p(x) = {a}x {sgn(b)} {abs(b)}, find p({x}).", a * x + b, solution="Substitute.", difficulty="easy")


@chapter("MAT09-02")
def slope_from_eq(rng: random.Random):
    m, c = rng.choice([x for x in range(-6, 7) if x]), rng.randint(-9, 9)
    return mcq(rng, f"For y = {m}x {sgn(c)} {abs(c)}, by how much does y change when x increases by 1?", m, [c, -m, m + c], solution="The coefficient of x is the rate of change.", difficulty="easy")


@chapter("MAT09-02")
def taxi_fare(rng: random.Random):
    base, per, km = rng.randint(20, 60), rng.randint(8, 20), rng.randint(2, 30)
    return numerical(f"A taxi charges ₹{base} plus ₹{per} per km. What is the fare for {km} km (₹)?", base + per * km, solution=f"Fare = {base} + {per}k.", difficulty="easy")


@chapter("MAT09-03")
def rational_pick(rng: random.Random):
    q = rng.choice(["√16", "0.333...", "22/7", "−5", "√(9/4)", "1.25"])
    bad = rng.sample(["√2", "√3", "π", "√5", "√7", "√11"], 3)
    return text_mcq(rng, "Which of these is a rational number?", q, bad, solution=f"{q} can be written as p/q.")


@chapter("MAT09-03")
def rationalise(rng: random.Random):
    a, k = rng.randint(1, 9), rng.choice([2, 3, 5, 7])
    return text_mcq(rng, f"Rationalise the denominator of {a}/√{k}.", f"{a}√{k}/{k}", [f"{a}/{k}", f"√{k}/{a}", f"{a}√{k}"], solution=f"Multiply by √{k}/√{k}.")


@chapter("MAT09-03")
def recurring(rng: random.Random):
    d = rng.randint(1, 8)
    return mcq(rng, f"0.{d}{d}{d}... (the digit {d} repeating) as a fraction is", F(d, 9), [F(d, 10), F(d, 99), F(d, 100)], solution="x = 0.ddd... ⇒ 10x − x = d.", difficulty="medium")


@chapter("MAT09-03")
def surd_simplify(rng: random.Random):
    a, b = rng.randint(2, 9), rng.choice([2, 3, 5, 6, 7])
    return text_mcq(rng, f"Simplify √{a * a * b}.", f"{a}√{b}", [f"{b}√{a}", f"{a * b}", f"{a}√{a * b}"], solution=f"√({a}² × {b}).")


@chapter("MAT09-03")
def between_rational(rng: random.Random):
    a = rng.randint(1, 20)
    return mcq(rng, f"Which rational number lies between {a} and {a + 1}?", F(2 * a + 1, 2), [a - F(1, 2), a + F(3, 2), a + 1], solution="Take the average.", difficulty="easy")


@chapter("MAT09-04")
def ident_expand(rng: random.Random):
    a = rng.randint(1, 9)
    kind = rng.choice(["plus", "minus"])
    s = "+" if kind == "plus" else "−"
    return text_mcq(rng, f"(x {s} {a})² =", f"x² {s} {2 * a}x + {a * a}", [f"x² {s} {a}x + {a * a}", f"x² + {a * a}", f"x² {s} {2 * a}x − {a * a}"],
                    solution="(a ± b)² = a² ± 2ab + b².")


@chapter("MAT09-04")
def ident_value(rng: random.Random):
    s, p = rng.randint(2, 15), rng.randint(1, 30)
    if s * s < 4 * p:
        return None  # no real x, y would have this sum and product
    return numerical(f"If x + y = {s} and xy = {p}, find x² + y².", s * s - 2 * p, solution="x² + y² = (x + y)² − 2xy.", difficulty="medium")


@chapter("MAT09-04")
def cube_identity(rng: random.Random):
    a, b = rng.randint(1, 9), rng.randint(1, 9)
    return numerical(f"Find ({a} + {b})³ using (a + b)³ = a³ + b³ + 3ab(a + b).", (a + b) ** 3, solution=f"{a ** 3} + {b ** 3} + 3·{a}·{b}·{a + b}.", difficulty="medium")


@chapter("MAT09-04")
def sum_cubes_zero(rng: random.Random):
    a, b = rng.randint(-9, 9), rng.randint(-9, 9)
    c = -a - b
    return numerical(f"If a + b + c = 0 with a = {a}, b = {b}, c = {c}, find a³ + b³ + c³.", 3 * a * b * c, solution="If a + b + c = 0 then a³ + b³ + c³ = 3abc.", difficulty="medium")


@chapter("MAT09-05")
def rotation_turns(rng: random.Random):
    deg = rng.choice([90, 180, 270, 360, 450, 540, 720, 1080])
    return mcq(rng, f"How many turns (as a number or fraction) make a rotation of {deg}°?", F(deg, 360), [F(deg, 180), F(deg, 90), F(360, deg)], solution="One full turn = 360°.", difficulty="easy")


@chapter("MAT09-05")
def wheel_distance(rng: random.Random):
    r, n = rng.choice([7, 14, 21, 35]), rng.randint(5, 200)
    return numerical(f"A wheel of radius {r} cm turns {n} times. How far does it roll (in cm)? (π = 22/7)", 2 * 22 * r * n // 7,
                     solution="Distance per turn = circumference = 2πr.", difficulty="medium")


@chapter("MAT09-05")
def ferris_height(rng: random.Random):
    r, c = rng.randint(5, 30), rng.randint(1, 5)
    where = rng.choice(["top", "bottom", "level with the centre"])
    h = {"top": c + 2 * r, "bottom": c, "level with the centre": c + r}[where]
    return numerical(f"A giant wheel has radius {r} m and its lowest seat is {c} m above the ground. How high (in m) is a seat at the {where}?".replace("at the level", "when it is level"),
                     h, solution="Height = lowest point + distance up the wheel.", difficulty="medium")


@chapter("MAT09-05")
def clock_degrees(rng: random.Random):
    m = rng.choice([5, 10, 15, 20, 25, 30, 40, 45, 50])
    return numerical(f"Through how many degrees does the minute hand of a clock turn in {m} minutes?", 6 * m, solution="It turns 360° in 60 minutes: 6° per minute.", difficulty="easy")


@chapter("MAT09-06")
def heron(rng: random.Random):
    a, b, c, area = rng.choice([(13, 14, 15, 84), (5, 5, 6, 12), (5, 12, 13, 30), (9, 10, 17, 36), (10, 13, 13, 60), (7, 15, 20, 42), (6, 8, 10, 24), (11, 13, 20, 66)])
    return numerical(f"Use Heron's formula to find the area (in cm²) of a triangle with sides {a} cm, {b} cm and {c} cm.", area,
                     solution=f"s = {(a + b + c) // 2}; area = √(s(s − a)(s − b)(s − c)) = {area}.", difficulty="medium")


@chapter("MAT09-06")
def semi_perimeter(rng: random.Random):
    a, b, c = rng.randint(3, 20), rng.randint(3, 20), rng.randint(3, 20)
    if not (a + b > c and b + c > a and a + c > b):
        return None
    return mcq(rng, f"The semi-perimeter of a triangle with sides {a}, {b} and {c} cm is", F(a + b + c, 2), [a + b + c, F(a + b, 2), F(a + b + c, 3)], unit="cm", solution="s = (a + b + c)/2.", difficulty="easy")


@chapter("MAT09-06")
def equilateral_area(rng: random.Random):
    a = rng.randint(2, 20)
    return text_mcq(rng, f"The area of an equilateral triangle of side {a} cm is", f"{fmt(F(a * a, 4))}√3 cm²", [f"{fmt(F(a * a, 2))}√3 cm²", f"{a * a} cm²", f"{fmt(F(a * a, 4))} cm²"],
                    solution="Area = (√3/4)a².")


@chapter("MAT09-06")
def path_area(rng: random.Random):
    l, b, w = rng.randint(10, 40), rng.randint(10, 40), rng.randint(1, 3)
    return numerical(f"A garden {l} m × {b} m has a path {w} m wide all around it outside. Find the area of the path (in m²).", (l + 2 * w) * (b + 2 * w) - l * b,
                     solution="Outer rectangle area − garden area.", difficulty="medium")


@chapter("MAT09-07")
def experimental(rng: random.Random):
    n, h = rng.randint(20, 200), None
    h = rng.randint(1, n - 1)
    return mcq(rng, f"A coin is tossed {n} times and lands heads {h} times. The experimental probability of heads is", F(h, n), [F(n - h, n), F(1, 2) if F(h, n) != F(1, 2) else F(1, 3), F(h, n - h)],
               solution="Number of heads ÷ number of tosses.", difficulty="easy")


@chapter("MAT09-07")
def certain_impossible(rng: random.Random):
    ev, ans = rng.choice([("getting 7 on a single six-sided die", "0"), ("getting a number less than 7 on a die", "1"), ("the sun rising in the west tomorrow", "0"),
                          ("drawing a red ball from a bag of only red balls", "1"), ("getting a head or a tail when a coin is tossed", "1")])
    return text_mcq(rng, f"The probability of {ev} is", ans, [x for x in ["0", "1", "1/2", "1/6"] if x != ans], solution="Impossible events have probability 0, certain events 1.")


@chapter("MAT09-07")
def spinner(rng: random.Random):
    n = rng.choice([4, 5, 6, 8, 10, 12])
    k = rng.randint(1, n - 1)
    return mcq(rng, f"A spinner has {n} equal sectors, {k} of them blue. What is the chance of landing on blue?", F(k, n), [F(n - k, n), F(1, n), F(k, n - k) if n - k else F(1, 2)],
               solution="Favourable ÷ total equal sectors.", difficulty="easy")


@chapter("MAT09-07")
def expected_count(rng: random.Random):
    p = rng.choice([F(1, 2), F(1, 4), F(1, 5), F(1, 6), F(1, 10)])
    n = p.denominator * rng.randint(5, 50)
    return numerical(f"If the probability of an event is {fmt(p)}, about how many times should it happen in {n} trials?", int(p * n), solution="Expected count = probability × trials.", difficulty="medium")


@chapter("MAT09-08")
def ap_next(rng: random.Random):
    a, d = rng.randint(-20, 30), rng.choice([x for x in range(-9, 13) if x])
    seq = [a + i * d for i in range(4)]
    return numerical(f"Find the next term: {', '.join(map(str, seq))}, ...", a + 4 * d, solution=f"Common difference {d}.", difficulty="easy")


@chapter("MAT09-08")
def gp_next(rng: random.Random):
    a, r = rng.randint(1, 6), rng.choice([2, 3, -2, 5])
    seq = [a * r**i for i in range(4)]
    return numerical(f"Find the next term: {', '.join(map(str, seq))}, ...", a * r**4, solution=f"Each term is multiplied by {r}.", difficulty="easy")


@chapter("MAT09-08")
def nth9(rng: random.Random):
    a, d, n = rng.randint(1, 20), rng.randint(2, 9), rng.randint(10, 50)
    return mcq(rng, f"The sequence starts {a}, {a + d}, {a + 2 * d}, ... What is its {n}th term?", a + (n - 1) * d, [a + n * d, a * n, (n - 1) * d], solution="a + (n − 1)d.", difficulty="medium")


@chapter("MAT09-08")
def fib(rng: random.Random):
    a, b = rng.randint(1, 9), rng.randint(1, 9)
    seq = [a, b]
    for _ in range(4):
        seq.append(seq[-1] + seq[-2])
    return numerical(f"Each term is the sum of the two before it: {', '.join(map(str, seq[:5]))}, ... What comes next?", seq[5], solution="Add the previous two terms.", difficulty="easy")


@chapter("MAT09-09")
def converse(rng: random.Random):
    p, q = rng.choice([("a number is divisible by 4", "it is even"), ("a quadrilateral is a square", "its sides are equal"),
                       ("it is raining", "the ground is wet"), ("a triangle is equilateral", "its angles are equal"),
                       ("x = 3", "x² = 9"), ("a number ends in 0", "it is divisible by 5"), ("two angles are vertically opposite", "they are equal"),
                       ("a shape is a rectangle", "it has four right angles")])
    return text_mcq(rng, f"What is the converse of: 'If {p}, then {q}'?", f"If {q}, then {p}.",
                    [f"If {p}, then {q}.", f"If not {p}, then not {q}.", f"{p.capitalize()} only when {q}."], solution="Swap the hypothesis and the conclusion.")


@chapter("MAT09-09")
def counterexample(rng: random.Random):
    claim, ce, wrong = rng.choice([("Every prime number is odd.", "2", ["3", "5", "7"]), ("The square of a number is always bigger than the number.", "1/2", ["2", "3", "10"]),
                                   ("All multiples of 3 are odd.", "6", ["9", "15", "21"]), ("Every number ending in 5 is prime.", "15", ["5", "the number 2", "7"])])
    return text_mcq(rng, f"Which value is a counterexample to: '{claim}'?", ce, wrong, solution=f"{ce} makes the statement false.")


@chapter("MAT09-09")
def true_or_false(rng: random.Random):
    s, t = rng.choice([("The sum of the angles of a triangle is 180°.", "True"), ("Every rectangle is a square.", "False"), ("Every square is a rhombus.", "True"),
                       ("The product of two odd numbers is even.", "False"), ("√2 is a rational number.", "False"), ("0 is an even number.", "True"),
                       ("A number divisible by 6 is divisible by 3.", "True"), ("Every integer is a natural number.", "False")])
    return text_mcq(rng, f"Is this proposition true or false? '{s}'", t, ["False" if t == "True" else "True", "Neither", "Not a proposition"], solution="Check it against definitions.")


@chapter("MAT09-09")
def both_true(rng: random.Random):
    p, q, both = rng.choice([("a triangle has three equal sides", "it has three equal angles", "Yes"), ("a number is even", "it is divisible by 4", "No"),
                             ("x > 2", "x > 1", "No"), ("a quadrilateral is a parallelogram", "its opposite sides are equal", "Yes")])
    return text_mcq(rng, f"Are both 'If {p}, then {q}' and its converse true?", both, ["No" if both == "Yes" else "Yes", "Only the converse", "Neither is a proposition"],
                    solution="Test each direction separately.")


@chapter("MAT09-10")
def mean9(rng: random.Random):
    xs = [rng.randint(1, 100) for _ in range(rng.choice([5, 6, 8]))]
    m = F(sum(xs), len(xs))
    return mcq(rng, f"Find the mean of {', '.join(map(str, xs))}.", m, [m + 2, F(sum(xs), len(xs) - 1), sorted(xs)[len(xs) // 2]], solution="Sum ÷ count.", difficulty="easy")


@chapter("MAT09-10")
def median_even(rng: random.Random):
    xs = sorted(rng.sample(range(1, 100), 6))
    return mcq(rng, f"Find the median of {', '.join(map(str, rng.sample(xs, 6)))}.", F(xs[2] + xs[3], 2), [xs[2], xs[3], F(sum(xs), 6)], solution="Average of the two middle values.", difficulty="medium")


@chapter("MAT09-10")
def weighted_mean(rng: random.Random):
    xs = [rng.randint(1, 10) for _ in range(3)]
    fs = [rng.randint(1, 10) for _ in range(3)]
    m = F(sum(x * f for x, f in zip(xs, fs)), sum(fs))
    return mcq(rng, f"Marks {xs[0]}, {xs[1]}, {xs[2]} were scored by {fs[0]}, {fs[1]}, {fs[2]} students. Find the mean mark.", m, [F(sum(xs), 3), m + 1, F(sum(fs), 3)],
               solution="Σfx ÷ Σf.", difficulty="medium")


@chapter("MAT09-10")
def mode9(rng: random.Random):
    base = rng.sample(range(1, 50), 6)
    m = base[0]
    xs = base + [m, m]
    rng.shuffle(xs)
    return numerical(f"Find the mode of {', '.join(map(str, xs))}.", m, solution="The most frequent value.", difficulty="easy")


@chapter("MAT09-11")
def euclid_steps(rng: random.Random):
    a, b = rng.randint(50, 999), rng.randint(10, 300)
    if a <= b:
        a, b = b + 1, a
    return numerical(f"Use Euclid's algorithm (repeated division) to find the HCF of {a} and {b}.", gcd(a, b), solution="Divide, then divide the divisor by the remainder until it is 0.", difficulty="medium")


@chapter("MAT09-11")
def binary_search(rng: random.Random):
    k = rng.randint(3, 10)
    n = 2**k
    return numerical(f"A number from 1 to {n} is guessed by halving the range each time (yes/no 'higher or lower' questions). What is the most questions needed?", k,
                     solution=f"Each question halves the range: 2^{k} = {n}.", difficulty="medium")


@chapter("MAT09-11")
def flowchart(rng: random.Random):
    x, a, b = rng.randint(1, 20), rng.randint(2, 5), rng.randint(1, 20)
    return numerical(f"An algorithm: take x, multiply by {a}, then add {b}, then output. What is the output for x = {x}?", a * x + b, solution="Follow the steps in order.", difficulty="easy")


@chapter("MAT09-11")
def loop_count(rng: random.Random):
    s, e, step = rng.randint(1, 10), rng.randint(30, 100), rng.randint(2, 7)
    count = len(range(s, e + 1, step))
    return numerical(f"A loop starts at {s} and adds {step} each time while the value is at most {e}. How many times does it run?", count,
                     solution=f"Values {s}, {s + step}, ... up to {e}.", difficulty="medium")


@chapter("MAT09-12")
def midpoint_theorem(rng: random.Random):
    bc = rng.randint(4, 40)
    return mcq(rng, f"In △ABC, D and E are the mid-points of AB and AC. If BC = {bc} cm, then DE =", F(bc, 2), [bc, 2 * bc, F(bc, 3)], unit="cm", solution="The mid-point theorem: DE ∥ BC and DE = ½BC.", difficulty="easy")


@chapter("MAT09-12")
def parallelogram_opp(rng: random.Random):
    a = rng.randint(30, 150)
    return numerical(f"In parallelogram ABCD, ∠A = {a}°. Find ∠C (in degrees).", a, solution="Opposite angles of a parallelogram are equal.", difficulty="easy")


@chapter("MAT09-12")
def parallelogram_ratio(rng: random.Random):
    p, q = rng.randint(1, 8), rng.randint(1, 8)
    if p == q or (180 * p) % (p + q):
        return None
    return numerical(f"Two adjacent angles of a parallelogram are in the ratio {p} : {q}. Find the smaller angle (in degrees).", min(180 * p, 180 * q) // (p + q),
                     solution="Adjacent angles add to 180°.", difficulty="medium")


@chapter("MAT09-12")
def diag_bisect(rng: random.Random):
    d = rng.randint(4, 40)
    return mcq(rng, f"The diagonals of a parallelogram bisect each other. If one diagonal is {d} cm, the distance from a vertex on it to the intersection point is", F(d, 2), [d, 2 * d, F(d, 4)], unit="cm",
               solution="Bisect means cut into two equal halves.", difficulty="easy")


@chapter("MAT09-13")
def is_solution(rng: random.Random):
    a, b, c = rng.randint(1, 6), rng.randint(1, 6), rng.randint(-10, 20)
    x = rng.randint(-5, 5)
    if (c - a * x) % b:
        return None
    y = (c - a * x) // b
    good = f"({x}, {y})"
    bad = [f"({x}, {y + 1})", f"({x + 1}, {y})", f"({y}, {x})" if (y, x) != (x, y) and a * y + b * x != c else f"({x - 1}, {y + 1})"]
    return mcq(rng, f"Which point is a solution of {a}x + {b}y = {c}?", good, bad, solution="Substitute and check.", difficulty="easy")


@chapter("MAT09-13")
def y_for_x(rng: random.Random):
    a, b, c = rng.randint(1, 6), rng.randint(1, 6), rng.randint(-10, 30)
    x = rng.randint(-5, 8)
    if (c - a * x) % b:
        return None
    return numerical(f"On the line {a}x + {b}y = {c}, find y when x = {x}.", (c - a * x) // b, solution="Substitute x and solve for y.", difficulty="easy")


@chapter("MAT09-13")
def x_intercept(rng: random.Random):
    a, b = rng.randint(1, 9), rng.randint(1, 9)
    c = a * rng.randint(-6, 6)
    return numerical(f"Where does {a}x + {b}y = {c} cut the x-axis? Give the x-coordinate.", c // a, solution="Put y = 0.", difficulty="easy")


@chapter("MAT09-13")
def how_many_solutions(rng: random.Random):
    a, b = rng.randint(1, 9), rng.randint(1, 9)
    return text_mcq(rng, f"How many solutions does the equation {a}x + {b}y = {rng.randint(1, 30)} have?", "infinitely many", ["exactly one", "exactly two", "none"],
                    solution="A linear equation in two variables has infinitely many solutions (every point on its line).")


@chapter("MAT09-14")
def cube_tsa(rng: random.Random):
    a = rng.randint(2, 20)
    return numerical(f"Find the total surface area (in cm²) of a cube of edge {a} cm.", 6 * a * a, solution="TSA = 6a².", difficulty="easy")


@chapter("MAT09-14")
def cuboid_volume(rng: random.Random):
    l, b, h = rng.randint(2, 20), rng.randint(2, 20), rng.randint(2, 20)
    return mcq(rng, f"Find the volume of a cuboid {l} cm × {b} cm × {h} cm.", l * b * h, [2 * (l * b + b * h + h * l), l + b + h, l * b], unit="cm³", solution="V = lbh.", difficulty="easy")


@chapter("MAT09-14")
def cylinder_csa(rng: random.Random):
    r, h = rng.choice([7, 14, 21]), rng.randint(2, 20)
    return numerical(f"Find the curved surface area (in cm²) of a cylinder of radius {r} cm and height {h} cm. (π = 22/7)", 2 * 22 * r * h // 7,
                     solution="CSA = 2πrh.", difficulty="medium")


@chapter("MAT09-14")
def sphere_sa(rng: random.Random):
    r = rng.choice([7, 14, 21])
    return numerical(f"Find the surface area (in cm²) of a sphere of radius {r} cm. (π = 22/7)", 4 * 22 * r * r // 7, solution="SA = 4πr².", difficulty="medium")


@chapter("MAT09-14")
def cone_slant(rng: random.Random):
    r, h, l = rng.choice([(3, 4, 5), (5, 12, 13), (6, 8, 10), (8, 15, 17), (7, 24, 25)])
    return numerical(f"A cone has radius {r} cm and height {h} cm. Find its slant height (in cm).", l, solution="l = √(r² + h²).", difficulty="easy")


@chapter("MAT09-14")
def litres(rng: random.Random):
    l, b, h = rng.randint(1, 5), rng.randint(1, 5), rng.randint(1, 3)
    return numerical(f"A tank is {l} m × {b} m × {h} m. How many litres of water can it hold? (1 m³ = 1000 L)", l * b * h * 1000, solution="Volume in m³ × 1000.", difficulty="medium")


# ---------- extra variety for chapters with few natural templates ----------
@chapter("MAT06-09")
def order_to_angle(rng: random.Random):
    k = rng.choice([d for d in range(2, 61) if 360 % d == 0])
    return numerical(f"A figure has rotational symmetry of order {k}. What is the smallest angle of rotation (in degrees) that maps it onto itself?", 360 // k,
                     solution=f"360° ÷ {k} = {360 // k}°.", difficulty="medium")


@chapter("MAT06-09")
def angle_to_order(rng: random.Random):
    a = rng.choice([d for d in range(5, 181) if 360 % d == 0])
    return numerical(f"A shape looks the same after every turn of {a}°. What is its order of rotational symmetry?", 360 // a,
                     solution=f"360° ÷ {a}° = {360 // a}.", difficulty="medium")


@chapter("MAT06-09")
def shape_lines(rng: random.Random):
    shape, n = rng.choice([("a rectangle (not a square)", 2), ("a rhombus (not a square)", 2), ("an isosceles triangle (not equilateral)", 1),
                           ("a scalene triangle", 0), ("a parallelogram (not a rectangle or rhombus)", 0), ("a kite", 1), ("a semicircle", 1),
                           ("an isosceles trapezium", 1), ("the letter H", 2), ("the digit 8", 2)])
    return mcq(rng, f"How many lines of symmetry does {shape} have?", n, [x for x in range(0, 6) if x != n][:4], solution="Fold along possible lines and check.", difficulty="easy")


@chapter("MAT06-09")
def mirror_point(rng: random.Random):
    x = rng.randint(1, 20)
    m = rng.randint(x + 1, 40)
    return numerical(f"On a number line, a mirror stands at {m}. Where does the reflection of the point {x} appear?", 2 * m - x,
                     solution=f"The image is as far beyond the mirror as the point is before it: {m} + ({m} − {x}).", difficulty="medium")


@chapter("MAT07-14")
def exterior_regular(rng: random.Random):
    n = rng.choice([d for d in range(3, 73) if 360 % d == 0])
    return numerical(f"Each exterior angle of a regular polygon with {n} sides is how many degrees?", 360 // n, solution="Exterior angles add to 360°.", difficulty="medium")


@chapter("MAT07-14")
def sides_from_exterior(rng: random.Random):
    e = rng.choice([d for d in range(5, 121) if 360 % d == 0])
    return numerical(f"Each exterior angle of a regular polygon is {e}°. How many sides does it have?", 360 // e, solution=f"360 ÷ {e}.", difficulty="medium")


@chapter("MAT07-14")
def sides_from_interior(rng: random.Random):
    n = rng.choice([d for d in range(3, 73) if 360 % d == 0])
    i = 180 - 360 // n
    return numerical(f"Each interior angle of a regular polygon is {i}°. How many sides does it have?", n, solution=f"Exterior angle = 180° − {i}° = {360 // n}°; sides = 360 ÷ that.", difficulty="hard")


@chapter("MAT07-14")
def can_tile(rng: random.Random):
    n = rng.randint(3, 20)
    ang = F(180 * (n - 2), n)
    ok = (360 / ang).denominator == 1 if isinstance(360 / ang, F) else False
    return text_mcq(rng, f"Can regular {n}-sided polygons alone tile a floor with no gaps or overlaps?", "Yes" if ok else "No",
                    ["No" if ok else "Yes", "Only with squares added", "Only in a circle"], solution=f"Interior angle {fmt(ang)}°; it must divide 360° exactly.")


@chapter("MAT07-14")
def vertex_mix(rng: random.Random):
    combo = rng.choice([("two regular octagons and one square", 135 + 135 + 90), ("one regular hexagon and four equilateral triangles", 120 + 4 * 60),
                        ("two regular hexagons and two equilateral triangles", 2 * 120 + 2 * 60), ("two squares and three equilateral triangles", 2 * 90 + 3 * 60),
                        ("one regular dodecagon and two equilateral triangles", 150 + 60 + 60 - 0)])
    return numerical(f"What is the total angle (in degrees) at a vertex where {combo[0]} meet?", combo[1], solution="Add the interior angles.", difficulty="medium")


@chapter("MAT08-09")
def scaled_triple(rng: random.Random):
    a, b, c = rng.choice([(3, 4, 5), (5, 12, 13), (8, 15, 17), (7, 24, 25), (20, 21, 29), (9, 40, 41), (12, 35, 37), (11, 60, 61)])
    k = rng.randint(2, 12)
    ask = rng.choice(["hyp", "leg"])
    if ask == "hyp":
        return numerical(f"The legs of a right triangle are {a * k} m and {b * k} m. Find the hypotenuse (in m).", c * k, solution="c² = a² + b².", difficulty="easy")
    return numerical(f"A right triangle has hypotenuse {c * k} m and one leg {b * k} m. Find the other leg (in m).", a * k, solution="a² = c² − b².", difficulty="easy")


@chapter("MAT08-09")
def is_right_random(rng: random.Random):
    a, b, c = rng.randint(3, 30), rng.randint(3, 30), rng.randint(5, 45)
    ok = a * a + b * b == c * c
    if not ok and rng.random() < 0.5:
        a, b, c = rng.choice([(3, 4, 5), (6, 8, 10), (5, 12, 13), (9, 12, 15), (8, 15, 17)])
        ok = True
    return text_mcq(rng, f"Do sides {a}, {b} and {c} form a right-angled triangle?", "Yes" if ok else "No", ["No" if ok else "Yes", "Only if it is isosceles", "Cannot tell"],
                    solution=f"Check: {a}² + {b}² = {a * a + b * b}, {c}² = {c * c}.")


@chapter("MAT08-09")
def walk_distance(rng: random.Random):
    a, b, c = rng.choice([(3, 4, 5), (6, 8, 10), (5, 12, 13), (9, 12, 15), (8, 15, 17), (12, 16, 20), (15, 20, 25)])
    k = rng.randint(1, 5)
    d1, d2 = rng.choice([("east", "north"), ("west", "south"), ("north", "east"), ("south", "west")])
    return numerical(f"A girl walks {a * k} m {d1} and then {b * k} m {d2}. How far (in m) is she from her starting point?", c * k, solution="The path forms a right angle.", difficulty="easy")


@chapter("MAT08-09")
def rect_diagonal(rng: random.Random):
    a, b, c = rng.choice([(3, 4, 5), (6, 8, 10), (5, 12, 13), (9, 12, 15), (8, 15, 17), (20, 21, 29), (7, 24, 25)])
    k = rng.randint(1, 6)
    return numerical(f"A rectangle is {a * k} cm by {b * k} cm. Find the length of its diagonal (in cm).", c * k, solution="Diagonal² = length² + breadth².", difficulty="easy")


@chapter("MAT08-11")
def solid_vertices(rng: random.Random):
    n = rng.randint(3, 20)
    kind = rng.choice(["prism", "pyramid"])
    v = 2 * n if kind == "prism" else n + 1
    return numerical(f"How many vertices does a {kind} with a {n}-sided base have?", v, solution="A prism has 2n vertices; a pyramid has n + 1.", difficulty="medium")


@chapter("MAT08-11")
def euler_general(rng: random.Random):
    n = rng.randint(3, 25)
    kind = rng.choice(["prism", "pyramid"])
    f, v, e = (n + 2, 2 * n, 3 * n) if kind == "prism" else (n + 1, n + 1, 2 * n)
    return numerical(f"A {kind} has a base with {n} sides. Find F + V − E for it.", f + v - e, solution=f"F = {f}, V = {v}, E = {e}; Euler's formula gives 2.", difficulty="medium")


@chapter("MAT08-11")
def edges_from_fv(rng: random.Random):
    n = rng.randint(3, 25)
    kind = rng.choice(["prism", "pyramid"])
    f, v, e = (n + 2, 2 * n, 3 * n) if kind == "prism" else (n + 1, n + 1, 2 * n)
    return numerical(f"A polyhedron has {f} faces and {v} vertices. How many edges does it have?", e, solution="E = F + V − 2.", difficulty="medium")


@chapter("MAT09-09")
def divisibility_prop(rng: random.Random):
    a, b = rng.randint(2, 30), rng.randint(2, 15)
    if a == b:
        return None
    true = a % b == 0
    return text_mcq(rng, f"Is this proposition true? 'If a whole number is divisible by {a}, then it is divisible by {b}.'", "True" if true else "False",
                    ["False" if true else "True", "Neither true nor false", "True only for even numbers"],
                    solution=(f"{b} divides {a}, so every multiple of {a} is a multiple of {b}." if true else f"{a} itself is a counterexample: it is not divisible by {b}."))


@chapter("MAT09-09")
def converse_truth(rng: random.Random):
    a, b = rng.randint(2, 30), rng.randint(2, 15)
    if a == b or a % b:
        return None
    return text_mcq(rng, f"'If a number is divisible by {a}, then it is divisible by {b}' is true. Is its converse true?", "False",
                    ["True", "The converse is the same statement", "It cannot be decided"],
                    solution=f"Converse: 'divisible by {b} ⇒ divisible by {a}'. {b} itself is a counterexample.")


@chapter("MAT09-09")
def inequality_prop(rng: random.Random):
    a, b = rng.randint(-10, 20), rng.randint(-10, 20)
    if a == b:
        return None
    true = a >= b
    return text_mcq(rng, f"Is this proposition true for all real x? 'If x > {a}, then x > {b}.'", "True" if true else "False",
                    ["False" if true else "True", "Only for whole numbers", "Not a proposition"],
                    solution=(f"Any x above {a} is also above {b}." if true else f"x = {(a + b) / 2 if a < b else a + 1:g} is a counterexample."))


@chapter("MAT09-09")
def contrapositive(rng: random.Random):
    p, q = rng.choice([("it rains", "the road is wet"), ("a number is a multiple of 10", "it ends in 0"), ("a shape is a square", "it has four sides"),
                       ("x = 5", "x² = 25"), ("an animal is a dog", "it is a mammal"), ("a triangle is right-angled", "it has a 90° angle")])
    return text_mcq(rng, f"Which statement always has the same truth value as 'If {p}, then {q}'?", f"If not ({q}), then not ({p}).",
                    [f"If {q}, then {p}.", f"If not ({p}), then not ({q}).", f"{p.capitalize()} and {q}."], solution="A statement and its contrapositive are equivalent.")
