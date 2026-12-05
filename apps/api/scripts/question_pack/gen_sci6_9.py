"""Computed templates for Classes 8–9 Science chapters without number work elsewhere (ADR-023)."""

from __future__ import annotations

import random

from gen_core import chapter, mcq, numerical

CONVERSIONS = [  # (from unit, to unit, factor, quantity)
    ("km", "m", 1000, "length"), ("m", "cm", 100, "length"), ("cm", "mm", 10, "length"),
    ("kg", "g", 1000, "mass"), ("g", "mg", 1000, "mass"), ("L", "mL", 1000, "volume"),
    ("h", "min", 60, "time"), ("min", "s", 60, "time"), ("s", "ms", 1000, "time"),
]


@chapter("SCI09-01")
def unit_convert(rng: random.Random):
    a, b, f, _q = rng.choice(CONVERSIONS)
    x = rng.choice([0.25, 0.5, 1.5, 2, 2.5, 3.2, 4, 7.5, 12, 0.05, 0.8])
    if rng.random() < 0.5:
        return numerical(f"Convert {x:g} {a} into {b}.", x * f, solution=f"1 {a} = {f} {b}, so {x:g} × {f} = {x * f:g} {b}.",
                         difficulty="easy", tolerance=1e-6, unit=b)
    y = x * f
    return numerical(f"Convert {y:g} {b} into {a}.", x, solution=f"Divide by {f}: {y:g} ÷ {f} = {x:g} {a}.",
                     difficulty="easy", tolerance=1e-6, unit=a)


@chapter("SCI09-01")
def mean_reading(rng: random.Random):
    vals = [round(rng.uniform(10, 30), 1) for _ in range(rng.choice([3, 4, 5]))]
    m = round(sum(vals) / len(vals), 2)
    return numerical(f"A student measures a length {len(vals)} times: {', '.join(f'{v:g}' for v in vals)} cm. What is the mean value (in cm)?",
                     m, solution="Add the readings and divide by the number of readings.", difficulty="easy", tolerance=0.01, unit="cm")


@chapter("SCI09-01")
def least_count(rng: random.Random):
    mm = 1
    n = rng.choice([10, 20, 50])
    lc = mm / n
    return mcq(rng, f"A vernier scale has {n} divisions that match {n - 1} main-scale divisions of {mm:g} mm each. What is its least count?",
               lc, [mm, lc * 10, lc / 10, mm / (n - 1)], solution=f"Least count = 1 MSD − 1 VSD = {mm:g}/{n} = {lc:g} mm.",
               difficulty="hard", unit="mm")


@chapter("SCI09-05")
def mass_percent(rng: random.Random):
    solute = rng.choice([5, 10, 12, 15, 20, 25, 30, 40])
    water = rng.choice([60, 80, 85, 90, 100, 150, 160, 200])
    p = round(100 * solute / (solute + water), 2)
    return numerical(f"{solute} g of common salt is dissolved in {water} g of water. What is the mass percentage of salt in the solution?",
                     p, solution=f"{solute} / ({solute} + {water}) × 100 = {p}%.", difficulty="medium", tolerance=0.01, unit="%")


@chapter("SCI09-05")
def solubility_scale(rng: random.Random):
    s = rng.choice([36, 32, 21, 62, 37, 114])
    w = rng.choice([50, 200, 250, 25, 300])
    ans = s * w / 100
    return numerical(f"At a certain temperature, {s} g of a salt dissolves in 100 g of water to make a saturated solution. "
                     f"How much salt (in g) can dissolve in {w} g of water at the same temperature?", ans,
                     solution=f"{s} × {w}/100 = {ans:g} g.", difficulty="medium", tolerance=0.01, unit="g")


