"""Physics / Chemistry / Science numerical templates (answers computed). g = 10 m/s² unless stated."""

from __future__ import annotations

import math
import random
from fractions import Fraction as F

from gen_core import chapter, fmt, mcq, numerical, text_mcq

ELEMENTS = [  # (symbol, name, Z, mass number of common isotope)
    ("H", "hydrogen", 1, 1), ("He", "helium", 2, 4), ("Li", "lithium", 3, 7), ("Be", "beryllium", 4, 9), ("B", "boron", 5, 11),
    ("C", "carbon", 6, 12), ("N", "nitrogen", 7, 14), ("O", "oxygen", 8, 16), ("F", "fluorine", 9, 19), ("Ne", "neon", 10, 20),
    ("Na", "sodium", 11, 23), ("Mg", "magnesium", 12, 24), ("Al", "aluminium", 13, 27), ("Si", "silicon", 14, 28), ("P", "phosphorus", 15, 31),
    ("S", "sulphur", 16, 32), ("Cl", "chlorine", 17, 35), ("Ar", "argon", 18, 40), ("K", "potassium", 19, 39), ("Ca", "calcium", 20, 40),
]
MOLAR = {"H2O": 18, "CO2": 44, "NaCl": 58.5, "CaCO3": 100, "NH3": 17, "CH4": 16, "O2": 32, "N2": 28, "H2SO4": 98, "NaOH": 40,
         "HCl": 36.5, "C6H12O6": 180, "KOH": 56, "HNO3": 63, "MgO": 40, "H2": 2}


def shells(z: int) -> list[int]:
    out, left = [], z
    for cap in (2, 8, 8, 2):
        take = min(cap, left)
        out.append(take)
        left -= take
        if left == 0:
            break
    return out


# ============ Classes 6-8 Science ============
@chapter("SCI06-05")
def length_convert(rng: random.Random):
    v = rng.randint(1, 999)
    a, b, f = rng.choice([("m", "cm", 100), ("km", "m", 1000), ("cm", "mm", 10), ("m", "mm", 1000)])
    return numerical(f"Convert {v} {a} to {b}.", v * f, solution=f"1 {a} = {f} {b}.", difficulty="easy")


@chapter("SCI06-05")
def handspan(rng: random.Random):
    span, n = rng.randint(15, 22), rng.randint(3, 12)
    return numerical(f"A table is {n} handspans long. If one handspan is {span} cm, how long is the table (in cm)?", span * n, solution=f"{n} × {span}.", difficulty="easy")


@chapter("SCI06-05")
def scale_reading(rng: random.Random):
    a = round(rng.uniform(0.5, 10), 1)
    b = round(a + rng.uniform(2, 15), 1)
    return numerical(f"An object's ends are at the {a} cm and {b} cm marks of a scale. What is its length (in cm)?", round(b - a, 1),
                     solution="Subtract the starting mark from the end mark (this avoids errors from a worn zero edge).", difficulty="easy", tolerance=0.01)


@chapter("SCI06-05")
def motion_type(rng: random.Random):
    ex, kind = rng.choice([("a ball rolling on a straight road", "linear"), ("the blades of a rotating fan", "circular"), ("a swinging pendulum", "periodic"),
                           ("a child on a swing", "periodic"), ("a stone tied to a string whirled around", "circular"), ("a car on a straight highway", "linear"),
                           ("the hands of a clock", "circular"), ("a marching soldier", "linear"), ("a vibrating guitar string", "periodic")])
    return text_mcq(rng, f"What type of motion is shown by {ex}?", f"{kind} motion", [f"{k} motion" for k in ["linear", "circular", "periodic", "no"] if k != kind],
                    solution=f"This is {kind} motion.")


@chapter("SCI06-07")
def c_to_k(rng: random.Random):
    c = rng.randint(-50, 120)
    return numerical(f"Convert {c} °C to kelvin.", c + 273, solution="K = °C + 273.", difficulty="easy")


@chapter("SCI06-07")
def k_to_c(rng: random.Random):
    k = rng.randint(200, 400)
    return numerical(f"Convert {k} K to degrees Celsius.", k - 273, solution="°C = K − 273.", difficulty="easy")


@chapter("SCI06-07")
def c_to_f(rng: random.Random):
    c = rng.choice(range(-40, 105, 5))
    return numerical(f"Convert {c} °C to °F.", c * 9 / 5 + 32, solution="°F = (9/5)°C + 32.", difficulty="medium", tolerance=0.01)


@chapter("SCI06-07")
def fever(rng: random.Random):
    t = round(rng.uniform(35.0, 41.0), 1)
    state = "fever" if t > 37.5 else "normal" if t >= 36.1 else "below normal"
    return text_mcq(rng, f"A clinical thermometer reads {t} °C. The body temperature is", state, [s for s in ["fever", "normal", "below normal", "boiling point of water"] if s != state],
                    solution="Normal body temperature is about 37 °C.")


@chapter("SCI07-08")
def speed7(rng: random.Random):
    s, t = rng.randint(2, 8), rng.randint(5, 60)  # a realistic cycling speed (7–29 km/h)
    return numerical(f"A cyclist covers {s * t} m in {t} s at a steady speed. Find the speed (in m/s).", s, solution="Speed = distance ÷ time.", difficulty="easy")


@chapter("SCI07-08")
def distance7(rng: random.Random):
    s, t = rng.randint(20, 90), rng.randint(1, 8)
    return numerical(f"A bus travels at {s} km/h for {t} hour{'' if t == 1 else 's'}. How far does it go (in km)?", s * t, solution="Distance = speed × time.", difficulty="easy")


@chapter("SCI07-08")
def pendulum_period(rng: random.Random):
    n, t = rng.randint(10, 40), rng.randint(10, 80)
    return numerical(f"A pendulum completes {n} oscillations in {t} s. Find its time period (in s).", t / n, solution="Period = total time ÷ oscillations.", difficulty="easy", tolerance=0.01)


@chapter("SCI07-08")
def kmh_ms(rng: random.Random):
    v = rng.choice(range(18, 181, 18))
    return numerical(f"Convert {v} km/h to m/s.", v * 5 / 18, solution="Multiply by 5/18.", difficulty="medium", tolerance=0.01)


@chapter("SCI07-08")
def time_units(rng: random.Random):
    h, m = rng.randint(1, 12), rng.randint(0, 59)
    return numerical(f"How many seconds are there in {h} h {m} min?", h * 3600 + m * 60, solution="1 h = 3600 s, 1 min = 60 s.", difficulty="easy")


@chapter("SCI07-03")
def cells_series(rng: random.Random):
    n, v = rng.randint(2, 6), rng.choice([1.5, 2, 3])
    return numerical(f"{n} cells of {v} V each are joined in series. What is the total voltage (in V)?", n * v, solution="In series, voltages add.", difficulty="easy", tolerance=0.01)


@chapter("SCI07-03")
def circuit_state(rng: random.Random):
    st = rng.choice(["the switch is open", "the switch is closed and the bulb is good", "the bulb filament is broken", "a wire is loose", "the cell is dead"])
    lit = st == "the switch is closed and the bulb is good"
    return text_mcq(rng, f"In a simple circuit, {st}. Will the bulb glow?", "Yes" if lit else "No", ["No" if lit else "Yes", "Only for a moment", "It will glow more brightly"],
                    solution="Current flows only in a complete (closed) circuit with working parts.")


@chapter("SCI08-06")
def pressure(rng: random.Random):
    f, a = rng.randint(10, 1000), rng.choice([0.5, 1, 2, 4, 5, 10, 0.25])
    return numerical(f"A force of {f} N acts on an area of {a} m². Find the pressure (in Pa).", f / a, solution="P = F/A.", difficulty="easy", tolerance=0.01)


@chapter("SCI08-06")
def pressure_compare(rng: random.Random):
    w = rng.randint(100, 900)
    a1, a2 = rng.sample([0.01, 0.02, 0.05, 0.1, 0.2], 2)
    return mcq(rng, f"A box of weight {w} N rests first on a face of area {a1} m² and then on a face of area {a2} m². The pressures are in the ratio",
               f"{fmt(F(a2).limit_denominator(100) / F(a1).limit_denominator(100))} : 1", ["1 : 1", f"{fmt(F(a1).limit_denominator(100) / F(a2).limit_denominator(100))} : 1", "2 : 1"],
               solution="Pressure is inversely proportional to area for the same force.", difficulty="medium")


@chapter("SCI08-05")
def net_force(rng: random.Random):
    a, b = rng.randint(5, 100), rng.randint(5, 100)
    same = rng.random() < 0.5
    return numerical(f"Two forces of {a} N and {b} N act on a box {'in the same direction' if same else 'in opposite directions'}. What is the size of the net force (in N)?",
                     a + b if same else abs(a - b), solution="Add forces in the same direction; subtract opposite ones.", difficulty="easy")


@chapter("SCI08-05")
def force_kind(rng: random.Random):
    ex, kind = rng.choice([("a magnet pulling an iron nail", "magnetic force"), ("a comb rubbed on hair attracting bits of paper", "electrostatic force"),
                           ("an apple falling from a tree", "gravitational force"), ("a ball slowing down on grass", "friction"), ("lifting a bucket by hand", "muscular force"),
                           ("a balloon stuck to a wall after rubbing", "electrostatic force"), ("a book resting on a table being pulled down", "gravitational force")])
    return text_mcq(rng, f"Which force acts in {ex}?", kind, [k for k in ["magnetic force", "electrostatic force", "gravitational force", "friction", "muscular force"] if k != kind],
                    solution=f"This is {kind}.")


@chapter("SCI08-10")
def plane_mirror(rng: random.Random):
    d = rng.randint(1, 20)
    return numerical(f"A person stands {d} m in front of a plane mirror. How far (in m) is the person from their image?", 2 * d, solution="The image is as far behind the mirror as the object is in front.", difficulty="easy")


@chapter("SCI08-10")
def mirror_lens_type(rng: random.Random):
    use, ans = rng.choice([("rear-view mirror of a vehicle", "convex mirror"), ("dentist's mirror", "concave mirror"), ("magnifying glass", "convex lens"),
                           ("torch reflector", "concave mirror"), ("lens to correct short-sightedness", "concave lens"), ("shaving mirror", "concave mirror"),
                           ("security mirror at a shop corner", "convex mirror")])
    return text_mcq(rng, f"Which is used as a {use}?", ans, [x for x in ["convex mirror", "concave mirror", "convex lens", "concave lens", "plane mirror"] if x != ans], solution=f"A {ans} suits this use.")


@chapter("SCI08-04")
def heat_energy(rng: random.Random):
    i, r, t = rng.randint(1, 5), rng.randint(2, 50), rng.randint(10, 120)
    return numerical(f"A current of {i} A flows through a {r} Ω heater for {t} s. How much heat is produced (in J)?", i * i * r * t, solution="H = I²Rt.", difficulty="medium")


# ============ Class 9 Science ============
@chapter("SCI09-04")
def avg_speed(rng: random.Random):
    d1, d2, t1, t2 = rng.randint(10, 200), rng.randint(10, 200), rng.randint(1, 10), rng.randint(1, 10)
    return numerical(f"A car travels {d1} km in {t1} h and then {d2} km in {t2} h. Find its average speed (in km/h).", (d1 + d2) / (t1 + t2),
                     solution="Total distance ÷ total time.", difficulty="medium", tolerance=0.01)


@chapter("SCI09-04")
def acceleration(rng: random.Random):
    u, a, t = rng.randint(0, 20), rng.randint(1, 6), rng.randint(2, 15)
    return numerical(f"A body starts at {u} m/s and reaches {u + a * t} m/s in {t} s. Find its acceleration (in m/s²).", a, solution="a = (v − u)/t.", difficulty="easy")


@chapter("SCI09-04")
def eq_motion(rng: random.Random):
    u, a, t = rng.randint(0, 15), rng.randint(1, 5), rng.randint(2, 10)
    return numerical(f"A car starts at {u} m/s and accelerates uniformly at {a} m/s² for {t} s. How far does it go (in m)?", u * t + a * t * t / 2,
                     solution="s = ut + ½at².", difficulty="medium", tolerance=0.01)


@chapter("SCI09-04")
def displacement_vs_distance(rng: random.Random):
    r = rng.choice([7, 14, 21, 35])
    return mcq(rng, f"An athlete runs one full lap of a circular track of radius {r} m. What is the displacement at the end?", 0, [2 * r, F(44 * r, 7), r], unit="m",
               solution="Back at the start, so displacement is zero (distance is the circumference).", difficulty="medium")


@chapter("SCI09-06")
def f_ma(rng: random.Random):
    m, a = rng.randint(1, 50), rng.randint(1, 10)
    return numerical(f"What force (in N) gives a {m} kg body an acceleration of {a} m/s²?", m * a, solution="F = ma.", difficulty="easy")


@chapter("SCI09-06")
def momentum(rng: random.Random):
    m, v = rng.randint(1, 100), rng.randint(1, 30)
    return numerical(f"Find the momentum (in kg m/s) of a {m} kg object moving at {v} m/s.", m * v, solution="p = mv.", difficulty="easy")


@chapter("SCI09-06")
def recoil(rng: random.Random):
    mb, vb, mg = rng.choice([0.01, 0.02, 0.05]), rng.choice([200, 300, 400, 500]), rng.choice([2, 4, 5])
    return numerical(f"A {mb} kg bullet is fired at {vb} m/s from a {mg} kg gun. Find the gun's recoil speed (in m/s).", mb * vb / mg,
                     solution="Momentum is conserved: m₁v₁ = m₂v₂.", difficulty="medium", tolerance=0.01)


@chapter("SCI09-06")
def inertia_more(rng: random.Random):
    a, b = rng.sample([("a cricket ball", 0.16), ("a football", 0.45), ("a truck", 8000), ("a bicycle", 15), ("a car", 1200), ("a stone", 2), ("a feather", 0.001)], 2)
    more = a if a[1] > b[1] else b
    return text_mcq(rng, f"Which has more inertia: {a[0]} or {b[0]}?", more[0], [a[0] if more is b else b[0], "both have equal inertia", "neither has inertia"],
                    solution="Inertia depends on mass.")


@chapter("SCI09-07")
def work9(rng: random.Random):
    f, d = rng.randint(5, 200), rng.randint(1, 50)
    return numerical(f"A force of {f} N moves an object {d} m in its own direction. Find the work done (in J).", f * d, solution="W = Fs.", difficulty="easy")


@chapter("SCI09-07")
def ke9(rng: random.Random):
    m, v = rng.randint(1, 20), rng.randint(1, 20)
    return numerical(f"Find the kinetic energy (in J) of a {m} kg mass moving at {v} m/s.", m * v * v / 2, solution="KE = ½mv².", difficulty="easy", tolerance=0.01)


@chapter("SCI09-07")
def pe9(rng: random.Random):
    m, h = rng.randint(1, 50), rng.randint(1, 30)
    return numerical(f"Find the potential energy (in J) of a {m} kg mass at a height of {h} m (g = 10 m/s²).", m * 10 * h, solution="PE = mgh.", difficulty="easy")


@chapter("SCI09-07")
def power9(rng: random.Random):
    w, t = rng.randint(100, 5000), rng.choice([2, 4, 5, 10, 20, 25, 50])
    return numerical(f"A machine does {w} J of work in {t} s. Find its power (in W).", w / t, solution="P = W/t.", difficulty="easy", tolerance=0.01)


@chapter("SCI09-07")
def mech_advantage(rng: random.Random):
    load, effort = rng.randint(100, 1000), rng.randint(20, 200)
    return numerical(f"A lever lifts a load of {load} N with an effort of {effort} N. Find its mechanical advantage.", load / effort,
                     solution="MA = load ÷ effort.", difficulty="medium", tolerance=0.01)


