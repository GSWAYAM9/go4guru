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


FORMULAS = ["H2O", "CO2", "NaCl", "NH3", "CH4", "H2SO4", "HNO3", "CaCO3", "NaOH", "C6H12O6", "C12H22O11", "KMnO4",
            "Na2CO3", "CuSO4", "MgO", "HCl", "C2H5OH", "Ca(OH)2", "Al2O3", "Fe2O3", "SO2", "O3", "N2O5", "H2O2",
            "NaHCO3", "CaSO4", "K2SO4", "ZnCl2", "AgNO3", "P4O10"]
MASS = {"H": 1, "C": 12, "N": 14, "O": 16, "Na": 23, "Mg": 24, "Al": 27, "P": 31, "S": 32, "Cl": 35.5, "K": 39,
        "Ca": 40, "Mn": 55, "Fe": 56, "Cu": 63.5, "Zn": 65, "Ag": 108}


@chapter("SCI08-08")
def atoms_in_formula(rng: random.Random):
    from gen_sci10 import atoms, pretty
    f = rng.choice(FORMULAS)
    n = sum(atoms(f).values())
    return mcq(rng, f"How many atoms in total are there in one molecule (formula unit) of {pretty(f)}?", n,
               [n + 1, n - 1, n + 2, len(atoms(f))], solution=f"Add the atoms of each element: {dict(atoms(f))} → {n}.",
               difficulty="easy")


@chapter("SCI08-08")
def elements_in_formula(rng: random.Random):
    from gen_sci10 import atoms, pretty
    f = rng.choice(FORMULAS)
    n = len(atoms(f))
    return mcq(rng, f"How many different elements are present in {pretty(f)}?", n, [x for x in (1, 2, 3, 4, 5) if x != n],
               solution=f"Elements: {', '.join(atoms(f))}.", difficulty="easy")


@chapter("SCI08-08")
def element_atoms(rng: random.Random):
    from gen_sci10 import atoms, pretty
    f = rng.choice(FORMULAS)
    c = atoms(f)
    el = rng.choice(sorted(c))
    n = c[el]
    return mcq(rng, f"How many atoms of {el} are there in one unit of {pretty(f)}?", n, [n + 1, n + 2, max(n - 1, 0) or 3, 2 * n + 1],
               solution="Read the subscript (multiplied by any bracket subscript).", difficulty="easy")


@chapter("SCI08-08")
def molecular_mass(rng: random.Random):
    from gen_sci10 import atoms, pretty
    f = rng.choice(FORMULAS)
    m = sum(MASS[e] * n for e, n in atoms(f).items())
    return mcq(rng, f"What is the molecular (formula unit) mass of {pretty(f)}? (H 1, C 12, N 14, O 16, Na 23, Mg 24, Al 27, "
               "P 31, S 32, Cl 35.5, K 39, Ca 40, Mn 55, Fe 56, Cu 63.5, Zn 65, Ag 108)", m, [m + 16, m - 16 if m > 20 else m + 2, m + 12, m * 2],
               solution="Add the atomic masses of all atoms.", difficulty="medium", unit="u")


@chapter("SCI08-01")
def data_range(rng: random.Random):
    vals = rng.sample(range(18, 45), rng.choice([5, 6, 7]))
    r = max(vals) - min(vals)
    return numerical(f"A student recorded the maximum temperature (°C) on {len(vals)} days: {', '.join(map(str, vals))}. "
                     "What is the range of the data (in °C)?", r, solution="Range = highest − lowest.", difficulty="easy",
                     tolerance=0.01, unit="°C")


@chapter("SCI08-01")
def data_average(rng: random.Random):
    k = rng.choice([4, 5])
    vals = [rng.randint(10, 60) for _ in range(k)]
    avg = round(sum(vals) / k, 2)
    return numerical(f"In {k} trials, a plant grew {', '.join(map(str, vals))} mm in a week. What is the average growth per trial (in mm)?",
                     avg, solution="Average = sum ÷ number of trials.", difficulty="easy", tolerance=0.01, unit="mm")