@chapter("SCI09-05")
def solute_needed(rng: random.Random):
    pct = rng.choice([2, 4, 5, 8, 10, 15, 20, 25])
    total = rng.choice([100, 200, 250, 400, 500])
    ans = pct * total / 100
    return numerical(f"How many grams of sugar are needed to make {total} g of a {pct}% (by mass) sugar solution?", ans,
                     solution=f"{pct}% of {total} g = {ans:g} g.", difficulty="easy", tolerance=0.01, unit="g")


@chapter("SCI08-09")
def concentration_mv(rng: random.Random):
    solute = rng.choice([2, 5, 8, 10, 15, 20, 25])
    vol = rng.choice([50, 100, 200, 250, 500])
    p = round(100 * solute / vol, 2)
    return numerical(f"A student dissolves {solute} g of sugar and makes the solution up to {vol} mL. What is its concentration in g per 100 mL?",
                     p, solution=f"{solute}/{vol} × 100 = {p:g} g per 100 mL.", difficulty="medium", tolerance=0.01)


@chapter("SCI08-09")
def concentration_compare(rng: random.Random):
    a = (rng.choice([5, 10, 15, 20]), rng.choice([50, 100, 200]))
    b = (rng.choice([5, 10, 15, 20]), rng.choice([50, 100, 200]))
    ca, cb = a[0] / a[1], b[0] / b[1]
    if ca == cb:
        return None
    right = "Solution A" if ca > cb else "Solution B"
    from gen_sci10 import text_mcq  # computed answer, counted as generated
    return text_mcq(rng, f"Solution A has {a[0]} g of salt in {a[1]} mL of solution; solution B has {b[0]} g in {b[1]} mL. Which is more concentrated?",
                    right, ["Solution A", "Solution B", "Both are equally concentrated", "Cannot be compared"],
                    solution=f"A: {ca * 100:g} g per 100 mL; B: {cb * 100:g} g per 100 mL.", difficulty="medium")


@chapter("SCI08-09")
def dilution_water(rng: random.Random):
    solute = rng.choice([10, 20, 25, 30, 40])
    pct = rng.choice([2, 4, 5, 10])
    total = solute * 100 / pct
    water = total - solute
    return numerical(f"How much water (in g) must be added to {solute} g of salt to make a {pct}% (by mass) salt solution?", water,
                     solution=f"Total mass = {solute} × 100/{pct} = {total:g} g; water = {water:g} g.", difficulty="hard",
                     tolerance=0.01, unit="g")


@chapter("SCI08-11")
def longitude_time(rng: random.Random):
    d = rng.choice([1, 5, 10, 15, 22.5, 30, 45, 60, 75, 82.5, 90])
    m = d * 4
    return numerical(f"Two places differ in longitude by {d:g}°. What is the difference in their local times (in minutes)?", m,
                     solution="The Earth turns 360° in 24 h, i.e. 1° in 4 minutes.", difficulty="medium", tolerance=0.01, unit="min")


@chapter("SCI08-11")
def local_time(rng: random.Random):
    d = rng.choice([15, 30, 45, 60, 75, 90])
    east = rng.choice([True, False])
    h = d // 15
    where = "east" if east else "west"
    ans = 12 + h if east else 12 - h
    from gen_sci10 import text_mcq  # computed answer, counted as generated
    t = lambda x: f"{x:02d}:00"  # noqa: E731
    return text_mcq(rng, f"When it is 12:00 noon at Greenwich (0°), what is the local time at a place {d}° {where}?",
                    t(ans), [t(12 - h if east else 12 + h), t(12), t(ans + 1), t(ans - 1)],
                    solution=f"Every 15° is 1 hour; places to the east are ahead. {d}° {where} → {'+' if east else '−'}{h} h.",
                    difficulty="medium")


@chapter("SCI08-11")
def day_to_degrees(rng: random.Random):
    h = rng.choice([1, 2, 3, 4, 6, 8, 12])
    return numerical(f"Through how many degrees does the Earth rotate in {h} hour(s)?", 15 * h,
                     solution="360° in 24 h, so 15° per hour.", difficulty="easy", tolerance=0.01, unit="°")