@chapter("SCI09-08")
def neutrons(rng: random.Random):
    _sym, name, z, a = rng.choice(ELEMENTS[1:])
    return numerical(f"An atom of {name} has atomic number {z} and mass number {a}. How many neutrons does it have?", a - z, solution="Neutrons = A − Z.", difficulty="easy")


@chapter("SCI09-08")
def electron_shells(rng: random.Random):
    _sym, name, z, _a = rng.choice(ELEMENTS)
    conf = ", ".join(map(str, shells(z)))
    wrong = {", ".join(map(str, s)) for s in ([z], shells(z)[::-1], shells(z + 1), shells(max(1, z - 1)))} - {conf}
    if len(wrong) < 3:
        return None
    return text_mcq(rng, f"The electronic configuration (K, L, M, N) of {name} (Z = {z}) is", conf, sorted(wrong), solution="Fill 2, 8, 8, ... electrons shell by shell.")


@chapter("SCI09-08")
def valence(rng: random.Random):
    _sym, name, z, _a = rng.choice(ELEMENTS)
    v = shells(z)[-1]
    val = v if v <= 4 else 8 - v
    if z == 2:
        val = 0
    return numerical(f"What is the valency of {name} (Z = {z})?", val, solution="Valence electrons if ≤ 4, otherwise 8 minus them (0 for full shells).", difficulty="medium")


@chapter("SCI09-08")
def protons_ion(rng: random.Random):
    sym, _name, z, _a = rng.choice(ELEMENTS[2:])
    # Only ions these elements really form.
    common = {3: 1, 4: 2, 11: 1, 12: 2, 13: 3, 19: 1, 20: 2, 7: -3, 8: -2, 9: -1, 15: -3, 16: -2, 17: -1}
    if z not in common:
        return None
    charge = common[z]
    return numerical(f"How many electrons does the ion {sym}{'' if abs(charge) == 1 else abs(charge)}{'+' if charge > 0 else '−'} have? (Z = {z})", z - charge,
                     solution="A positive ion has lost electrons; a negative ion has gained them.", difficulty="medium")


@chapter("SCI09-09")
def molar_mass(rng: random.Random):
    f, m = rng.choice(list(MOLAR.items()))
    return numerical(f"Find the molar mass of {f} (H = 1, C = 12, N = 14, O = 16, Na = 23, Mg = 24, S = 32, Cl = 35.5, K = 39, Ca = 40) in g/mol.", m,
                     solution="Add the atomic masses.", difficulty="medium", tolerance=0.01)


@chapter("SCI09-09")
def moles_from_mass(rng: random.Random):
    f, m = rng.choice([(k, v) for k, v in MOLAR.items() if float(v).is_integer()])
    n = rng.choice([0.5, 1, 2, 3, 0.25, 4])
    return numerical(f"How many moles are there in {m * n:g} g of {f} (molar mass {m} g/mol)?", n, solution="n = mass ÷ molar mass.", difficulty="easy", tolerance=0.001)


@chapter("SCI09-09")
def particles(rng: random.Random):
    n = rng.choice([0.5, 1, 2, 3, 0.1, 5])
    return text_mcq(rng, f"How many molecules are there in {n} mol of a substance? (Nₐ = 6.022 × 10²³)", f"{n * 6.022:.4g} × 10²³",
                    [f"{n * 6.022 * 10:.4g} × 10²³", f"{6.022 / n:.4g} × 10²³", f"{n:.4g} × 10²³"], solution="N = n × Nₐ.")


@chapter("SCI09-10")
def wave_speed9(rng: random.Random):
    f, lam = rng.randint(50, 2000), rng.choice([0.17, 0.2, 0.25, 0.5, 1, 1.5, 2])
    return numerical(f"A sound wave has frequency {f} Hz and wavelength {lam} m. Find its speed (in m/s).", f * lam, solution="v = fλ.", difficulty="easy", tolerance=0.01)


@chapter("SCI09-10")
def echo(rng: random.Random):
    v, t = rng.choice([330, 340, 346]), rng.choice([0.5, 1, 1.5, 2, 3, 4])
    return numerical(f"An echo is heard {t} s after a clap. If sound travels at {v} m/s, how far away is the reflecting wall (in m)?", v * t / 2,
                     solution="Sound goes there and back: d = vt/2.", difficulty="medium", tolerance=0.01)


@chapter("SCI09-10")
def period_from_f(rng: random.Random):
    f = rng.choice([2, 4, 5, 10, 20, 25, 50, 100, 200, 250, 500])
    return numerical(f"Find the time period (in s) of a wave of frequency {f} Hz.", 1 / f, solution="T = 1/f.", difficulty="easy", tolerance=0.0001)


@chapter("SCI09-10")
def audible(rng: random.Random):
    f = rng.choice([5, 10, 15, 50, 500, 5000, 15000, 25000, 40000, 100000])
    kind = "infrasound" if f < 20 else "audible sound" if f <= 20000 else "ultrasound"
    return text_mcq(rng, f"A sound of {f} Hz is", kind, [k for k in ["infrasound", "audible sound", "ultrasound", "light"] if k != kind], solution="Humans hear about 20 Hz to 20 000 Hz.")


# ============ Class 10 Science ============
@chapter("SCI10-11")
def ohm(rng: random.Random):
    i, r = rng.choice([0.2, 0.5, 1, 1.5, 2, 3]), rng.randint(2, 60)
    return numerical(f"A current of {i} A flows through a {r} Ω resistor. Find the potential difference (in V).", i * r, solution="V = IR.", difficulty="easy", tolerance=0.01)


@chapter("SCI10-11")
def series_parallel(rng: random.Random):
    a, b = rng.choice([(2, 2), (3, 6), (4, 12), (6, 12), (10, 15), (4, 4), (12, 24), (20, 30)])
    kind = rng.choice(["series", "parallel"])
    v = a + b if kind == "series" else F(a * b, a + b)
    return mcq(rng, f"Resistors of {a} Ω and {b} Ω are connected in {kind}. The equivalent resistance is", v,
               [F(a * b, a + b) if kind == "series" else a + b, abs(a - b) if a != b else a * 2, F(a + b, 2)], unit="Ω",
               solution="Series: R = R₁ + R₂. Parallel: 1/R = 1/R₁ + 1/R₂.", difficulty="medium")


@chapter("SCI10-11")
def elec_power(rng: random.Random):
    v, i = rng.choice([6, 12, 24, 110, 220, 230]), rng.choice([0.5, 1, 2, 4, 5])
    return numerical(f"An appliance draws {i} A from a {v} V supply. Find its power (in W).", v * i, solution="P = VI.", difficulty="easy", tolerance=0.01)


@chapter("SCI10-11")
def kwh(rng: random.Random):
    p, h, d = rng.choice([100, 200, 500, 1000, 1500, 2000]), rng.randint(1, 10), rng.randint(1, 30)
    return numerical(f"A {p} W heater runs {h} hours a day for {d} days. How many kWh (units) does it use?", p * h * d / 1000,
                     solution="Energy (kWh) = power (kW) × hours.", difficulty="medium", tolerance=0.01)


@chapter("SCI10-11")
def resistivity_change(rng: random.Random):
    k = rng.choice([2, 3, 4])
    q, ans = rng.choice([(f"its length is made {k} times", f"{k} times"), (f"its area of cross-section is made {k} times", f"1/{k} times"),
                         (f"it is stretched to {k} times its length (volume constant)", f"{k * k} times")])
    return text_mcq(rng, f"A wire has resistance R. If {q}, the new resistance is", ans, [x for x in [f"{k} times", f"1/{k} times", f"{k * k} times", "unchanged"] if x != ans],
                    solution="R = ρL/A.")


@chapter("SCI10-09")
def mirror_formula(rng: random.Random):
    f = -rng.choice([10, 12, 15, 20, 25, 30])
    u = -rng.choice([x for x in [15, 20, 24, 30, 36, 40, 45, 50, 60] if x != -f])
    v = F(1) / (F(1, f) - F(1, u))
    return mcq(rng, f"An object is {abs(u)} cm in front of a concave mirror of focal length {abs(f)} cm. Where is the image? (Use the sign convention.)",
               f"v = {fmt(v)} cm", [f"v = {fmt(-v)} cm", f"v = {fmt(F(1) / (F(1, f) + F(1, u)))} cm", f"v = {abs(u) + abs(f)} cm"],
               solution="1/v + 1/u = 1/f.", difficulty="medium")


@chapter("SCI10-09")
def lens_power(rng: random.Random):
    f = rng.choice([10, 20, 25, 40, 50, 100, 200]) * rng.choice([1, -1])
    return mcq(rng, f"The focal length of a lens is {f} cm. Its power is", F(100, f), [F(f, 100), -F(100, f), F(1, f)], unit="D", solution="P = 1/f (in metres) = 100/f (in cm).", difficulty="easy")


@chapter("SCI10-09")
def lens_formula(rng: random.Random):
    f = rng.choice([10, 12, 15, 20, 25])
    u = -rng.choice([x for x in [15, 20, 30, 36, 40, 50, 60] if x != f])
    v = F(1) / (F(1, f) + F(1, u))
    return numerical(f"An object is {abs(u)} cm from a convex lens of focal length {f} cm. Find the image distance v (in cm, with sign).", float(v),
                     solution="1/v − 1/u = 1/f.", difficulty="medium", tolerance=0.01)


@chapter("SCI10-09")
def refractive_speed(rng: random.Random):
    n = rng.choice([1.25, 1.33, 1.5, 2, 2.4, 1.2])
    return numerical(f"Light travels at 3 × 10⁸ m/s in air. Find its speed in a medium of refractive index {n} (in units of 10⁸ m/s).", 3 / n,
                     solution="v = c/n.", difficulty="medium", tolerance=0.01)


@chapter("SCI10-09")
def magnification(rng: random.Random):
    h, m = rng.randint(1, 10), rng.choice([-3, -2, -1, F(-1, 2), 2, 3, F(1, 2)])
    return mcq(rng, f"An object {h} cm tall forms an image with magnification {fmt(F(m))}. The image height is", h * F(m), [-h * F(m), F(h) / F(m), h + F(m)], unit="cm",
               solution="h′ = m × h.", difficulty="easy")


@chapter("SCI10-12")
def magnet_rule(rng: random.Random):
    q, a = rng.choice([("the direction of force on a current-carrying conductor in a magnetic field", "Fleming's left-hand rule"),
                       ("the direction of induced current in a generator", "Fleming's right-hand rule"),
                       ("the direction of magnetic field around a straight current-carrying wire", "right-hand thumb rule")])
    return text_mcq(rng, f"Which rule gives {q}?", a, [x for x in ["Fleming's left-hand rule", "Fleming's right-hand rule", "right-hand thumb rule", "Ohm's law"] if x != a],
                    solution=f"{a}.")


@chapter("SCI10-12")
def fuse_rating(rng: random.Random):
    p, v = rng.choice([(1000, 220), (2200, 220), (1100, 220), (500, 250), (2000, 250), (3000, 230)])
    i = p / v
    return numerical(f"A {p} W appliance works on {v} V. What current (in A) does it draw? (A fuse just above this is used.)", round(i, 2),
                     solution="I = P/V.", difficulty="medium", tolerance=0.01)


@chapter("SCI10-10")
def far_point_lens(rng: random.Random):
    fp = rng.choice([0.5, 1, 1.5, 2, 2.5, 4, 5])
    return numerical(f"A short-sighted person's far point is {fp} m. What power of lens (in D) corrects it?", -1 / fp,
                     solution="Use a concave lens with f = −far point: P = 1/f.", difficulty="medium", tolerance=0.01)


@chapter("SCI10-10")
def sky_effect(rng: random.Random):
    q, a = rng.choice([("the blue colour of the clear sky", "scattering of light"), ("twinkling of stars", "atmospheric refraction"),
                       ("formation of a rainbow", "dispersion, refraction and reflection in raindrops"), ("the reddish Sun at sunrise", "scattering of light"),
                       ("splitting of white light by a prism", "dispersion"), ("advance sunrise and delayed sunset", "atmospheric refraction")])
    return text_mcq(rng, f"What causes {q}?", a, [x for x in ["scattering of light", "atmospheric refraction", "dispersion", "dispersion, refraction and reflection in raindrops", "total internal reflection"] if x != a],
                    solution=f"{a}.")


# ============ Physics 11 ============
@chapter("PHY11-01")
def dimension(rng: random.Random):
    q, d = rng.choice([("force", "[M L T⁻²]"), ("work", "[M L² T⁻²]"), ("power", "[M L² T⁻³]"), ("pressure", "[M L⁻¹ T⁻²]"), ("momentum", "[M L T⁻¹]"),
                       ("velocity", "[L T⁻¹]"), ("acceleration", "[L T⁻²]"), ("density", "[M L⁻³]"), ("impulse", "[M L T⁻¹]"), ("frequency", "[T⁻¹]"),
                       ("surface tension", "[M T⁻²]"), ("gravitational constant G", "[M⁻¹ L³ T⁻²]"), ("Planck's constant", "[M L² T⁻¹]")])
    pool = ["[M L T⁻²]", "[M L² T⁻²]", "[M L² T⁻³]", "[M L⁻¹ T⁻²]", "[M L T⁻¹]", "[L T⁻¹]", "[L T⁻²]", "[M L⁻³]", "[T⁻¹]", "[M T⁻²]", "[M⁻¹ L³ T⁻²]", "[M L² T⁻¹]"]
    return text_mcq(rng, f"The dimensional formula of {q} is", d, [p for p in pool if p != d], solution="Build it from the defining formula.")


@chapter("PHY11-01")
def sig_figs(rng: random.Random):
    s, n = rng.choice([("0.00450", 3), ("2.030", 4), ("6.02 × 10²³", 3), ("100.0", 4), ("0.0205", 3), ("4500", 2), ("3.1400", 5), ("0.700", 3), ("12.08", 4)])
    return numerical(f"How many significant figures are there in {s}?", n, solution="Leading zeros don't count; trailing zeros after a decimal point do.", difficulty="medium")


@chapter("PHY11-01")
def percent_error(rng: random.Random):
    a, b = rng.randint(1, 5), rng.randint(1, 5)
    ea, eb = rng.choice([1, 2, 3]), rng.choice([1, 2, 3])
    return numerical(f"If Q = {'A' if a == 1 else f'A^{a}'} {'B' if b == 1 else f'B^{b}'}, and A and B are measured with errors of {ea}% and {eb}%, find the maximum percentage error in Q.", a * ea + b * eb,
                     solution="Percentage errors multiply by the powers and add.", difficulty="medium")


@chapter("PHY11-01")
def vernier(rng: random.Random):
    msd, n = rng.choice([1, 0.5]), rng.choice([10, 20, 50])
    return numerical(f"A vernier has {n} divisions equal to {n - 1} main scale divisions of {msd} mm each. Find its least count (in mm).", msd / n,
                     solution="LC = 1 MSD − 1 VSD = MSD/n.", difficulty="medium", tolerance=0.0001)


@chapter("PHY11-02")
def stopping(rng: random.Random):
    u, a = rng.choice([10, 20, 30, 40]), rng.choice([2, 4, 5, 10])
    return numerical(f"A car moving at {u} m/s brakes with a uniform deceleration of {a} m/s². Find the stopping distance (in m).", u * u / (2 * a),
                     solution="v² = u² − 2as with v = 0.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-02")
def free_fall(rng: random.Random):
    t = rng.randint(1, 6)
    return numerical(f"A stone is dropped from rest. How far (in m) does it fall in {t} s? (g = 10 m/s²)", 5 * t * t, solution="s = ½gt².", difficulty="easy")