@chapter("SCI08-01")
def data_median(rng: random.Random):
    vals = rng.sample(range(5, 60), rng.choice([5, 7]))
    med = sorted(vals)[len(vals) // 2]
    return numerical(f"The times (in s) taken by students to finish a task were {', '.join(map(str, vals))}. What is the median time (in s)?",
                     med, solution="Arrange in order and take the middle value.", difficulty="medium", tolerance=0.01, unit="s")


@chapter("SCI07-03")
def battery_voltage(rng: random.Random):
    v = rng.choice([1.5, 1.5, 2, 1.2])
    n = rng.randint(2, 8)
    return numerical(f"{n} cells of {v:g} V each are joined in series, positive to negative. What is the total voltage (in V)?",
                     n * v, solution=f"Voltages add in series: {n} × {v:g} = {n * v:g} V.", difficulty="easy", tolerance=0.01, unit="V")


@chapter("SCI07-03")
def cells_needed(rng: random.Random):
    v = rng.choice([1.5, 2])
    n = rng.randint(2, 8)
    return numerical(f"A toy needs {n * v:g} V. How many {v:g} V cells must be joined in series?", n,
                     solution=f"{n * v:g} ÷ {v:g} = {n}.", difficulty="easy", tolerance=0.01)


@chapter("SCI07-07")
def c_to_k(rng: random.Random):
    c = rng.choice([-40, -20, -10, 0, 15, 25, 37, 50, 80, 100, 120])
    if rng.random() < 0.5:
        return numerical(f"A temperature of {c} °C is how many kelvin?", c + 273,
                         solution="K = °C + 273.", difficulty="easy", tolerance=0.01, unit="K")
    return numerical(f"A temperature of {c + 273} K is how many degrees Celsius?", c,
                     solution="°C = K − 273.", difficulty="easy", tolerance=0.01, unit="°C")


@chapter("SCI07-07")
def c_to_f(rng: random.Random):
    c = rng.choice([-40, -10, 0, 10, 20, 25, 30, 35, 37, 40, 50, 100])
    f = c * 9 / 5 + 32
    if rng.random() < 0.5:
        return numerical(f"Convert {c} °C to degrees Fahrenheit.", f, solution="°F = °C × 9/5 + 32.", difficulty="medium",
                         tolerance=0.01, unit="°F")
    return numerical(f"Convert {f:g} °F to degrees Celsius.", c, solution="°C = (°F − 32) × 5/9.", difficulty="medium",
                     tolerance=0.01, unit="°C")


@chapter("SCI07-07")
def temp_change(rng: random.Random):
    a = rng.randint(10, 40)
    b = rng.randint(a + 5, 95)
    return numerical(f"Water at {a} °C is heated to {b} °C. By how many kelvin does its temperature rise?", b - a,
                     solution="A change of 1 °C equals a change of 1 K.", difficulty="medium", tolerance=0.01, unit="K")


@chapter("SCI07-11")
def mirror_distance(rng: random.Random):
    d = rng.choice([0.5, 1, 1.5, 2, 2.5, 3, 4, 5])
    if rng.random() < 0.5:
        return numerical(f"A girl stands {d:g} m in front of a plane mirror. How far is her image from her (in m)?", 2 * d,
                         solution="The image is as far behind the mirror as she is in front.", difficulty="easy", tolerance=0.01, unit="m")
    return numerical(f"A boy stands {d:g} m in front of a plane mirror. How far behind the mirror is his image (in m)?", d,
                     solution="Image distance = object distance for a plane mirror.", difficulty="easy", tolerance=0.01, unit="m")


@chapter("SCI07-11")
def mirror_walk(rng: random.Random):
    d = rng.choice([2, 3, 4, 5, 6])
    m = rng.choice([0.5, 1, 1.5])
    new = 2 * (d - m)
    return numerical(f"A person {d} m from a plane mirror walks {m:g} m towards it. What is the new distance between the person and the image (in m)?",
                     new, solution=f"New object distance {d - m:g} m; image is the same distance behind: 2 × {d - m:g} = {new:g} m.",
                     difficulty="medium", tolerance=0.01, unit="m")


@chapter("SCI07-11")
def inclined_mirrors(rng: random.Random):
    a = rng.choice([30, 36, 40, 45, 60, 72, 90, 120])
    n = 360 // a - 1
    return mcq(rng, f"Two plane mirrors are placed at {a}° to each other. How many images of an object between them are formed?",
               n, [n + 1, n - 1 if n > 1 else n + 2, 360 // a, n + 2], solution=f"Number of images = 360/{a} − 1 = {n}.",
               difficulty="medium")


PLANETS = ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune"]
ORD = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"]


@chapter("SCI06-12")
def planet_order(rng: random.Random):
    from gen_sci10 import text_mcq
    i = rng.randrange(8)
    if rng.random() < 0.5:
        return text_mcq(rng, f"Counting outwards from the Sun, which is the {ORD[i]} planet?", PLANETS[i],
                        [p for p in PLANETS if p != PLANETS[i]], solution="Order: " + ", ".join(PLANETS) + ".", difficulty="easy")
    return text_mcq(rng, f"What is the position of {PLANETS[i]} counting outwards from the Sun?", ORD[i],
                    [o for o in ORD if o != ORD[i]], solution="Order: " + ", ".join(PLANETS) + ".", difficulty="easy")


@chapter("SCI06-12")
def planet_between(rng: random.Random):
    from gen_sci10 import text_mcq
    i = rng.randrange(1, 7)
    return text_mcq(rng, f"Which planet lies between {PLANETS[i - 1]} and {PLANETS[i + 1]}?", PLANETS[i],
                    [p for p in PLANETS if p != PLANETS[i]], solution="Order: " + ", ".join(PLANETS) + ".", difficulty="easy")


@chapter("SCI06-06")
def float_or_sink(rng: random.Random):
    from gen_sci10 import text_mcq
    mass = rng.choice([20, 30, 45, 60, 80, 90, 120, 150, 200])
    vol = rng.choice([25, 40, 50, 75, 100, 150, 250])
    d = mass / vol
    if abs(d - 1) < 1e-9:
        return None
    right = "It will float" if d < 1 else "It will sink"
    return text_mcq(rng, f"A solid block has a mass of {mass} g and a volume of {vol} cm³. What happens when it is put in water (density 1 g/cm³)?",
                    right, ["It will float", "It will sink", "It will dissolve", "It will stay exactly halfway forever"],
                    solution=f"Density = {mass}/{vol} = {d:.2f} g/cm³, which is {'less' if d < 1 else 'more'} than water.",
                    difficulty="medium")


@chapter("SCI06-06")
def density_calc(rng: random.Random):
    vol = rng.choice([2, 4, 5, 8, 10, 20, 25])
    d = rng.choice([0.5, 0.8, 1.5, 2.7, 7.8, 11.3, 19.3])
    return numerical(f"A piece of material of volume {vol} cm³ has a mass of {vol * d:g} g. What is its density (in g/cm³)?", d,
                     solution="Density = mass ÷ volume.", difficulty="medium", tolerance=0.01, unit="g/cm³")