@chapter("PHY11-02")
def max_height(rng: random.Random):
    u = rng.choice([10, 20, 30, 40, 50])
    return numerical(f"A ball is thrown straight up at {u} m/s. Find the maximum height reached (in m). (g = 10 m/s²)", u * u / 20, solution="H = u²/2g.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-02")
def relative_v(rng: random.Random):
    a, b = rng.randint(30, 90), rng.randint(30, 90)
    same = rng.random() < 0.5
    return numerical(f"Two trains move at {a} km/h and {b} km/h {'in the same direction' if same else 'towards each other'}. Find the magnitude of their relative velocity (in km/h).",
                     abs(a - b) if same else a + b, solution="Same direction: subtract; opposite: add.", difficulty="easy")


@chapter("PHY11-02")
def nth_second(rng: random.Random):
    u, a, n = rng.randint(0, 10), rng.choice([2, 4, 6, 10]), rng.randint(2, 10)
    return numerical(f"A body starts at {u} m/s with acceleration {a} m/s². How far does it travel in the {n}th second (in m)?", u + a * (2 * n - 1) / 2,
                     solution="sₙ = u + a(2n − 1)/2.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-03")
def range_proj(rng: random.Random):
    u, ang = rng.choice([10, 20, 30, 40]), rng.choice([15, 30, 45, 60, 75])
    r = u * u * math.sin(math.radians(2 * ang)) / 10
    return numerical(f"A projectile is launched at {u} m/s at {ang}° above the horizontal. Find its range (in m). (g = 10 m/s²)", round(r, 2),
                     solution="R = u² sin 2θ / g.", difficulty="medium", tolerance=0.05)


@chapter("PHY11-03")
def time_flight(rng: random.Random):
    u, ang = rng.choice([10, 20, 30, 40]), rng.choice([30, 90])
    t = 2 * u * math.sin(math.radians(ang)) / 10
    return numerical(f"A projectile is launched at {u} m/s at {ang}° to the horizontal. Find its time of flight (in s). (g = 10 m/s²)", round(t, 2),
                     solution="T = 2u sin θ / g.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-03")
def centripetal(rng: random.Random):
    v, r = rng.randint(2, 30), rng.choice([1, 2, 4, 5, 10, 20])
    return numerical(f"A body moves in a circle of radius {r} m at {v} m/s. Find its centripetal acceleration (in m/s²).", v * v / r, solution="a = v²/r.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-03")
def resultant(rng: random.Random):
    a, b, c = rng.choice([(3, 4, 5), (6, 8, 10), (5, 12, 13), (8, 15, 17)])
    return numerical(f"Two forces of {a} N and {b} N act at right angles. Find the magnitude of the resultant (in N).", c, solution="√(a² + b²).", difficulty="easy")


@chapter("PHY11-03")
def same_range(rng: random.Random):
    a = rng.choice([10, 15, 20, 25, 30, 35, 40])
    return numerical(f"A projectile launched at {a}° has the same range as one launched at what other angle (in degrees), with the same speed?", 90 - a,
                     solution="Complementary angles give equal ranges.", difficulty="medium")


@chapter("PHY11-04")
def newton2(rng: random.Random):
    m, f, fr = rng.randint(2, 20), rng.randint(20, 200), rng.randint(0, 15)
    if f <= fr:
        return None
    return numerical(f"A {m} kg block is pulled with {f} N against a friction force of {fr} N. Find its acceleration (in m/s²).", (f - fr) / m,
                     solution="a = (F − f)/m.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-04")
def lift_weight(rng: random.Random):
    m, a = rng.randint(40, 90), rng.choice([1, 2, 3, 4, 5])
    up = rng.random() < 0.5
    return numerical(f"A {m} kg person stands in a lift accelerating {'upward' if up else 'downward'} at {a} m/s². Find the normal force on the person (in N). (g = 10 m/s²)",
                     m * (10 + a) if up else m * (10 - a), solution="N = m(g ± a).", difficulty="medium")


@chapter("PHY11-04")
def atwood(rng: random.Random):
    m1, m2 = rng.randint(1, 10), rng.randint(1, 10)
    if m1 == m2:
        return None
    return numerical(f"Masses of {m1} kg and {m2} kg hang over a light frictionless pulley. Find their acceleration (in m/s²). (g = 10 m/s²)",
                     abs(m1 - m2) * 10 / (m1 + m2), solution="a = (m₁ − m₂)g/(m₁ + m₂).", difficulty="medium", tolerance=0.01)


@chapter("PHY11-04")
def impulse(rng: random.Random):
    f, t = rng.randint(10, 500), rng.choice([0.01, 0.05, 0.1, 0.2, 0.5])
    return numerical(f"A force of {f} N acts for {t} s. Find the impulse (in N s).", f * t, solution="J = FΔt.", difficulty="easy", tolerance=0.001)


@chapter("PHY11-04")
def friction_max(rng: random.Random):
    m, mu = rng.randint(1, 50), rng.choice([0.1, 0.2, 0.25, 0.3, 0.4, 0.5])
    return numerical(f"A {m} kg box rests on a floor with coefficient of static friction {mu}. What is the largest friction force (in N)? (g = 10 m/s²)", mu * m * 10,
                     solution="f_max = μmg.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-05")
def ke_change(rng: random.Random):
    k = rng.choice([2, 3, 4])
    return text_mcq(rng, f"If the speed of a body becomes {k} times, its kinetic energy becomes", f"{k * k} times", [f"{k} times", f"{2 * k} times", "unchanged"], solution="KE ∝ v².")


@chapter("PHY11-05")
def power_lift(rng: random.Random):
    m, h, t = rng.randint(10, 200), rng.randint(2, 30), rng.choice([2, 4, 5, 10, 20])
    return numerical(f"A motor lifts {m} kg through {h} m in {t} s. Find its power (in W). (g = 10 m/s²)", m * 10 * h / t, solution="P = mgh/t.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-05")
def spring_pe(rng: random.Random):
    k, x = rng.randint(50, 1000), rng.choice([0.01, 0.02, 0.05, 0.1, 0.2])
    return numerical(f"A spring of constant {k} N/m is stretched by {x} m. Find the stored energy (in J).", k * x * x / 2, solution="U = ½kx².", difficulty="easy", tolerance=0.0001)


@chapter("PHY11-05")
def inelastic(rng: random.Random):
    m1, v1, m2 = rng.randint(1, 10), rng.randint(2, 20), rng.randint(1, 10)
    return numerical(f"A {m1} kg body moving at {v1} m/s sticks to a {m2} kg body at rest. Find their common speed (in m/s).", m1 * v1 / (m1 + m2),
                     solution="Momentum is conserved.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-05")
def speed_bottom(rng: random.Random):
    h = rng.choice([5, 20, 45, 80, 125])
    return numerical(f"A body slides from rest down a frictionless slope of height {h} m. Find its speed at the bottom (in m/s). (g = 10 m/s²)", math.sqrt(20 * h),
                     solution="v = √(2gh).", difficulty="medium", tolerance=0.01)


@chapter("PHY11-06")
def torque(rng: random.Random):
    f, r = rng.randint(5, 100), rng.choice([0.1, 0.2, 0.5, 1, 2])
    return numerical(f"A force of {f} N acts perpendicular to a spanner {r} m long. Find the torque (in N m).", f * r, solution="τ = rF sin 90°.", difficulty="easy", tolerance=0.001)


@chapter("PHY11-06")
def mi_body(rng: random.Random):
    body, frac = rng.choice([("ring about its axis", F(1)), ("disc about its axis", F(1, 2)), ("solid sphere about a diameter", F(2, 5)), ("hollow sphere about a diameter", F(2, 3))])
    m, r = rng.randint(1, 10), rng.choice([1, 2, 0.5])
    return numerical(f"Find the moment of inertia (in kg m²) of a {m} kg {body}, radius {r} m.", float(frac) * m * r * r, solution=f"I = {fmt(frac)} MR².", difficulty="medium", tolerance=0.001)


@chapter("PHY11-06")
def com_two(rng: random.Random):
    m1, m2, d = rng.randint(1, 10), rng.randint(1, 10), rng.randint(1, 20)
    return numerical(f"Masses {m1} kg and {m2} kg are {d} m apart. How far (in m) is the centre of mass from the {m1} kg mass?", m2 * d / (m1 + m2),
                     solution="x = m₂d/(m₁ + m₂).", difficulty="medium", tolerance=0.01)


@chapter("PHY11-06")
def ang_momentum(rng: random.Random):
    i1, w1, i2 = rng.randint(2, 20), rng.randint(2, 20), rng.randint(2, 20)
    return numerical(f"A spinning skater has I = {i1} kg m² and ω = {w1} rad/s. She changes I to {i2} kg m². Find the new ω (in rad/s).", i1 * w1 / i2,
                     solution="Angular momentum is conserved: I₁ω₁ = I₂ω₂.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-06")
def rolling_ke(rng: random.Random):
    body, k = rng.choice([("ring", F(1, 2)), ("disc", F(1, 3)), ("solid sphere", F(2, 7))])
    return mcq(rng, f"For a {body} rolling without slipping, the fraction of its total kinetic energy that is rotational is", k, [F(1, 2) if k != F(1, 2) else F(1, 3), F(2, 5), F(2, 3)],
               solution="KE_rot/KE_total = (k²/R²)/(1 + k²/R²).", difficulty="hard")


@chapter("PHY11-07")
def g_height(rng: random.Random):
    k = rng.choice([1, 2, 3])
    where = "equal to the Earth's radius R" if k == 1 else f"{k}R (R = Earth's radius)"
    return mcq(rng, f"At a height {where} above the surface, the acceleration due to gravity is what fraction of its surface value g?", F(1, (k + 1) ** 2),
               [F(1, k + 1), F(1, 2 * (k + 1)), F(1, k * k) if k > 1 else F(1, 3)], solution="g′ = g R²/(R + h)².", difficulty="medium")


@chapter("PHY11-07")
def escape_ratio(rng: random.Random):
    m, r = rng.choice([(2, 2), (4, 1), (8, 2), (9, 1), (16, 4), (18, 2), (2, 8), (4, 9), (27, 3)])
    ratio = F(m, r)
    root_n, root_d = math.isqrt(ratio.numerator), math.isqrt(ratio.denominator)
    if root_n**2 != ratio.numerator or root_d**2 != ratio.denominator:
        return None
    ans = F(root_n, root_d)
    return mcq(rng, f"A planet has {m} times Earth's mass and {'the same radius as Earth' if r == 1 else f'{r} times its radius'}. Its escape velocity is how many times Earth's?", ans,
               [ratio, F(r, m), ans * 2], solution="vₑ = √(2GM/R) ∝ √(M/R).", difficulty="medium")


@chapter("PHY11-07")
def weight_planet(rng: random.Random):
    w = rng.randint(100, 900)
    k = rng.choice([F(1, 6), F(1, 2), F(2), F(3, 8)])
    return numerical(f"A body weighs {w} N on Earth. Find its weight (in N) on a planet where g is {fmt(k)} of Earth's.", float(w * k), solution="W = mg.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-07")
def kepler_period(rng: random.Random):
    k = rng.choice([4, 9, 16, 25])
    return numerical(f"Planet B's orbit radius is {k} times planet A's. How many times A's period is B's period?", k ** 1.5, solution="T² ∝ r³ (Kepler's third law).", difficulty="medium", tolerance=0.01)


@chapter("PHY11-08")
def stress_strain(rng: random.Random):
    f, a = rng.randint(100, 10000), rng.choice([1e-4, 2e-4, 5e-5, 1e-6])
    return numerical(f"A wire of cross-section {a} m² carries a load of {f} N. Find the stress (in units of 10⁶ N/m²).", f / a / 1e6, solution="Stress = F/A.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-08")
def youngs(rng: random.Random):
    stress, strain = rng.choice([2e8, 1e8, 5e7]), rng.choice([0.001, 0.002, 0.0005])
    return numerical(f"A wire under stress {stress:.0e} N/m² has strain {strain}. Find Young's modulus (in units of 10¹¹ N/m²).", stress / strain / 1e11,
                     solution="Y = stress/strain.", difficulty="medium", tolerance=0.001)


@chapter("PHY11-08")
def extension_ratio(rng: random.Random):
    k = rng.choice([2, 3, 4])
    return text_mcq(rng, f"Two wires of the same material and length carry equal loads. Wire B has {k} times the diameter of wire A. B's extension is", f"1/{k * k} of A's",
                    [f"1/{k} of A's", f"{k} times A's", f"{k * k} times A's"], solution="Extension ∝ 1/area ∝ 1/d².")


@chapter("PHY11-09")
def hydro_pressure(rng: random.Random):
    h, rho = rng.randint(1, 50), rng.choice([1000, 800, 13600])
    return numerical(f"Find the pressure due to a liquid column {h} m deep of density {rho} kg/m³ (in kPa). (g = 10 m/s²)", h * rho * 10 / 1000, solution="P = ρgh.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-09")
def continuity(rng: random.Random):
    a1, v1, a2 = rng.randint(2, 20), rng.randint(1, 10), rng.randint(1, 20)
    return numerical(f"Water flows at {v1} m/s through a pipe of area {a1} cm². Find its speed (in m/s) where the area is {a2} cm².", a1 * v1 / a2,
                     solution="A₁v₁ = A₂v₂.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-09")
def hydraulic(rng: random.Random):
    f, a1, a2 = rng.randint(10, 200), rng.choice([1, 2, 5, 10]), rng.choice([50, 100, 200, 500])
    return numerical(f"In a hydraulic press a force of {f} N acts on a piston of area {a1} cm². Find the force (in N) on the {a2} cm² piston.", f * a2 / a1,
                     solution="Pascal's law: F₁/A₁ = F₂/A₂.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-09")
def buoyant(rng: random.Random):
    v, rho = rng.choice([0.001, 0.002, 0.005, 0.01, 0.05]), rng.choice([1000, 800])
    return numerical(f"A body of volume {v} m³ is fully immersed in a liquid of density {rho} kg/m³. Find the buoyant force (in N). (g = 10 m/s²)", v * rho * 10,
                     solution="Buoyant force = ρVg.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-10")
def heat_q(rng: random.Random):
    m, c, dt = rng.choice([0.5, 1, 2, 5]), rng.choice([4200, 900, 390, 2100]), rng.randint(5, 80)
    return numerical(f"How much heat (in kJ) raises the temperature of {m} kg of a substance (c = {c} J/kg K) by {dt} K?", m * c * dt / 1000, solution="Q = mcΔT.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-10")
def expansion(rng: random.Random):
    l, alpha, dt = rng.randint(1, 100), rng.choice([1.2e-5, 2.4e-5, 1.7e-5, 1e-5]), rng.randint(10, 200)
    return numerical(f"A rod {l} m long (α = {alpha:.1e} /K) is heated by {dt} K. Find its increase in length (in mm).", l * alpha * dt * 1000,
                     solution="ΔL = LαΔT.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-10")
def latent(rng: random.Random):
    m = rng.choice([0.1, 0.2, 0.5, 1, 2])
    kind, L = rng.choice([("melt ice at 0 °C", 336), ("boil water at 100 °C", 2260)])
    return numerical(f"How much heat (in kJ) is needed to {kind} of mass {m} kg? (L = {L} kJ/kg)", m * L, solution="Q = mL.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-10")
def stefan_ratio(rng: random.Random):
    k = rng.choice([2, 3])
    return numerical(f"The absolute temperature of a black body is made {k} times. By what factor does the radiated power increase?", k**4,
                     solution="P ∝ T⁴ (Stefan–Boltzmann law).", difficulty="medium")


@chapter("PHY11-11")
def carnot(rng: random.Random):
    th, tc = rng.choice([(500, 300), (600, 300), (800, 400), (400, 300), (1000, 250), (750, 300)])
    return numerical(f"Find the efficiency (in %) of a Carnot engine working between {th} K and {tc} K.", 100 * (1 - tc / th), solution="η = 1 − T_c/T_h.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-11")
def isobaric_work(rng: random.Random):
    p, v1, v2 = rng.choice([1e5, 2e5, 5e4]), rng.randint(1, 5), rng.randint(6, 12)
    return numerical(f"A gas at constant pressure {p:.0e} Pa expands from {v1} L to {v2} L. Find the work done by the gas (in J).", p * (v2 - v1) / 1000,
                     solution="W = PΔV (1 L = 10⁻³ m³).", difficulty="medium", tolerance=0.01)


@chapter("PHY11-11")
def first_law(rng: random.Random):
    q, w = rng.randint(100, 1000), rng.randint(10, 500)
    return numerical(f"A gas absorbs {q} J of heat and does {w} J of work. Find the change in internal energy (in J).", q - w, solution="ΔU = Q − W.", difficulty="easy")


@chapter("PHY11-11")
def process_name(rng: random.Random):
    cond, name = rng.choice([("temperature stays constant", "isothermal"), ("no heat is exchanged", "adiabatic"), ("pressure stays constant", "isobaric"), ("volume stays constant", "isochoric")])
    return text_mcq(rng, f"A process in which the {cond} is called", name, [n for n in ["isothermal", "adiabatic", "isobaric", "isochoric"] if n != name], solution=f"{name.capitalize()}.")


@chapter("PHY11-11")
def cop(rng: random.Random):
    tc, th = rng.choice([(250, 300), (270, 300), (240, 300), (280, 320)])
    return numerical(f"Find the coefficient of performance of an ideal refrigerator working between {tc} K and {th} K.", tc / (th - tc), solution="COP = T_c/(T_h − T_c).", difficulty="medium", tolerance=0.01)


@chapter("PHY11-12")
def vrms_ratio(rng: random.Random):
    k = rng.choice([4, 9, 16, 25])
    return numerical(f"The absolute temperature of a gas is made {k} times. By what factor does the rms speed of its molecules change?", math.sqrt(k), solution="v_rms ∝ √T.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-12")
def dof(rng: random.Random):
    gas, f, gamma = rng.choice([("monatomic", 3, "5/3"), ("diatomic (no vibration)", 5, "7/5"), ("polyatomic (non-linear, no vibration)", 6, "4/3")])
    if rng.random() < 0.5:
        return numerical(f"How many degrees of freedom does a {gas} gas molecule have?", f, solution="Count translational and rotational modes.", difficulty="easy")
    return text_mcq(rng, f"For a {gas} ideal gas, γ = Cp/Cv is", gamma, [g for g in ["5/3", "7/5", "4/3", "3/2"] if g != gamma], solution="γ = 1 + 2/f.")


@chapter("PHY11-12")
def mass_ratio_speed(rng: random.Random):
    a, ma, b, mb = rng.choice([("H₂", 2, "O₂", 32), ("He", 4, "CH₄", 16), ("H₂", 2, "CH₄", 32 // 2), ("He", 4, "O₂", 64 // 4 * 4 // 4 * 4)])
    k = math.sqrt(mb / ma)
    return numerical(f"At the same temperature, how many times is the rms speed of {a} (M = {ma}) molecules that of {b} (M = {mb}) molecules?", k,
                     solution="v_rms ∝ 1/√M.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-13")
def pendulum(rng: random.Random):
    k = rng.choice([4, 9, 16, F(1, 4)])
    return mcq(rng, f"The length of a simple pendulum is made {fmt(F(k))} times. Its time period becomes", F(math.isqrt(int(k))) if isinstance(k, int) else F(1, 2),
               [F(k), F(1) / F(k), F(2)], unit="times", solution="T ∝ √l.", difficulty="medium")


@chapter("PHY11-13")
def spring_period(rng: random.Random):
    m, k = rng.choice([(1, 4), (2, 8), (1, 1), (4, 16), (9, 4)])
    return mcq(rng, f"A mass of {m} kg on a spring of constant {k} π² N/m oscillates. Its period is", 2 * F(math.isqrt(m), math.isqrt(k)), [F(math.isqrt(m), math.isqrt(k)), 2 * F(math.isqrt(k), math.isqrt(m)), 4],
               unit="s", solution="T = 2π√(m/k).", difficulty="medium")


@chapter("PHY11-13")
def shm_vmax(rng: random.Random):
    a, w = rng.choice([0.01, 0.02, 0.05, 0.1, 0.2]), rng.randint(2, 50)
    return numerical(f"A particle in SHM has amplitude {a} m and angular frequency {w} rad/s. Find its maximum speed (in m/s).", a * w, solution="v_max = Aω.", difficulty="easy", tolerance=0.001)


@chapter("PHY11-13")
def shm_amax(rng: random.Random):
    a, w = rng.choice([0.01, 0.02, 0.05, 0.1]), rng.randint(2, 30)
    return numerical(f"A particle in SHM has amplitude {a} m and angular frequency {w} rad/s. Find its maximum acceleration (in m/s²).", a * w * w, solution="a_max = Aω².", difficulty="easy", tolerance=0.001)


@chapter("PHY11-14")
def v_f_lambda(rng: random.Random):
    v, f = rng.choice([330, 340, 1500]), rng.choice([110, 170, 220, 330, 340, 500, 680, 1000])
    return numerical(f"A wave travels at {v} m/s with frequency {f} Hz. Find its wavelength (in m).", v / f, solution="λ = v/f.", difficulty="easy", tolerance=0.001)


@chapter("PHY11-14")
def beats(rng: random.Random):
    a = rng.randint(250, 500)
    b = a + rng.randint(1, 8)
    return numerical(f"Two tuning forks of {a} Hz and {b} Hz sound together. How many beats per second are heard?", b - a, solution="Beat frequency = |f₁ − f₂|.", difficulty="easy")


@chapter("PHY11-14")
def closed_pipe(rng: random.Random):
    l, v = rng.choice([0.17, 0.25, 0.5, 0.85, 1]), rng.choice([340])
    return numerical(f"Find the fundamental frequency (in Hz) of a pipe closed at one end, length {l} m. (v = {v} m/s)", v / (4 * l), solution="f = v/4L.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-14")
def open_pipe(rng: random.Random):
    l = rng.choice([0.17, 0.25, 0.5, 0.85, 1])
    return numerical(f"Find the fundamental frequency (in Hz) of a pipe open at both ends, length {l} m. (v = 340 m/s)", 340 / (2 * l), solution="f = v/2L.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-14")
def string_speed(rng: random.Random):
    t, mu = rng.choice([(100, 0.01), (400, 0.01), (90, 0.1), (160, 0.1), (250, 0.01)])
    return numerical(f"A string under tension {t} N has mass per unit length {mu} kg/m. Find the wave speed on it (in m/s).", math.sqrt(t / mu), solution="v = √(T/μ).", difficulty="medium", tolerance=0.01)


# ============ Physics 12 ============
@chapter("PHY12-01")
def coulomb(rng: random.Random):
    q1, q2, r = rng.randint(1, 9), rng.randint(1, 9), rng.choice([0.1, 0.2, 0.3, 0.5, 1])
    return numerical(f"Two charges of {q1} μC and {q2} μC are {r} m apart in air. Find the force between them (in N). (k = 9 × 10⁹ N m²/C²)",
                     9e9 * q1 * q2 * 1e-12 / (r * r), solution="F = kq₁q₂/r².", difficulty="medium", tolerance=0.001)


@chapter("PHY12-01")
def force_ratio(rng: random.Random):
    k = rng.choice([2, 3, 4])
    return text_mcq(rng, f"If the distance between two charges is made {k} times, the force between them becomes", f"1/{k * k} times", [f"1/{k} times", f"{k} times", f"{k * k} times"],
                    solution="F ∝ 1/r².")


@chapter("PHY12-01")
def field_point(rng: random.Random):
    q, r = rng.randint(1, 9), rng.choice([0.1, 0.3, 1, 3])
    return numerical(f"Find the electric field (in units of 10³ N/C) at {r} m from a {q} nC point charge. (k = 9 × 10⁹)", 9e9 * q * 1e-9 / (r * r) / 1000,
                     solution="E = kq/r².", difficulty="medium", tolerance=0.001)


@chapter("PHY12-01")
def gauss(rng: random.Random):
    q = rng.randint(1, 20)
    return text_mcq(rng, f"A charge of {q} μC is placed at the centre of a cube. The electric flux through one face is", "q/(6ε₀)", ["q/ε₀", "6q/ε₀", "zero"], solution="Total flux q/ε₀ shares equally among 6 faces.")


@chapter("PHY12-01")
def dipole_torque(rng: random.Random):
    p, e, ang = rng.choice([1e-9, 2e-9, 4e-9]), rng.choice([1e4, 2e4, 5e4]), rng.choice([30, 90])
    return numerical(f"A dipole of moment {p:.0e} C m is in a uniform field of {e:.0e} N/C at {ang}°. Find the torque (in units of 10⁻⁶ N m).", p * e * math.sin(math.radians(ang)) / 1e-6,
                     solution="τ = pE sin θ.", difficulty="medium", tolerance=0.001)


@chapter("PHY12-02")
def series_cap(rng: random.Random):
    a, b = rng.choice([(2, 2), (3, 6), (4, 12), (6, 12), (10, 15)])
    kind = rng.choice(["series", "parallel"])
    v = F(a * b, a + b) if kind == "series" else a + b
    return mcq(rng, f"Capacitors of {a} μF and {b} μF are joined in {kind}. The equivalent capacitance is", v, [a + b if kind == "series" else F(a * b, a + b), abs(a - b) or 1, F(a + b, 2)],
               unit="μF", solution="Series: 1/C = 1/C₁ + 1/C₂. Parallel: C = C₁ + C₂.", difficulty="medium")


@chapter("PHY12-02")
def cap_energy(rng: random.Random):
    c, v = rng.choice([1, 2, 5, 10, 20]), rng.choice([10, 20, 50, 100])
    return numerical(f"A {c} μF capacitor is charged to {v} V. Find the energy stored (in mJ).", c * 1e-6 * v * v / 2 * 1000, solution="U = ½CV².", difficulty="medium", tolerance=0.001)


@chapter("PHY12-02")
def charge_q(rng: random.Random):
    c, v = rng.randint(1, 50), rng.randint(1, 100)
    return numerical(f"A {c} μF capacitor is connected to {v} V. Find its charge (in μC).", c * v, solution="Q = CV.", difficulty="easy")


@chapter("PHY12-02")
def potential_point(rng: random.Random):
    q, r = rng.randint(1, 9), rng.choice([0.1, 0.3, 0.9])
    return numerical(f"Find the potential (in V) at {r} m from a {q} nC point charge. (k = 9 × 10⁹)", 9 * q / r, solution="V = kq/r.", difficulty="easy", tolerance=0.01)


@chapter("PHY12-02")
def dielectric(rng: random.Random):
    k, c = rng.randint(2, 10), rng.randint(1, 20)
    return numerical(f"A {c} μF parallel-plate capacitor is filled completely with a dielectric of constant {k}. Find the new capacitance (in μF).", c * k, solution="C = KC₀.", difficulty="easy")


@chapter("PHY12-03")
def current_internal(rng: random.Random):
    e, r, R = rng.choice([1.5, 2, 3, 6, 12]), rng.choice([0.5, 1, 2]), rng.randint(1, 20)
    return numerical(f"A cell of emf {e} V and internal resistance {r} Ω is connected to a {R} Ω resistor. Find the current (in A).", e / (R + r),
                     solution="I = E/(R + r).", difficulty="medium", tolerance=0.001)


@chapter("PHY12-03")
def drift(rng: random.Random):
    i, n, a = rng.choice([1, 2, 5]), 8.5e28, rng.choice([1e-6, 2e-6, 5e-7])
    v = i / (n * 1.6e-19 * a)
    return numerical(f"A current of {i} A flows in a copper wire of area {a:.0e} m² (n = 8.5 × 10²⁸ m⁻³). Find the drift speed (in mm/s).", v * 1000,
                     solution="v_d = I/(neA).", difficulty="hard", tolerance=0.001)


@chapter("PHY12-03")
def wheatstone(rng: random.Random):
    p, q, r = rng.randint(1, 20), rng.randint(1, 20), rng.randint(1, 20)
    return numerical(f"A Wheatstone bridge is balanced with P = {p} Ω, Q = {q} Ω and R = {r} Ω. Find S (in Ω).", q * r / p, solution="P/Q = R/S.", difficulty="medium", tolerance=0.01)


@chapter("PHY12-03")
def series_parallel12(rng: random.Random):
    n, r = rng.randint(2, 8), rng.randint(2, 30)
    kind = rng.choice(["series", "parallel"])
    return numerical(f"{n} identical resistors of {r} Ω are joined in {kind}. Find the equivalent resistance (in Ω).", n * r if kind == "series" else r / n,
                     solution="Series: nR. Parallel: R/n.", difficulty="easy", tolerance=0.01)


@chapter("PHY12-03")
def resistivity12(rng: random.Random):
    rho, l, a = rng.choice([1.7e-8, 2.8e-8, 1e-6]), rng.randint(1, 100), rng.choice([1e-6, 2e-6, 5e-7])
    return numerical(f"A wire of resistivity {rho:.1e} Ω m, length {l} m and area {a:.0e} m² has what resistance (in Ω)?", rho * l / a, solution="R = ρL/A.", difficulty="medium", tolerance=0.001)


@chapter("PHY12-04")
def force_qvb(rng: random.Random):
    v, b = rng.choice([1e5, 2e5, 5e6, 1e6]), rng.choice([0.1, 0.5, 1, 2])
    return numerical(f"A proton moves at {v:.0e} m/s perpendicular to a {b} T field. Find the magnetic force (in units of 10⁻¹⁴ N). (e = 1.6 × 10⁻¹⁹ C)", 1.6e-19 * v * b / 1e-14,
                     solution="F = qvB.", difficulty="medium", tolerance=0.001)


@chapter("PHY12-04")
def wire_field(rng: random.Random):
    i, r = rng.choice([1, 2, 5, 10, 20]), rng.choice([0.01, 0.02, 0.05, 0.1])
    return numerical(f"Find the magnetic field (in μT) at {r} m from a long straight wire carrying {i} A. (μ₀ = 4π × 10⁻⁷)", 2e-7 * i / r * 1e6, solution="B = μ₀I/(2πr).", difficulty="medium", tolerance=0.001)


@chapter("PHY12-04")
def force_wire(rng: random.Random):
    i, l, b = rng.randint(1, 10), rng.choice([0.1, 0.2, 0.5, 1]), rng.choice([0.1, 0.5, 1])
    return numerical(f"A {l} m wire carrying {i} A lies perpendicular to a {b} T field. Find the force on it (in N).", i * l * b, solution="F = BIL.", difficulty="easy", tolerance=0.001)


@chapter("PHY12-04")
def shunt(rng: random.Random):
    g, ig, i = rng.choice([(100, 0.01, 1), (50, 0.005, 5), (20, 0.01, 2), (10, 0.002, 1)])
    return numerical(f"A galvanometer of resistance {g} Ω gives full deflection at {ig} A. What shunt (in Ω) converts it to a {i} A ammeter?", ig * g / (i - ig),
                     solution="S = I_gG/(I − I_g).", difficulty="hard", tolerance=0.001)


@chapter("PHY12-05")
def bar_torque(rng: random.Random):
    m, b, ang = rng.randint(1, 10), rng.choice([0.1, 0.2, 0.5]), rng.choice([30, 90])
    return numerical(f"A bar magnet of moment {m} A m² is at {ang}° to a {b} T field. Find the torque (in N m).", m * b * math.sin(math.radians(ang)), solution="τ = mB sin θ.", difficulty="easy", tolerance=0.001)


@chapter("PHY12-05")
def magnetic_type(rng: random.Random):
    mat, kind = rng.choice([("iron", "ferromagnetic"), ("nickel", "ferromagnetic"), ("cobalt", "ferromagnetic"), ("aluminium", "paramagnetic"), ("oxygen", "paramagnetic"),
                            ("bismuth", "diamagnetic"), ("copper", "diamagnetic"), ("water", "diamagnetic"), ("platinum", "paramagnetic")])
    return text_mcq(rng, f"{mat.capitalize()} is", kind, [k for k in ["ferromagnetic", "paramagnetic", "diamagnetic", "non-magnetic metalloid"] if k != kind], solution=f"{mat.capitalize()} is {kind}.")


@chapter("PHY12-05")
def bar_pe(rng: random.Random):
    m, b = rng.randint(1, 10), rng.choice([0.1, 0.2, 0.5])
    return numerical(f"Find the work (in J) needed to turn a magnet of moment {m} A m² from aligned to anti-aligned in a {b} T field.", 2 * m * b, solution="W = 2mB.", difficulty="medium", tolerance=0.001)


@chapter("PHY12-06")
def motional_emf(rng: random.Random):
    b, l, v = rng.choice([0.1, 0.2, 0.5, 1]), rng.choice([0.1, 0.5, 1, 2]), rng.randint(1, 20)
    return numerical(f"A {l} m rod moves at {v} m/s perpendicular to a {b} T field. Find the induced emf (in V).", b * l * v, solution="ε = Blv.", difficulty="easy", tolerance=0.001)


@chapter("PHY12-06")
def faraday_emf(rng: random.Random):
    n, d_phi, dt = rng.randint(10, 500), rng.choice([0.01, 0.02, 0.05, 0.1]), rng.choice([0.1, 0.2, 0.5, 1])
    return numerical(f"The flux through a {n}-turn coil changes by {d_phi} Wb in {dt} s. Find the average induced emf (in V).", n * d_phi / dt, solution="ε = NΔΦ/Δt.", difficulty="easy", tolerance=0.001)


@chapter("PHY12-06")
def inductor_energy(rng: random.Random):
    l, i = rng.choice([0.1, 0.2, 0.5, 1, 2]), rng.randint(1, 10)
    return numerical(f"Find the energy (in J) stored in a {l} H inductor carrying {i} A.", l * i * i / 2, solution="U = ½LI².", difficulty="easy", tolerance=0.001)


@chapter("PHY12-06")
def self_emf(rng: random.Random):
    l, di, dt = rng.choice([0.1, 0.5, 1, 2]), rng.randint(1, 10), rng.choice([0.01, 0.1, 0.5])
    return numerical(f"The current in a {l} H coil changes by {di} A in {dt} s. Find the self-induced emf (in V).", l * di / dt, solution="ε = L ΔI/Δt.", difficulty="easy", tolerance=0.001)


@chapter("PHY12-07")
def rms(rng: random.Random):
    v0 = rng.choice([100, 141.4, 200, 311, 325])
    return numerical(f"The peak value of an AC voltage is {v0} V. Find its rms value (in V).", v0 / math.sqrt(2), solution="V_rms = V₀/√2.", difficulty="easy", tolerance=0.05)


@chapter("PHY12-07")
def transformer(rng: random.Random):
    np_, ns, vp = rng.choice([(100, 500), (200, 50), (500, 100), (100, 2000), (1000, 50)]) + (rng.choice([220, 110, 240]),)
    return numerical(f"A transformer has {np_} primary and {ns} secondary turns. The primary voltage is {vp} V. Find the secondary voltage (in V).", vp * ns / np_,
                     solution="Vs/Vp = Ns/Np.", difficulty="easy", tolerance=0.01)


@chapter("PHY12-07")
def lc_resonance(rng: random.Random):
    l, c = rng.choice([(1, 1), (0.1, 1e-5), (1e-3, 1e-6)])
    f = 1 / (2 * math.pi * math.sqrt(l * c))
    return numerical(f"Find the resonant frequency (in Hz) of an LC circuit with L = {l} H and C = {c} F.", round(f, 2), solution="f = 1/(2π√(LC)).", difficulty="medium", tolerance=0.05)


@chapter("PHY12-07")
def impedance(rng: random.Random):
    r, x, z = rng.choice([(3, 4, 5), (6, 8, 10), (5, 12, 13), (8, 15, 17)])
    return numerical(f"A series circuit has R = {r} Ω and net reactance {x} Ω. Find the impedance (in Ω).", z, solution="Z = √(R² + X²).", difficulty="easy")


@chapter("PHY12-07")
def power_factor(rng: random.Random):
    r, x, z = rng.choice([(3, 4, 5), (6, 8, 10), (5, 12, 13), (8, 15, 17)])
    return mcq(rng, f"An LCR circuit has R = {r} Ω and impedance {z} Ω. Its power factor is", F(r, z), [F(x, z), F(z, r), F(r, x)], solution="cos φ = R/Z.", difficulty="medium")


@chapter("PHY12-08")
def em_lambda(rng: random.Random):
    f = rng.choice([1e6, 3e6, 1e8, 3e8, 1e9, 3e10])
    return numerical(f"Find the wavelength (in m) of an electromagnetic wave of frequency {f:.0e} Hz.", 3e8 / f, solution="λ = c/f.", difficulty="easy", tolerance=0.0001)


@chapter("PHY12-08")
def em_order(rng: random.Random):
    order = ["radio waves", "microwaves", "infrared", "visible light", "ultraviolet", "X-rays", "gamma rays"]
    a, b = rng.sample(range(7), 2)
    longer = order[min(a, b)]
    return text_mcq(rng, f"Which has the longer wavelength: {order[a]} or {order[b]}?", longer, [order[max(a, b)], "both are equal", "it depends on the source"],
                    solution="Wavelength decreases from radio waves to gamma rays.")


@chapter("PHY12-08")
def em_use(rng: random.Random):
    use, wave = rng.choice([("radar and microwave ovens", "microwaves"), ("TV remote controls", "infrared"), ("checking bone fractures", "X-rays"),
                            ("sterilising surgical instruments", "ultraviolet"), ("treating cancer", "gamma rays"), ("radio and TV broadcasting", "radio waves")])
    return text_mcq(rng, f"Which electromagnetic waves are used for {use}?", wave, [w for w in ["microwaves", "infrared", "X-rays", "ultraviolet", "gamma rays", "radio waves"] if w != wave],
                    solution=f"{wave.capitalize()}.")


@chapter("PHY12-09")
def lens_maker_power(rng: random.Random):
    f1, f2 = rng.choice([(20, 20), (25, -50), (10, 40), (50, -25), (20, 30)])
    p = 100 / f1 + 100 / f2
    return numerical(f"Two thin lenses of focal lengths {f1} cm and {f2} cm are placed in contact. Find the power of the combination (in D).", p,
                     solution="P = P₁ + P₂ with P = 100/f(cm).", difficulty="medium", tolerance=0.01)


@chapter("PHY12-09")
def critical_angle(rng: random.Random):
    n, c = rng.choice([(2, 30), (math.sqrt(2), 45), (2 / math.sqrt(3), 60)])
    label = {2: "2", math.sqrt(2): "√2", 2 / math.sqrt(3): "2/√3"}[n]
    return numerical(f"Find the critical angle (in degrees) for light going from a medium of refractive index {label} to air.", c, solution="sin C = 1/n.", difficulty="medium")


@chapter("PHY12-09")
def microscope_mag(rng: random.Random):
    fe = rng.choice([2.5, 5, 10, 25])
    return numerical(f"A simple microscope (magnifying glass) has focal length {fe} cm. Find its magnifying power when the image is at the near point (D = 25 cm).", 1 + 25 / fe,
                     solution="m = 1 + D/f.", difficulty="medium", tolerance=0.01)


@chapter("PHY12-09")
def telescope(rng: random.Random):
    fo, fe = rng.choice([(100, 5), (150, 5), (200, 4), (120, 3), (90, 10)])
    return numerical(f"An astronomical telescope has objective focal length {fo} cm and eyepiece focal length {fe} cm. Find its magnifying power in normal adjustment.", fo / fe,
                     solution="m = f_o/f_e.", difficulty="easy", tolerance=0.01)


@chapter("PHY12-10")
def fringe(rng: random.Random):
    lam, d_, d = rng.choice([500, 600, 450, 700]), rng.choice([1, 1.5, 2]), rng.choice([0.5, 1, 2])
    beta = lam * 1e-9 * d_ / (d * 1e-3) * 1000
    return numerical(f"In Young's experiment λ = {lam} nm, the screen is {d_} m away and the slits are {d} mm apart. Find the fringe width (in mm).", beta,
                     solution="β = λD/d.", difficulty="medium", tolerance=0.001)


@chapter("PHY12-10")
def malus(rng: random.Random):
    ang = rng.choice([0, 30, 45, 60, 90])
    i0 = rng.choice([100, 200, 400])
    return numerical(f"Polarised light of intensity {i0} units passes through an analyser at {ang}° to its plane. Find the transmitted intensity.", round(i0 * math.cos(math.radians(ang)) ** 2, 6),
                     solution="I = I₀ cos²θ (Malus's law).", difficulty="medium", tolerance=0.01)


@chapter("PHY12-10")
def brewster(rng: random.Random):
    n, ang = rng.choice([(math.sqrt(3), 60), (1 / math.sqrt(3), 30)])  # n = 1 would mean no boundary at all
    label = {math.sqrt(3): "√3", 1 / math.sqrt(3): "1/√3"}[n]
    return numerical(f"Find Brewster's angle (in degrees) for a surface of refractive index {label} (relative to the first medium).", ang, solution="tan i_B = n.", difficulty="medium")


@chapter("PHY12-11")
def photo_ke(rng: random.Random):
    e, phi = rng.choice([(4, 2), (5, 2.5), (6, 4), (3.5, 2.3), (10, 4.5)])
    return numerical(f"Light of photon energy {e} eV falls on a metal of work function {phi} eV. Find the maximum kinetic energy of photoelectrons (in eV).", e - phi,
                     solution="K_max = hν − φ.", difficulty="easy", tolerance=0.001)


@chapter("PHY12-11")
def stopping_potential(rng: random.Random):
    e, phi = rng.choice([(4, 2), (5, 2.5), (6, 4), (3.5, 2.3)])
    return numerical(f"Photons of {e} eV hit a metal of work function {phi} eV. Find the stopping potential (in V).", e - phi, solution="eV₀ = K_max.", difficulty="easy", tolerance=0.001)


@chapter("PHY12-11")
def photon_energy(rng: random.Random):
    lam = rng.choice([310, 400, 496, 620, 248])
    return numerical(f"Find the energy (in eV) of a photon of wavelength {lam} nm. (hc ≈ 1240 eV nm)", 1240 / lam, solution="E = hc/λ.", difficulty="medium", tolerance=0.01)


@chapter("PHY12-11")
def debroglie_ratio(rng: random.Random):
    k = rng.choice([4, 9, 16])
    return numerical(f"The kinetic energy of an electron is made {k} times. By what factor does its de Broglie wavelength decrease?", math.sqrt(k), solution="λ = h/√(2mK) ∝ 1/√K.", difficulty="medium", tolerance=0.01)


@chapter("PHY12-12")
def bohr_energy(rng: random.Random):
    n = rng.randint(1, 6)
    return numerical(f"Find the energy (in eV) of the electron in the n = {n} level of hydrogen.", -13.6 / n**2, solution="Eₙ = −13.6/n² eV.", difficulty="easy", tolerance=0.01)


@chapter("PHY12-12")
def transition(rng: random.Random):
    a, b = sorted(rng.sample(range(1, 6), 2), reverse=True)
    return numerical(f"Find the energy (in eV) of the photon emitted when hydrogen's electron drops from n = {a} to n = {b}.", 13.6 * (1 / b**2 - 1 / a**2),
                     solution="ΔE = 13.6(1/n₁² − 1/n₂²).", difficulty="medium", tolerance=0.01)


@chapter("PHY12-12")
def radius_ratio(rng: random.Random):
    n = rng.randint(2, 6)
    return numerical(f"How many times larger is the n = {n} Bohr orbit than the n = 1 orbit in hydrogen?", n * n, solution="rₙ ∝ n².", difficulty="easy")


@chapter("PHY12-12")
def series_name(rng: random.Random):
    low, name = rng.choice([(1, "Lyman"), (2, "Balmer"), (3, "Paschen"), (4, "Brackett")])
    return text_mcq(rng, f"Transitions ending on n = {low} in hydrogen form the", f"{name} series", [f"{s} series" for s in ["Lyman", "Balmer", "Paschen", "Brackett", "Pfund"] if s != name],
                    solution=f"{name} series.")


@chapter("PHY12-13")
def half_life(rng: random.Random):
    t, k = rng.choice([2, 5, 10, 20]), rng.randint(1, 5)
    return mcq(rng, f"A sample has a half-life of {t} days. What fraction remains after {t * k} days?", F(1, 2**k), [F(1, 2 * k), F(1, 2 ** (k + 1)), F(k, 2**k) if k > 1 else F(1, 4)],
               solution=f"{k} half-lives: (1/2)^{k}.", difficulty="easy")


@chapter("PHY12-13")
def nucleus_counts(rng: random.Random):
    z, a, name = rng.choice([(92, 235, "U"), (92, 238, "U"), (6, 14, "C"), (26, 56, "Fe"), (82, 206, "Pb"), (88, 226, "Ra"), (8, 16, "O")])
    return numerical(f"How many neutrons are there in the nucleus of {name}-{a} (Z = {z})?", a - z, solution="N = A − Z.", difficulty="easy")


@chapter("PHY12-13")
def alpha_beta(rng: random.Random):
    z, a = rng.randint(80, 92), rng.randint(200, 238)
    kind = rng.choice(["alpha", "beta-minus"])
    nz, na = (z - 2, a - 4) if kind == "alpha" else (z + 1, a)
    return text_mcq(rng, f"A nucleus with Z = {z}, A = {a} emits one {kind} particle. The new nucleus has", f"Z = {nz}, A = {na}",
                    [f"Z = {z - 1}, A = {a}", f"Z = {z + 2}, A = {a + 4}", f"Z = {z}, A = {a - 4}"], solution="Alpha: Z − 2, A − 4. Beta-minus: Z + 1, A same.")


@chapter("PHY12-13")
def mass_energy(rng: random.Random):
    dm = rng.choice([0.001, 0.002, 0.01, 0.1])
    return numerical(f"How much energy (in MeV) corresponds to a mass of {dm} u? (1 u = 931.5 MeV)", dm * 931.5, solution="E = Δm × 931.5 MeV.", difficulty="easy", tolerance=0.01)


@chapter("PHY12-14")
def logic_gate(rng: random.Random):
    gate = rng.choice(["AND", "OR", "NAND", "NOR", "XOR"])
    a, b = rng.randint(0, 1), rng.randint(0, 1)
    out = {"AND": a & b, "OR": a | b, "NAND": 1 - (a & b), "NOR": 1 - (a | b), "XOR": a ^ b}[gate]
    return numerical(f"What is the output of {'an' if gate in ('AND', 'OR', 'XOR') else 'a'} {gate} gate when A = {a} and B = {b}?", out, solution=f"Use the {gate} truth table.", difficulty="easy")


@chapter("PHY12-14")
def dopant(rng: random.Random):
    el, kind = rng.choice([("phosphorus", "n-type"), ("arsenic", "n-type"), ("antimony", "n-type"), ("boron", "p-type"), ("aluminium", "p-type"), ("gallium", "p-type"), ("indium", "p-type")])
    return text_mcq(rng, f"Doping silicon with {el} produces a", f"{kind} semiconductor", [f"{k} semiconductor" for k in ["n-type", "p-type", "intrinsic"] if k != kind] + ["superconductor"],
                    solution="Pentavalent dopants give n-type; trivalent give p-type.")


@chapter("PHY12-14")
def rectifier_freq(rng: random.Random):
    f = rng.choice([50, 60])
    kind = rng.choice(["half-wave", "full-wave"])
    return numerical(f"A {kind} rectifier is fed with {f} Hz AC. What is the fundamental frequency (in Hz) of the output ripple?", f if kind == "half-wave" else 2 * f,
                     solution="Half-wave keeps one pulse per cycle; full-wave gives two.", difficulty="medium")


@chapter("PHY12-14")
def bias_state(rng: random.Random):
    p, n = rng.choice([("positive", "negative"), ("negative", "positive")])
    fwd = p == "positive"
    return text_mcq(rng, f"A p-n junction diode has its p-side connected to the {p} terminal and n-side to the {n} terminal. It is", "forward biased" if fwd else "reverse biased",
                    ["reverse biased" if fwd else "forward biased", "unbiased", "broken down"], solution="p to positive means forward bias.")


# ============ Chemistry 11/12 ============
@chapter("CHE11-01")
def molarity(rng: random.Random):
    f, m = rng.choice([("NaOH", 40), ("NaCl", 58.5), ("HCl", 36.5), ("KOH", 56), ("C6H12O6", 180)])
    n = rng.choice([0.1, 0.2, 0.5, 1])
    v = rng.choice([250, 500, 1000])
    return numerical(f"{n * m * v / 1000:g} g of {f} (M = {m} g/mol) is dissolved to make {v} mL of solution. Find the molarity (in M).", n,
                     solution="M = moles ÷ litres.", difficulty="medium", tolerance=0.001)


@chapter("CHE11-01")
def percent_comp(rng: random.Random):
    f, el, frac = rng.choice([("H₂O", "H", F(2, 18)), ("CO₂", "C", F(12, 44)), ("CH₄", "H", F(4, 16)), ("NH₃", "N", F(14, 17)), ("CaCO₃", "Ca", F(40, 100)), ("MgO", "Mg", F(24, 40))])
    return numerical(f"Find the mass percentage of {el} in {f}.", float(frac * 100), solution="(mass of element ÷ molar mass) × 100.", difficulty="medium", tolerance=0.05)


@chapter("CHE11-01")
def limiting(rng: random.Random):
    h2, o2 = rng.choice([(4, 4), (2, 2), (6, 2), (4, 1), (8, 3)])
    water = min(h2, 2 * o2)
    return numerical(f"{h2} mol H₂ reacts with {o2} mol O₂ (2H₂ + O₂ → 2H₂O). How many moles of water form?", water, solution="Find the limiting reagent.", difficulty="medium")


@chapter("CHE11-01")
def stp_volume(rng: random.Random):
    n = rng.choice([0.5, 1, 2, 0.25, 3])
    return numerical(f"What volume (in L) does {n} mol of an ideal gas occupy at STP (22.7 L/mol)?", n * 22.7, solution="V = n × 22.7 L.", difficulty="easy", tolerance=0.01)


@chapter("CHE11-01")
def empirical(rng: random.Random):
    mol, emp = rng.choice([("C₂H₄", "CH₂"), ("C₆H₁₂O₆", "CH₂O"), ("H₂O₂", "HO"), ("C₂H₆", "CH₃"), ("N₂O₄", "NO₂"), ("C₆H₆", "CH")])
    return text_mcq(rng, f"The empirical formula of {mol} is", emp, [e for e in ["CH₂", "CH₂O", "HO", "CH₃", "NO₂", "CH"] if e != emp], solution="Divide subscripts by their HCF.")


@chapter("CHE11-02")
def quantum_orbitals(rng: random.Random):
    n = rng.randint(1, 5)
    return numerical(f"How many orbitals are there in the shell with n = {n}?", n * n, solution="n² orbitals.", difficulty="easy")


@chapter("CHE11-02")
def electrons_shell(rng: random.Random):
    n = rng.randint(1, 5)
    return numerical(f"What is the maximum number of electrons in the shell with n = {n}?", 2 * n * n, solution="2n².", difficulty="easy")


@chapter("CHE11-02")
def nodes(rng: random.Random):
    n, l, name = rng.choice([(2, 0, "2s"), (3, 0, "3s"), (3, 1, "3p"), (4, 0, "4s"), (4, 1, "4p"), (4, 2, "4d"), (5, 2, "5d"), (3, 2, "3d"), (4, 3, "4f")])
    kind = rng.choice(["radial", "angular", "total"])
    v = {"radial": n - l - 1, "angular": l, "total": n - 1}[kind]
    return numerical(f"How many {kind} nodes does a {name} orbital have?", v, solution="Radial = n − l − 1, angular = l, total = n − 1.", difficulty="medium")


@chapter("CHE11-02")
def l_values(rng: random.Random):
    n = rng.randint(1, 5)
    return numerical(f"How many values can the azimuthal quantum number l take for n = {n}?", n, solution="l = 0 to n − 1.", difficulty="easy")


@chapter("CHE11-03")
def period_group(rng: random.Random):
    _sym, name, z, _a = rng.choice(ELEMENTS)
    sh = shells(z)
    period = len(sh)
    return numerical(f"In which period of the periodic table is {name} (Z = {z})?", period, solution="Period = number of occupied shells.", difficulty="easy")


@chapter("CHE11-03")
def trend(rng: random.Random):
    q, a = rng.choice([("Across a period from left to right, atomic radius generally", "decreases"), ("Down a group, atomic radius generally", "increases"),
                       ("Across a period from left to right, ionisation enthalpy generally", "increases"), ("Down a group, ionisation enthalpy generally", "decreases"),
                       ("Across a period from left to right, electronegativity generally", "increases"), ("Down a group, metallic character generally", "increases")])
    return text_mcq(rng, q, a, [x for x in ["increases", "decreases", "stays the same", "first increases then decreases"] if x != a], solution="Effective nuclear charge vs shells.")


@chapter("CHE11-03")
def isoelectronic(rng: random.Random):
    ions = [("Na⁺", 10), ("Mg²⁺", 10), ("F⁻", 10), ("O²⁻", 10), ("Ne", 10), ("Al³⁺", 10), ("K⁺", 18), ("Cl⁻", 18), ("Ar", 18), ("Ca²⁺", 18), ("S²⁻", 18)]
    a = rng.choice(ions)
    same = [i for i in ions if i[1] == a[1] and i != a]
    other = [i for i in ions if i[1] != a[1]]
    return text_mcq(rng, f"Which species is isoelectronic with {a[0]}?", rng.choice(same)[0], [o[0] for o in rng.sample(other, 3)], solution="Same number of electrons.")


@chapter("CHE11-04")
def bond_order(rng: random.Random):
    mol, bo = rng.choice([("O₂", 2), ("N₂", 3), ("F₂", 1), ("O₂⁺", 2.5), ("O₂⁻", 1.5), ("He₂⁺", 0.5), ("N₂⁺", 2.5), ("C₂", 2), ("B₂", 1), ("H₂", 1)])
    return numerical(f"Find the bond order of {mol} using molecular orbital theory.", bo, solution="(bonding − antibonding electrons)/2.", difficulty="medium", tolerance=0.001)


@chapter("CHE11-04")
def hybrid(rng: random.Random):
    mol, h = rng.choice([("CH₄", "sp³"), ("BF₃", "sp²"), ("BeCl₂", "sp"), ("NH₃", "sp³"), ("H₂O", "sp³"), ("C₂H₄ (each C)", "sp²"), ("C₂H₂ (each C)", "sp"), ("PCl₅", "sp³d"), ("SF₆", "sp³d²"), ("CO₂ (C)", "sp")])
    return text_mcq(rng, f"The hybridisation of the central atom in {mol} is", h, [x for x in ["sp", "sp²", "sp³", "sp³d", "sp³d²"] if x != h], solution="Count σ bonds + lone pairs.")


@chapter("CHE11-04")
def shape(rng: random.Random):
    mol, s = rng.choice([("CH₄", "tetrahedral"), ("NH₃", "trigonal pyramidal"), ("H₂O", "bent"), ("BF₃", "trigonal planar"), ("CO₂", "linear"), ("SF₆", "octahedral"),
                         ("PCl₅", "trigonal bipyramidal"), ("XeF₄", "square planar"), ("ClF₃", "T-shaped")])
    return text_mcq(rng, f"The shape of {mol} is", s, [x for x in ["tetrahedral", "trigonal pyramidal", "bent", "trigonal planar", "linear", "octahedral", "square planar"] if x != s],
                    solution="Use VSEPR theory.")


@chapter("CHE11-04")
def lone_pairs(rng: random.Random):
    mol, lp = rng.choice([("NH₃", 1), ("H₂O", 2), ("CH₄", 0), ("XeF₂", 3), ("XeF₄", 2), ("ClF₃", 2), ("SF₄", 1), ("BF₃", 0)])
    return numerical(f"How many lone pairs are there on the central atom of {mol}?", lp, solution="Valence electrons minus those used in bonds, divided by 2.", difficulty="medium")


@chapter("CHE11-05")
def gibbs(rng: random.Random):
    dh, ds, t = rng.choice([(-100, -0.2, 300), (50, 0.2, 400), (-40, 0.1, 298), (30, 0.05, 300), (-80, -0.1, 500)])
    return numerical(f"For a reaction ΔH = {dh} kJ/mol and ΔS = {ds} kJ/mol K. Find ΔG (in kJ/mol) at {t} K.", dh - t * ds, solution="ΔG = ΔH − TΔS.", difficulty="medium", tolerance=0.01)


@chapter("CHE11-05")
def spontaneity(rng: random.Random):
    dh, ds, ans = rng.choice([("negative", "positive", "spontaneous at all temperatures"), ("positive", "negative", "non-spontaneous at all temperatures"),
                              ("negative", "negative", "spontaneous only at low temperatures"), ("positive", "positive", "spontaneous only at high temperatures")])
    return text_mcq(rng, f"A reaction has ΔH {dh} and ΔS {ds}. It is", ans, [x for x in ["spontaneous at all temperatures", "non-spontaneous at all temperatures", "spontaneous only at low temperatures", "spontaneous only at high temperatures"] if x != ans],
                    solution="Use ΔG = ΔH − TΔS.")


@chapter("CHE11-05")
def hess(rng: random.Random):
    a, b = rng.randint(-400, -50), rng.randint(-300, 100)
    return numerical(f"Reaction 1 has ΔH = {a} kJ and reaction 2 has ΔH = {b} kJ. Find ΔH (in kJ) for reaction 1 + reaction 2.", a + b, solution="Hess's law: enthalpies add.", difficulty="easy")


@chapter("CHE11-05")
def equilibrium_temp(rng: random.Random):
    dh, ds = rng.choice([(30, 0.1), (40, 0.08), (60, 0.2), (45, 0.15)])
    return numerical(f"ΔH = {dh} kJ/mol and ΔS = {ds} kJ/mol K. Above what temperature (in K) does the reaction become spontaneous?", dh / ds,
                     solution="ΔG = 0 at T = ΔH/ΔS.", difficulty="medium", tolerance=0.01)


@chapter("CHE11-06")
def ph_strong(rng: random.Random):
    k = rng.randint(1, 5)
    kind = rng.choice(["HCl", "NaOH"])
    ph = k if kind == "HCl" else 14 - k
    conc = "10⁻" + str(k).translate(str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹"))
    return numerical(f"Find the pH of a {conc} M {kind} solution (25 °C).", ph, solution="pH = −log[H⁺]; pH + pOH = 14.", difficulty="easy")


@chapter("CHE11-06")
def kc_simple(rng: random.Random):
    a, b, c = rng.choice([0.1, 0.2, 0.5, 1]), rng.choice([0.1, 0.2, 0.5, 1]), rng.choice([0.2, 0.4, 1, 2])
    return numerical(f"For A + B ⇌ C at equilibrium, [A] = {a} M, [B] = {b} M and [C] = {c} M. Find Kc.", c / (a * b), solution="Kc = [C]/([A][B]).", difficulty="easy", tolerance=0.01)


@chapter("CHE11-06")
def ksp(rng: random.Random):
    s = rng.choice([1e-3, 2e-3, 1e-4, 1e-5])
    kind = rng.choice(["AB", "AB₂"])
    v = s * s if kind == "AB" else 4 * s**3
    return text_mcq(rng, f"A salt {kind} has solubility s = {s:.0e} mol/L. Its Ksp is", f"{v:.1e}", [f"{s:.1e}", f"{(s * s if kind != 'AB' else 4 * s ** 3):.1e}", f"{2 * s:.1e}"],
                    solution="AB: Ksp = s². AB₂: Ksp = 4s³.")


@chapter("CHE11-06")
def le_chatelier(rng: random.Random):
    change, ans = rng.choice([("adding more reactant", "forward direction"), ("removing product", "forward direction"), ("adding more product", "backward direction"),
                              ("increasing pressure for N₂ + 3H₂ ⇌ 2NH₃", "forward direction"), ("raising temperature for an exothermic reaction", "backward direction"),
                              ("adding a catalyst", "no shift; equilibrium is reached faster")])
    return text_mcq(rng, f"At equilibrium, the effect of {change} is a shift in the", ans, [x for x in ["forward direction", "backward direction", "no shift; equilibrium is reached faster"] if x != ans] + ["reaction stops completely"],
                    solution="Le Chatelier's principle.")


@chapter("CHE11-07")
def ox_number(rng: random.Random):
    sp, el, ox = rng.choice([("KMnO₄", "Mn", 7), ("K₂Cr₂O₇", "Cr", 6), ("H₂SO₄", "S", 6), ("HNO₃", "N", 5), ("NH₃", "N", -3), ("H₂O₂", "O", -1), ("Fe₂O₃", "Fe", 3),
                         ("SO₂", "S", 4), ("CO", "C", 2), ("NaH", "H", -1), ("ClO₃⁻", "Cl", 5), ("PO₄³⁻", "P", 5), ("Cr₂O₇²⁻", "Cr", 6), ("OF₂", "O", 2)])
    return numerical(f"What is the oxidation number of {el} in {sp}?", ox, solution="Sum of oxidation numbers equals the overall charge.", difficulty="medium")


@chapter("CHE11-07")
def oxidising_agent(rng: random.Random):
    rxn, agent = rng.choice([("Zn + Cu²⁺ → Zn²⁺ + Cu", "Cu²⁺"), ("2Na + Cl₂ → 2NaCl", "Cl₂"), ("Fe₂O₃ + 3CO → 2Fe + 3CO₂", "Fe₂O₃"), ("2Mg + O₂ → 2MgO", "O₂"),
                             ("H₂ + F₂ → 2HF", "F₂")])
    species = [s.strip() for s in rxn.replace("→", "+").split("+")]
    species = [s.lstrip("0123456789") for s in species]
    return text_mcq(rng, f"In {rxn}, the oxidising agent is", agent, [s for s in species if s != agent], solution="The oxidising agent is reduced (gains electrons).")


@chapter("CHE11-07")
def electrons_transferred(rng: random.Random):
    a, b, name = rng.choice([(7, 2, "MnO₄⁻ → Mn²⁺"), (6, 3, "Cr₂O₇²⁻ → Cr³⁺ (per Cr)"), (5, 2, "NO₃⁻ → NO₂... (per N, to +4)"), (0, 2, "Zn → Zn²⁺")])
    if "..." in name:
        return None
    return numerical(f"How many electrons are transferred per atom in {name}?", abs(a - b), solution="Change in oxidation number.", difficulty="medium")


@chapter("CHE11-08")
def iupac_alkane(rng: random.Random):
    n = rng.randint(1, 10)
    names = ["methane", "ethane", "propane", "butane", "pentane", "hexane", "heptane", "octane", "nonane", "decane"]
    return text_mcq(rng, f"The IUPAC name of the straight-chain alkane with {n} carbon atom{'s' if n > 1 else ''} is", names[n - 1], [x for x in names if x != names[n - 1]], solution="Use the word root for the number of carbons.")


@chapter("CHE11-08")
def carbocation_stability(rng: random.Random):
    return text_mcq(rng, "Which carbocation is the most stable?", "(CH₃)₃C⁺", ["CH₃⁺", "CH₃CH₂⁺", "(CH₃)₂CH⁺"], solution="Tertiary > secondary > primary > methyl (hyperconjugation and +I effect).")


@chapter("CHE11-08")
def functional_group(rng: random.Random):
    g, name = rng.choice([("–OH", "alcohol"), ("–CHO", "aldehyde"), ("–COOH", "carboxylic acid"), (">C=O (in chain)", "ketone"), ("–NH₂", "amine"), ("–COOR", "ester"), ("–O– (between two C)", "ether")])
    return text_mcq(rng, f"The functional group {g} is characteristic of", f"an {name}" if name[0] in "aeiou" else f"a {name}",
                    [f"an {n}" if n[0] in "aeiou" else f"a {n}" for n in ["alcohol", "aldehyde", "carboxylic acid", "ketone", "amine", "ester", "ether"] if n != name], solution=f"{g} → {name}.")


@chapter("CHE11-08")
def degree_unsat(rng: random.Random):
    c, h = rng.choice([(6, 6), (2, 4), (2, 2), (4, 8), (6, 12), (7, 8), (3, 4), (10, 8)])
    return numerical(f"Find the degree of unsaturation of CₓHᵧ with x = {c}, y = {h}.", (2 * c + 2 - h) // 2, solution="DU = (2C + 2 − H)/2.", difficulty="medium")


@chapter("CHE11-09")
def alkane_formula(rng: random.Random):
    n = rng.randint(1, 12)
    kind = rng.choice(["alkane", "alkene", "alkyne"])
    h = {"alkane": 2 * n + 2, "alkene": 2 * n, "alkyne": 2 * n - 2}[kind]
    if kind != "alkane" and n < 2:
        return None
    return numerical(f"How many hydrogen atoms are there in an open-chain {kind} with {n} carbon atoms?", h, solution="Alkane CₙH₂ₙ₊₂, alkene CₙH₂ₙ, alkyne CₙH₂ₙ₋₂.", difficulty="easy")


@chapter("CHE11-09")
def combustion_o2(rng: random.Random):
    n = rng.randint(1, 6)
    o2 = F(3 * n + 1, 2)
    return mcq(rng, f"How many moles of O₂ are needed to burn 1 mol of the alkane CₙH₂ₙ₊₂ with n = {n} completely?", o2, [o2 + 1, F(3 * n, 2), n + 1], solution="(3n + 1)/2 mol O₂.", difficulty="medium")


@chapter("CHE11-09")
def named_reaction(rng: random.Random):
    q, a = rng.choice([("Alkyl halide + sodium in dry ether gives an alkane", "Wurtz reaction"), ("Benzene + alkyl halide with anhydrous AlCl₃", "Friedel–Crafts alkylation"),
                       ("Addition of HBr to propene gives 2-bromopropane", "Markovnikov's rule"), ("Electrolysis of sodium ethanoate solution gives ethane", "Kolbe's electrolysis"),
                       ("Alkene + O₃ followed by Zn/H₂O", "ozonolysis")])
    return text_mcq(rng, f"{q}. This is", a, [x for x in ["Wurtz reaction", "Friedel–Crafts alkylation", "Markovnikov's rule", "Kolbe's electrolysis", "ozonolysis"] if x != a], solution=f"{a}.")


@chapter("CHE12-01")
def molality(rng: random.Random):
    f, m = rng.choice([("NaOH", 40), ("glucose", 180), ("urea", 60), ("NaCl", 58.5)])
    n, kg = rng.choice([0.1, 0.2, 0.5, 1]), rng.choice([0.25, 0.5, 1])
    return numerical(f"{n * m:g} g of {f} (M = {m} g/mol) is dissolved in {kg} kg of water. Find the molality (in mol/kg).", n / kg, solution="m = moles ÷ kg solvent.", difficulty="easy", tolerance=0.001)


@chapter("CHE12-01")
def raoult(rng: random.Random):
    p0, x = rng.choice([100, 200, 400, 760]), rng.choice([0.1, 0.2, 0.25, 0.5, 0.8])
    return numerical(f"The pure solvent has vapour pressure {p0} mm Hg and its mole fraction in a solution is {x}. Find the vapour pressure of the solution (in mm Hg).", p0 * x,
                     solution="p = x p⁰ (Raoult's law).", difficulty="easy", tolerance=0.01)


@chapter("CHE12-01")
def van_hoff(rng: random.Random):
    salt, i = rng.choice([("NaCl", 2), ("KCl", 2), ("CaCl₂", 3), ("K₂SO₄", 3), ("glucose", 1), ("AlCl₃", 4), ("urea", 1)])
    return numerical(f"What is the van 't Hoff factor i for {salt} in dilute aqueous solution (complete dissociation)?", i, solution="Count the particles formed.", difficulty="easy")


@chapter("CHE12-01")
def freezing(rng: random.Random):
    kf, m, i = 1.86, rng.choice([0.1, 0.2, 0.5, 1]), rng.choice([1, 2])
    return numerical(f"Find the depression in freezing point (in K) of a {m} m aqueous solution with i = {i}. (Kf = 1.86 K kg/mol)", i * kf * m,
                     solution="ΔTf = iKf m.", difficulty="medium", tolerance=0.001)


@chapter("CHE12-01")
def osmotic(rng: random.Random):
    c, t = rng.choice([0.1, 0.2, 0.5, 1]), rng.choice([300, 298, 310])
    return numerical(f"Find the osmotic pressure (in atm) of a {c} M non-electrolyte solution at {t} K. (R = 0.0821 L atm/mol K)", c * 0.0821 * t,
                     solution="π = CRT.", difficulty="medium", tolerance=0.01)


@chapter("CHE12-02")
def faraday_mass(rng: random.Random):
    metal, m, z = rng.choice([("copper", 63.5, 2), ("silver", 108, 1), ("zinc", 65, 2), ("aluminium", 27, 3)])
    q_f = rng.choice([0.5, 1, 2])
    return numerical(f"How many grams of {metal} (M = {m} g/mol, ion charge +{z}) are deposited by {q_f} F of charge?", q_f * m / z,
                     solution="Mass = (Q/F) × M/z.", difficulty="medium", tolerance=0.01)


@chapter("CHE12-02")
def cell_emf(rng: random.Random):
    a, b = rng.choice([(0.34, -0.76), (0.80, -0.44), (0.80, 0.34), (1.36, -0.76), (0.34, -2.37)])
    return numerical(f"E° (cathode) = {a} V and E° (anode) = {b} V. Find E°cell (in V).", round(a - b, 2), solution="E°cell = E°cathode − E°anode.", difficulty="easy", tolerance=0.001)


@chapter("CHE12-02")
def delta_g_cell(rng: random.Random):
    n, e = rng.randint(1, 3), rng.choice([0.5, 1.1, 1.56, 0.46, 2])
    return numerical(f"A cell reaction transfers {n} electrons with E°cell = {e} V. Find ΔG° (in kJ/mol). (F = 96 500 C/mol)", -n * 96500 * e / 1000,
                     solution="ΔG° = −nFE°.", difficulty="medium", tolerance=0.05)


@chapter("CHE12-02")
def charge_coulombs(rng: random.Random):
    i, t = rng.randint(1, 10), rng.choice([60, 300, 600, 3600, 965])
    return numerical(f"A current of {i} A flows for {t} s. How much charge (in C) passes?", i * t, solution="Q = It.", difficulty="easy")


@chapter("CHE12-03")
def first_order_half(rng: random.Random):
    k = rng.choice([0.0693, 0.693, 0.00693, 0.231])
    return numerical(f"A first-order reaction has k = {k} per minute. Find its half-life (in minutes).", 0.693 / k, solution="t½ = 0.693/k.", difficulty="easy", tolerance=0.01)


@chapter("CHE12-03")
def fraction_left(rng: random.Random):
    n = rng.randint(1, 6)
    return mcq(rng, f"For a first-order reaction, what fraction of the reactant remains after {n} half-lives?", F(1, 2**n), [F(1, 2 * n), F(n, 2**n) if n > 1 else F(1, 4), 1 - F(1, 2**n)],
               solution="(1/2)ⁿ.", difficulty="easy")


@chapter("CHE12-03")
def rate_order(rng: random.Random):
    order = rng.randint(0, 3)
    k = rng.choice([2, 3])
    return numerical(f"For a reaction of order {order} in A, the concentration of A is made {k} times. By what factor does the rate change?", k**order, solution="Rate ∝ [A]^order.", difficulty="easy")


@chapter("CHE12-03")
def units_k(rng: random.Random):
    order, unit = rng.choice([(0, "mol L⁻¹ s⁻¹"), (1, "s⁻¹"), (2, "L mol⁻¹ s⁻¹"), (3, "L² mol⁻² s⁻¹")])
    return text_mcq(rng, f"The unit of the rate constant for an order-{order} reaction is", unit, [u for u in ["mol L⁻¹ s⁻¹", "s⁻¹", "L mol⁻¹ s⁻¹", "L² mol⁻² s⁻¹"] if u != unit],
                    solution="k has units (mol L⁻¹)^(1 − n) s⁻¹.")


@chapter("CHE12-03")
def time_99(rng: random.Random):
    t_half = rng.choice([5, 10, 20, 30])
    return numerical(f"A first-order reaction has t½ = {t_half} min. Roughly how long (in min) does 99.9% completion take? (≈ 10 half-lives)", 10 * t_half,
                     solution="t(99.9%) ≈ 10 t½.", difficulty="medium")


@chapter("CHE12-04")
def unpaired_d(rng: random.Random):
    ion, n = rng.choice([("Fe³⁺", 5), ("Mn²⁺", 5), ("Fe²⁺", 4), ("Co²⁺", 3), ("Ni²⁺", 2), ("Cu²⁺", 1), ("Zn²⁺", 0), ("Cr³⁺", 3), ("Ti³⁺", 1), ("V³⁺", 2), ("Sc³⁺", 0)])
    return numerical(f"How many unpaired electrons are there in a free {ion} ion?", n, solution="Fill the 3d orbitals by Hund's rule.", difficulty="medium")


@chapter("CHE12-04")
def magnetic_moment(rng: random.Random):
    n = rng.randint(1, 5)
    return numerical(f"Find the spin-only magnetic moment (in BM) of an ion with {n} unpaired electrons.", math.sqrt(n * (n + 2)), solution="μ = √(n(n + 2)).", difficulty="medium", tolerance=0.01)


@chapter("CHE12-04")
def colourless(rng: random.Random):
    good = rng.choice(["Zn²⁺", "Sc³⁺", "Cu⁺", "Ti⁴⁺"])
    return text_mcq(rng, "Which ion is colourless in aqueous solution?", good, ["Cu²⁺", "Fe³⁺", "Ni²⁺", "Co²⁺", "Cr³⁺"], solution="d⁰ and d¹⁰ ions have no d–d transitions.")


@chapter("CHE12-05")
def coord_number(rng: random.Random):
    cx, cn = rng.choice([("[Co(NH₃)₆]³⁺", 6), ("[Ni(CO)₄]", 4), ("[Fe(CN)₆]⁴⁻", 6), ("[Cu(NH₃)₄]²⁺", 4), ("[Co(en)₃]³⁺", 6), ("[Pt(NH₃)₂Cl₂]", 4), ("[Fe(C₂O₄)₃]³⁻", 6), ("[Ag(NH₃)₂]⁺", 2)])
    return numerical(f"What is the coordination number of the metal in {cx}?", cn, solution="Count donor atoms (en and oxalate are bidentate).", difficulty="medium")


@chapter("CHE12-05")
def ox_state_complex(rng: random.Random):
    cx, ox = rng.choice([("[Co(NH₃)₆]³⁺", 3), ("[Fe(CN)₆]⁴⁻", 2), ("[Fe(CN)₆]³⁻", 3), ("[Ni(CO)₄]", 0), ("[Cu(NH₃)₄]²⁺", 2), ("[PtCl₄]²⁻", 2), ("[Cr(H₂O)₆]³⁺", 3), ("K₃[Fe(C₂O₄)₃]", 3)])
    return numerical(f"What is the oxidation state of the metal in {cx}?", ox, solution="Charge of complex = metal + ligand charges.", difficulty="medium")


@chapter("CHE12-05")
def denticity(rng: random.Random):
    lig, d = rng.choice([("NH₃", "monodentate"), ("en (ethane-1,2-diamine)", "bidentate"), ("C₂O₄²⁻ (oxalate)", "bidentate"), ("EDTA⁴⁻", "hexadentate"), ("Cl⁻", "monodentate"), ("H₂O", "monodentate")])
    return text_mcq(rng, f"The ligand {lig} is", d, [x for x in ["monodentate", "bidentate", "tridentate", "hexadentate"] if x != d], solution="Count the donor atoms.")


@chapter("CHE12-05")
def cfse_count(rng: random.Random):
    n = rng.randint(1, 3)
    return mcq(rng, f"In an octahedral field, what is the CFSE for a d^{n} ion (in units of Δₒ)?", F(-2 * n, 5), [F(2 * n, 5), F(-3 * n, 5), F(-n, 5)], solution="Each t₂g electron contributes −0.4Δₒ.", difficulty="hard")


@chapter("CHE12-06")
def sn_type(rng: random.Random):
    sub, mech = rng.choice([("CH₃Br", "SN2"), ("(CH₃)₃CBr", "SN1"), ("CH₃CH₂Cl", "SN2"), ("(CH₃)₃CCl", "SN1"), ("C₆H₅CH₂Cl in a polar protic solvent", "SN1")])
    return text_mcq(rng, f"{sub} reacts with aqueous OH⁻ mainly by", mech, [m for m in ["SN1", "SN2", "E1", "free-radical substitution"] if m != mech], solution="Primary → SN2; tertiary → SN1 (stable carbocation).")


@chapter("CHE12-06")
def halo_reaction(rng: random.Random):
    q, a = rng.choice([("Alkyl chloride + NaI in acetone → alkyl iodide", "Finkelstein reaction"), ("Alkyl bromide + AgF → alkyl fluoride", "Swarts reaction"),
                       ("Benzenediazonium chloride + CuCl → chlorobenzene", "Sandmeyer reaction"), ("Haloalkane + alcoholic KOH → alkene", "dehydrohalogenation")])
    return text_mcq(rng, f"{q}. This is the", a, [x for x in ["Finkelstein reaction", "Swarts reaction", "Sandmeyer reaction", "dehydrohalogenation"] if x != a], solution=f"{a}.")


@chapter("CHE12-07")
def alcohol_class(rng: random.Random):
    alc, c = rng.choice([("ethanol", "primary"), ("propan-2-ol", "secondary"), ("2-methylpropan-2-ol", "tertiary"), ("methanol", "primary"), ("butan-2-ol", "secondary")])
    return text_mcq(rng, f"{alc.capitalize()} is a", f"{c} alcohol", [f"{x} alcohol" for x in ["primary", "secondary", "tertiary"] if x != c] + ["phenol"], solution="Count alkyl groups on the C bearing –OH.")


@chapter("CHE12-07")
def acidity_order(rng: random.Random):
    return text_mcq(rng, "Which is the most acidic?", "2,4,6-trinitrophenol (picric acid)", ["phenol", "ethanol", "p-nitrophenol", "p-cresol"],
                    solution="More nitro groups stabilise the phenoxide ion more.")


@chapter("CHE12-08")
def carbonyl_test(rng: random.Random):
    test, gives = rng.choice([("Tollens' test", "aldehydes (silver mirror)"), ("Fehling's test", "aliphatic aldehydes (red precipitate)"), ("iodoform test", "methyl ketones and ethanal")])
    return text_mcq(rng, f"A positive {test} is shown by", gives, [x for x in ["aldehydes (silver mirror)", "aliphatic aldehydes (red precipitate)", "methyl ketones and ethanal", "all ketones"] if x != gives],
                    solution=f"{test}: {gives}.")


@chapter("CHE12-08")
def named_carbonyl(rng: random.Random):
    q, a = rng.choice([("Two molecules of an aldehyde with α-H in dilute base", "aldol condensation"), ("Aldehyde without α-H in concentrated base", "Cannizzaro reaction"),
                       ("C=O → CH₂ with Zn-Hg/HCl", "Clemmensen reduction"), ("C=O → CH₂ with NH₂NH₂/KOH", "Wolff–Kishner reduction"), ("Acid + alcohol with conc. H₂SO₄", "esterification")])
    return text_mcq(rng, f"{q} undergoes", a, [x for x in ["aldol condensation", "Cannizzaro reaction", "Clemmensen reduction", "Wolff–Kishner reduction", "esterification"] if x != a], solution=f"{a}.")


@chapter("CHE12-09")
def amine_class(rng: random.Random):
    am, c = rng.choice([("CH₃NH₂", "primary"), ("(CH₃)₂NH", "secondary"), ("(CH₃)₃N", "tertiary"), ("C₆H₅NH₂", "primary"), ("C₂H₅NHCH₃", "secondary")])
    return text_mcq(rng, f"{am} is a", f"{c} amine", [f"{x} amine" for x in ["primary", "secondary", "tertiary"] if x != c] + ["quaternary salt"], solution="Count alkyl/aryl groups on N.")


@chapter("CHE12-09")
def amine_test(rng: random.Random):
    q, a = rng.choice([("Hinsberg's reagent distinguishes", "primary, secondary and tertiary amines"), ("The carbylamine test is given by", "primary amines only"),
                       ("Aniline with NaNO₂/HCl at 0–5 °C gives", "benzenediazonium chloride"), ("Gabriel phthalimide synthesis gives", "primary amines")])
    return text_mcq(rng, q, a, [x for x in ["primary, secondary and tertiary amines", "primary amines only", "benzenediazonium chloride", "primary amines", "tertiary amines only"] if x != a], solution=f"{a}.")


@chapter("CHE12-10")
def sugar_units(rng: random.Random):
    s, u = rng.choice([("sucrose", "glucose + fructose"), ("maltose", "glucose + glucose"), ("lactose", "glucose + galactose"), ("starch", "many glucose units"), ("cellulose", "many glucose units")])
    return text_mcq(rng, f"On hydrolysis, {s} gives", u, [x for x in ["glucose + fructose", "glucose + glucose", "glucose + galactose", "many glucose units", "fructose only"] if x != u], solution=f"{s.capitalize()} → {u}.")


@chapter("CHE12-10")
def vitamin_def(rng: random.Random):
    v, d = rng.choice([("vitamin A", "night blindness"), ("vitamin B₁", "beriberi"), ("vitamin C", "scurvy"), ("vitamin D", "rickets"), ("vitamin K", "delayed blood clotting"), ("vitamin B₁₂", "pernicious anaemia")])
    return text_mcq(rng, f"Deficiency of {v} causes", d, [x for x in ["night blindness", "beriberi", "scurvy", "rickets", "delayed blood clotting", "pernicious anaemia"] if x != d], solution=f"{v}: {d}.")


@chapter("CHE12-10")
def peptide_bonds(rng: random.Random):
    n = rng.randint(2, 20)
    return numerical(f"How many peptide bonds are there in a linear chain of {n} amino acids?", n - 1, solution="n − 1.", difficulty="easy")


@chapter("CHE12-10")
def base_pair(rng: random.Random):
    b, p = rng.choice([("adenine (in DNA)", "thymine"), ("guanine", "cytosine"), ("adenine (in RNA)", "uracil"), ("cytosine", "guanine")])
    return text_mcq(rng, f"In nucleic acids, {b} pairs with", p, [x for x in ["thymine", "cytosine", "uracil", "guanine", "adenine"] if x != p], solution="A–T (A–U in RNA) and G–C.")


# ---------- more numeric variety for physics chapters ----------
@chapter("PHY12-07")
def xl(rng: random.Random):
    f, l = rng.choice([50, 60, 100, 200, 500, 1000]), rng.choice([0.01, 0.05, 0.1, 0.2, 0.5, 1])
    return numerical(f"Find the inductive reactance (in Ω) of a {l} H inductor at {f} Hz.", 2 * math.pi * f * l, solution="X_L = 2πfL.", difficulty="easy", tolerance=0.05)


@chapter("PHY12-07")
def xc(rng: random.Random):
    f, c = rng.choice([50, 60, 100, 500, 1000]), rng.choice([1, 2, 5, 10, 20, 50, 100])
    return numerical(f"Find the capacitive reactance (in Ω) of a {c} μF capacitor at {f} Hz.", 1 / (2 * math.pi * f * c * 1e-6), solution="X_C = 1/(2πfC).", difficulty="easy", tolerance=0.05)


@chapter("PHY12-07")
def ac_power(rng: random.Random):
    v, i, pf = rng.choice([100, 110, 220, 230, 240]), rng.choice([0.5, 1, 2, 4, 5, 10]), rng.choice([0.5, 0.6, 0.8, 0.9, 1])
    return numerical(f"An AC circuit has V_rms = {v} V, I_rms = {i} A and power factor {pf}. Find the average power (in W).", v * i * pf, solution="P = V_rms I_rms cos φ.", difficulty="easy", tolerance=0.01)


@chapter("PHY12-07")
def irms_resistor(rng: random.Random):
    v, r = rng.choice([110, 220, 230, 240]), rng.choice([10, 20, 44, 50, 55, 100, 110])
    return numerical(f"A {r} Ω resistor is connected to a {v} V (rms) AC supply. Find the rms current (in A).", v / r, solution="I = V/R.", difficulty="easy", tolerance=0.01)


@chapter("PHY12-07")
def transformer_current(rng: random.Random):
    np_, ns, ip = rng.choice([(100, 500), (200, 50), (500, 100), (100, 1000), (400, 100)]) + (rng.choice([1, 2, 4, 5, 10]),)
    return numerical(f"An ideal transformer has {np_} primary and {ns} secondary turns. The primary current is {ip} A. Find the secondary current (in A).", ip * np_ / ns,
                     solution="Is/Ip = Np/Ns.", difficulty="medium", tolerance=0.01)


@chapter("PHY12-07")
def transformer_eff(rng: random.Random):
    pin, pout = rng.choice([(1000, 900), (500, 450), (2000, 1900), (800, 760), (1500, 1200)])
    return numerical(f"A transformer takes {pin} W and delivers {pout} W. Find its efficiency (in %).", 100 * pout / pin, solution="η = P_out/P_in × 100.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-12")
def vrms_calc(rng: random.Random):
    gas, m = rng.choice([("H₂", 0.002), ("He", 0.004), ("N₂", 0.028), ("O₂", 0.032), ("CO₂", 0.044)])
    t = rng.choice([200, 250, 273, 300, 400, 500, 600])
    return numerical(f"Find the rms speed (in m/s) of {gas} molecules (M = {m} kg/mol) at {t} K. (R = 8.31 J/mol K)", math.sqrt(3 * 8.31 * t / m),
                     solution="v_rms = √(3RT/M).", difficulty="medium", tolerance=1)


@chapter("PHY11-12")
def avg_ke_molecule(rng: random.Random):
    t = rng.choice([100, 200, 273, 300, 400, 500, 1000])
    return numerical(f"Find the average translational kinetic energy of a gas molecule at {t} K (in units of 10⁻²¹ J). (k = 1.38 × 10⁻²³ J/K)", 1.5 * 1.38e-23 * t / 1e-21,
                     solution="KE = (3/2)kT.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-12")
def ideal_gas_moles(rng: random.Random):
    p, v, t = rng.choice([1e5, 2e5, 5e4]), rng.choice([0.01, 0.02, 0.05, 0.1]), rng.choice([250, 300, 400, 500])
    return numerical(f"How many moles of an ideal gas occupy {v} m³ at {p:.0e} Pa and {t} K? (R = 8.31 J/mol K)", p * v / (8.31 * t), solution="n = PV/RT.", difficulty="medium", tolerance=0.01)


@chapter("PHY11-12")
def pressure_temp(rng: random.Random):
    p1, t1, t2 = rng.choice([1, 2, 3]), rng.choice([200, 250, 300]), rng.choice([400, 450, 600, 750])
    return numerical(f"A gas at {p1} atm and {t1} K is heated at constant volume to {t2} K. Find the new pressure (in atm).", p1 * t2 / t1, solution="P ∝ T at constant V.", difficulty="easy", tolerance=0.01)


@chapter("PHY11-12")
def molar_heat(rng: random.Random):
    f = rng.choice([3, 5, 6])
    kind = {3: "monatomic", 5: "diatomic", 6: "polyatomic (non-linear)"}[f]
    q = rng.choice(["Cv", "Cp"])
    val = f / 2 if q == "Cv" else f / 2 + 1
    return numerical(f"For a {kind} ideal gas (no vibrational modes), find the molar heat capacity {q} in units of R.", val, solution="Cv = (f/2)R, Cp = Cv + R.", difficulty="medium", tolerance=0.001)


@chapter("PHY12-12")
def lambda_hydrogen(rng: random.Random):
    a, b = sorted(rng.sample(range(1, 7), 2))
    inv = 1.097e7 * (1 / a**2 - 1 / b**2)
    return numerical(f"Find the wavelength (in nm) of the line emitted when hydrogen's electron drops from n = {b} to n = {a}. (R = 1.097 × 10⁷ m⁻¹)", 1e9 / inv,
                     solution="1/λ = R(1/n₁² − 1/n₂²).", difficulty="hard", tolerance=1)


@chapter("PHY12-12")
def hydrogenlike(rng: random.Random):
    z, n = rng.choice([(2, 1), (2, 2), (3, 1), (3, 2), (1, 3), (4, 2)])
    return numerical(f"Find the energy (in eV) of level n = {n} of a hydrogen-like ion with Z = {z}.", -13.6 * z * z / n**2, solution="Eₙ = −13.6 Z²/n² eV.", difficulty="medium", tolerance=0.01)


@chapter("PHY12-12")
def ionisation(rng: random.Random):
    n = rng.randint(1, 5)
    return numerical(f"How much energy (in eV) is needed to ionise a hydrogen atom whose electron is in level n = {n}?", 13.6 / n**2, solution="E = 13.6/n² eV.", difficulty="easy", tolerance=0.01)


@chapter("PHY12-12")
def lines_count(rng: random.Random):
    n = rng.randint(2, 8)
    return numerical(f"Hydrogen atoms are excited to level n = {n}. How many different spectral lines can they emit while returning to n = 1?", n * (n - 1) // 2, solution="n(n − 1)/2.", difficulty="medium")


@chapter("PHY12-11")
def threshold_lambda(rng: random.Random):
    phi = rng.choice([2, 2.3, 2.5, 3.1, 4, 4.5, 5])
    return numerical(f"A metal has work function {phi} eV. Find its threshold wavelength (in nm). (hc ≈ 1240 eV nm)", 1240 / phi, solution="λ₀ = hc/φ.", difficulty="medium", tolerance=0.5)


@chapter("PHY12-11")
def photon_count(rng: random.Random):
    p, lam = rng.choice([1, 2, 5, 10]), rng.choice([400, 500, 600, 620, 660])
    e = 1240 / lam * 1.6e-19
    return numerical(f"A {p} W source emits light of {lam} nm. How many photons does it emit per second (in units of 10¹⁸)?", p / e / 1e18,
                     solution="N = P/(hc/λ).", difficulty="hard", tolerance=0.01)


@chapter("PHY12-11")
def debroglie_electron(rng: random.Random):
    v = rng.choice([100, 150, 400, 600, 900, 2500, 10000])
    return numerical(f"An electron is accelerated through {v} V. Find its de Broglie wavelength (in nm). (λ ≈ 1.227/√V nm)", 1.227 / math.sqrt(v),
                     solution="λ = 1.227/√V nm.", difficulty="medium", tolerance=0.001)


@chapter("PHY12-08")
def em_freq(rng: random.Random):
    lam = rng.choice([1, 3, 10, 30, 300, 0.03, 0.003])
    return numerical(f"An electromagnetic wave has wavelength {lam} m. Find its frequency (in MHz).", 300 / lam, solution="f = c/λ.", difficulty="easy", tolerance=0.01)


@chapter("PHY12-08")
def em_amplitude(rng: random.Random):
    e0 = rng.choice([3, 6, 30, 60, 300, 600, 900])
    return numerical(f"The electric field amplitude of an EM wave is {e0} V/m. Find the magnetic field amplitude (in units of 10⁻⁸ T).", e0 / 3e8 / 1e-8, solution="B₀ = E₀/c.", difficulty="medium", tolerance=0.001)


@chapter("PHY12-14")
def transistor_beta(rng: random.Random):
    ib, beta = rng.choice([10, 20, 40, 50]), rng.choice([50, 80, 100, 150, 200])
    return numerical(f"A transistor has current gain β = {beta}. If the base current is {ib} μA, find the collector current (in mA).", beta * ib / 1000, solution="I_C = βI_B.", difficulty="easy", tolerance=0.001)


@chapter("PHY12-14")
def three_input(rng: random.Random):
    a, b, c = (rng.randint(0, 1) for _ in range(3))
    gate = rng.choice(["AND", "OR", "NAND", "NOR"])
    out = {"AND": a & b & c, "OR": a | b | c, "NAND": 1 - (a & b & c), "NOR": 1 - (a | b | c)}[gate]
    return numerical(f"What is the output of a 3-input {gate} gate with inputs {a}, {b}, {c}?", out, solution=f"Apply the {gate} rule to all inputs.", difficulty="easy")


@chapter("PHY12-10")
def single_slit(rng: random.Random):
    lam, a, d = rng.choice([500, 600, 450]), rng.choice([0.1, 0.2, 0.5]), rng.choice([1, 2])
    return numerical(f"Light of {lam} nm passes through a slit {a} mm wide onto a screen {d} m away. Find the width of the central maximum (in mm).", 2 * lam * 1e-9 * d / (a * 1e-3) * 1000,
                     solution="Width = 2λD/a.", difficulty="hard", tolerance=0.01)


@chapter("PHY12-10")
def path_diff_phase(rng: random.Random):
    k = rng.choice([F(1, 4), F(1, 2), F(1), F(3, 2), F(2), F(5, 2)])

    def pi(fr: F) -> str:
        if fr == 1:
            return "π"
        if fr.denominator == 1:
            return f"{fr.numerator}π"
        return f"{'' if fr.numerator == 1 else fr.numerator}π/{fr.denominator}"

    right = pi(2 * k)
    wrong = [pi(x) for x in (k, 4 * k, k / 2) if pi(x) != right]
    return mcq(rng, f"A path difference of {fmt(k)}λ between two waves corresponds to what phase difference?", right, wrong,
               solution="Phase difference = (2π/λ) × path difference.", difficulty="medium")
