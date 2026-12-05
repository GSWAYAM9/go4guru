"""Chemistry 11–12 and Physics 12 templates with answers computed in code (ADR-023, verification pass).

These replace licensed items that were damaged in conversion. Every answer is derived here from
first principles or from small tables of real species (complexes, ions, molecules) whose values
are themselves computed (oxidation state from ligand charges, bond order from MO filling, …).
"""

from __future__ import annotations

import math
import random
from fractions import Fraction as F

from gen_core import chapter, mcq, numerical
from gen_sci10 import atoms, text_mcq

SUP = str.maketrans("0123456789+-", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻")


def charge(n: int) -> str:
    if n == 0:
        return ""
    return (("" if abs(n) == 1 else str(abs(n))) + ("+" if n > 0 else "-")).translate(SUP)


# =========================================================================== CHE12-03 Kinetics
@chapter("CHE12-03")
def first_order_half_life(rng: random.Random):
    k = rng.choice([0.01, 0.02, 0.0231, 0.0693, 0.1, 0.231, 0.693, 1.386])
    return numerical(f"A first-order reaction has rate constant k = {k:g} min⁻¹. Find its half-life (in min). (ln 2 = 0.693)",
                     round(0.693 / k, 3), solution="t½ = 0.693/k for a first-order reaction.", difficulty="easy", tolerance=0.01, unit="min")


@chapter("CHE12-03")
def k_from_half_life(rng: random.Random):
    t = rng.choice([10, 20, 30, 69.3, 100, 138.6, 346.5, 693])
    return numerical(f"The half-life of a first-order reaction is {t:g} s. Find its rate constant (in s⁻¹). (ln 2 = 0.693)",
                     round(0.693 / t, 6), solution="k = 0.693/t½.", difficulty="easy", tolerance=0.0001)


@chapter("CHE12-03")
def fraction_left(rng: random.Random):
    t_half = rng.choice([5, 10, 15, 20, 30])
    n = rng.randint(1, 5)
    return mcq(rng, f"A first-order reaction has a half-life of {t_half} min. What fraction of the reactant remains after {n * t_half} min?",
               F(1, 2 ** n), [F(1, 2 ** (n + 1)), F(1, 2 ** max(n - 1, 0)) if n > 1 else F(3, 4), F(1, 2 * n + 1), F(n, 2 ** (n + 1))],
               solution=f"{n} half-lives pass, so (1/2)^{n} remains.", difficulty="medium")


@chapter("CHE12-03")
def completion_time(rng: random.Random):
    pct, n = rng.choice([(75, 2), (87.5, 3), (93.75, 4), (50, 1)])
    t_half = rng.choice([10, 12, 20, 25, 30, 45])
    return numerical(f"For a first-order reaction with half-life {t_half} min, how long (in min) does it take to reach {pct:g}% completion?",
                     n * t_half, solution=f"{pct:g}% completion = {n} half-lives.", difficulty="medium", tolerance=0.01, unit="min")


@chapter("CHE12-03")
def order_from_rate(rng: random.Random):
    order = rng.choice([0, 1, 2, 3])
    f = rng.choice([2, 3, 4])
    factor = f ** order
    effect = "the rate does not change" if factor == 1 else f"the rate becomes {factor} times"
    return mcq(rng, f"When the concentration of a reactant is increased {f} times, {effect}. The order with respect to it is",
               order, [x for x in (0, 1, 2, 3, F(1, 2)) if x != order], solution=f"Rate ∝ [A]ⁿ: {f}ⁿ = {factor}, so n = {order}.", difficulty="medium")


@chapter("CHE12-03")
def rate_change(rng: random.Random):
    order = rng.choice([1, 2, 3])
    f = rng.choice([2, 3, 4])
    return numerical(f"A reaction is of order {order} in A. By what factor does its rate change if [A] is made {f} times?", f ** order,
                     solution=f"Rate ∝ [A]^{order}: {f}^{order} = {f ** order}.", difficulty="easy", tolerance=0.01)


@chapter("CHE12-03")
def k_units(rng: random.Random):
    units = {0: "mol L⁻¹ s⁻¹", 1: "s⁻¹", 2: "L mol⁻¹ s⁻¹", 3: "L² mol⁻² s⁻¹"}
    n = rng.choice(list(units))
    names = {0: "zero", 1: "first", 2: "second", 3: "third"}
    return text_mcq(rng, f"The unit of the rate constant of a {names[n]}-order reaction is", units[n], [v for k, v in units.items() if k != n],
                    solution="k has units (mol L⁻¹)^(1−n) s⁻¹.", difficulty="medium")


@chapter("CHE12-03")
def temp_rule(rng: random.Random):
    rise = rng.choice([10, 20, 30, 40])
    return numerical(f"If the rate of a reaction doubles for every 10 °C rise, by what factor does it increase when the temperature rises by {rise} °C?",
                     2 ** (rise // 10), solution=f"2^({rise}/10) = {2 ** (rise // 10)}.", difficulty="easy", tolerance=0.01)


@chapter("CHE12-03")
def zero_order_half(rng: random.Random):
    a0 = rng.choice([0.2, 0.4, 0.5, 0.8, 1.0, 2.0])
    k = rng.choice([0.01, 0.02, 0.05, 0.1])
    return numerical(f"A zero-order reaction has [A]₀ = {a0:g} mol L⁻¹ and k = {k:g} mol L⁻¹ s⁻¹. Find its half-life (in s).",
                     round(a0 / (2 * k), 4), solution="t½ = [A]₀/2k for a zero-order reaction.", difficulty="medium", tolerance=0.01, unit="s")


# =========================================================================== CHE12-05 Coordination
LIGANDS = {"NH₃": (0, 1), "H₂O": (0, 1), "CN": (-1, 1), "Cl": (-1, 1), "en": (0, 2), "C₂O₄": (-2, 2), "CO": (0, 1),
           "NO₂": (-1, 1), "EDTA": (-4, 6), "F": (-1, 1), "OH": (-1, 1), "SCN": (-1, 1)}
GROUP = {"Ti": 4, "V": 5, "Cr": 6, "Mn": 7, "Fe": 8, "Co": 9, "Ni": 10, "Cu": 11, "Zn": 12, "Pt": 10, "Ag": 11, "Pd": 10}
# Real complexes: metal, [(ligand, count)], overall charge.
COMPLEXES = [
    ("Fe", [("CN", 6)], -4), ("Fe", [("CN", 6)], -3), ("Co", [("NH₃", 6)], 3), ("Co", [("NH₃", 5), ("Cl", 1)], 2),
    ("Co", [("en", 3)], 3), ("Ni", [("CO", 4)], 0), ("Ni", [("CN", 4)], -2), ("Ni", [("Cl", 4)], -2), ("Cu", [("NH₃", 4)], 2),
    ("Cr", [("H₂O", 6)], 3), ("Pt", [("NH₃", 2), ("Cl", 2)], 0), ("Ag", [("NH₃", 2)], 1), ("Zn", [("NH₃", 4)], 2),
    ("Co", [("NH₃", 4), ("Cl", 2)], 1), ("Fe", [("C₂O₄", 3)], -3), ("Cr", [("C₂O₄", 3)], -3), ("Co", [("Cl", 4)], -2),
    ("Mn", [("CN", 6)], -3), ("Fe", [("H₂O", 6)], 2), ("Ti", [("H₂O", 6)], 3), ("Cr", [("NH₃", 6)], 3),
    ("Co", [("NH₃", 5), ("NO₂", 1)], 2), ("Pt", [("en", 2), ("Cl", 2)], 2), ("Fe", [("CO", 5)], 0), ("Co", [("EDTA", 1)], -1),
    ("Ni", [("en", 3)], 2), ("Cu", [("CN", 4)], -3), ("Pt", [("Cl", 4)], -2), ("Co", [("H₂O", 6)], 2), ("Mn", [("H₂O", 6)], 2),
    ("Fe", [("SCN", 1), ("H₂O", 5)], 2), ("Co", [("F", 6)], -3), ("Cr", [("CO", 6)], 0), ("Co", [("en", 2), ("Cl", 2)], 1),
]


def lig_text(name: str, n: int) -> str:
    # Conventional notation: polyatomic ligands in brackets, ligand charges not written.
    body = name if name in ("Cl", "F") else f"({name})"
    return body + (str(n).translate(str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")) if n > 1 else "")


def complex_text(m: str, ligs: list, q: int) -> str:
    return "[" + m + "".join(lig_text(n, k) for n, k in ligs) + "]" + charge(q)


def ox_state(ligs: list, q: int) -> int:
    return q - sum(LIGANDS[n][0] * k for n, k in ligs)


@chapter("CHE12-05")
def complex_ox(rng: random.Random):
    m, ligs, q = rng.choice(COMPLEXES)
    ox = ox_state(ligs, q)
    return mcq(rng, f"What is the oxidation state of {m} in {complex_text(m, ligs, q)}?", ox, [ox + 1, ox - 1, ox + 2, -ox if ox else 3],
               solution="Oxidation state = charge of the complex − sum of ligand charges.", difficulty="medium")


@chapter("CHE12-05")
def complex_cn(rng: random.Random):
    m, ligs, q = rng.choice(COMPLEXES)
    cn = sum(LIGANDS[n][1] * k for n, k in ligs)
    return mcq(rng, f"What is the coordination number of {m} in {complex_text(m, ligs, q)}?", cn,
               [x for x in (2, 3, 4, 5, 6, 8) if x != cn], solution="Add the donor atoms: en and C₂O₄²⁻ are didentate, EDTA⁴⁻ hexadentate.",
               difficulty="medium")


@chapter("CHE12-05")
def complex_d(rng: random.Random):
    m, ligs, q = rng.choice(COMPLEXES)
    d = GROUP[m] - ox_state(ligs, q)
    return mcq(rng, f"How many d electrons does the central metal ion have in {complex_text(m, ligs, q)}?", d,
               [x for x in range(0, 11) if x != d][:6], solution=f"{m} is in group {GROUP[m]}; dⁿ = group number − oxidation state.",
               difficulty="hard")


@chapter("CHE12-05")
def denticity(rng: random.Random):
    name = rng.choice(["en", "C₂O₄", "EDTA", "NH₃", "CN", "H₂O"])
    q, d = LIGANDS[name]
    label = {1: "monodentate", 2: "didentate", 6: "hexadentate"}[d]
    shown = name + charge(q) if q else name
    return text_mcq(rng, f"The ligand {shown} is", label, ["monodentate", "didentate", "tridentate", "hexadentate", "ambidentate"],
                    solution=f"{shown} binds through {d} donor atom(s).", difficulty="easy")


# =========================================================================== CHE12-04 d-block ions
IONS = [("Sc", 3), ("Ti", 2), ("Ti", 3), ("Ti", 4), ("V", 2), ("V", 3), ("Cr", 2), ("Cr", 3), ("Mn", 2), ("Mn", 3), ("Fe", 2), ("Fe", 3),
        ("Co", 2), ("Co", 3), ("Ni", 2), ("Cu", 1), ("Cu", 2), ("Zn", 2)]
GROUP["Sc"] = 3


def d_count(m: str, ox: int) -> int:
    return GROUP[m] - ox


def unpaired(n: int) -> int:
    return n if n <= 5 else 10 - n


@chapter("CHE12-04")
def ion_config(rng: random.Random):
    m, ox = rng.choice(IONS)
    n = d_count(m, ox)
    right = f"[Ar] 3d{n}".translate(str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")) if n else "[Ar]"
    wrong = {f"[Ar] 3d{k}".translate(str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")) for k in range(1, 11) if k != n} | ({"[Ar]"} if n else set())
    wrong |= {f"[Ar] 3d{max(n - 1, 0)} 4s{1}".translate(str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹"))}
    return text_mcq(rng, f"The electronic configuration of {m}{charge(ox)} is", right, sorted(wrong - {right}),
                    solution="Transition metal ions lose their 4s electrons first.", difficulty="medium")


@chapter("CHE12-04")
def ion_unpaired(rng: random.Random):
    m, ox = rng.choice(IONS)
    u = unpaired(d_count(m, ox))
    return mcq(rng, f"How many unpaired electrons are there in a free gaseous {m}{charge(ox)} ion?", u,
               [x for x in range(0, 6) if x != u], solution=f"3d{d_count(m, ox)} filled by Hund's rule gives {u} unpaired.", difficulty="medium")


@chapter("CHE12-04")
def ion_moment(rng: random.Random):
    m, ox = rng.choice(IONS)
    u = unpaired(d_count(m, ox))
    return numerical(f"Find the spin-only magnetic moment (in BM) of a free {m}{charge(ox)} ion.", round(math.sqrt(u * (u + 2)), 2),
                     solution=f"μ = √(n(n + 2)) with n = {u}.", difficulty="medium", tolerance=0.02, unit="BM")


@chapter("CHE12-04")
def colourless(rng: random.Random):
    pool = [(m, ox) for m, ox in IONS]
    clear = [p for p in pool if d_count(*p) in (0, 10)]
    coloured = [p for p in pool if d_count(*p) not in (0, 10)]
    right = rng.choice(clear)
    wrong = rng.sample(coloured, 3)
    show = lambda p: f"{p[0]}{charge(p[1])}"  # noqa: E731
    return text_mcq(rng, "Which of these ions is colourless in aqueous solution?", show(right), [show(w) for w in wrong],
                    solution="Ions with d⁰ or d¹⁰ configuration cannot show d–d transitions.", difficulty="medium")


# =========================================================================== CHE11-02 Atom
@chapter("CHE11-02")
def nodes_rl(rng: random.Random):
    n = rng.randint(2, 6)
    l = rng.randint(0, min(n - 1, 3))
    name = f"{n}{'spdf'[l]}"
    kind = rng.choice(["radial", "angular", "total"])
    v = {"radial": n - l - 1, "angular": l, "total": n - 1}[kind]
    return numerical(f"How many {kind} nodes does a {name} orbital have?", v,
                     solution="Radial nodes = n − l − 1; angular nodes = l; total = n − 1.", difficulty="medium")


@chapter("CHE11-02")
def bohr_energy_z(rng: random.Random):
    z, n = rng.choice([(1, 1), (1, 2), (1, 3), (2, 1), (2, 2), (3, 1), (3, 3), (2, 4), (1, 4)])
    e = -13.6 * z * z / (n * n)
    species = {1: "H", 2: "He⁺", 3: "Li²⁺"}[z]
    return numerical(f"Find the energy (in eV) of the electron in the n = {n} orbit of {species}.", round(e, 3),
                     solution="Eₙ = −13.6 Z²/n² eV.", difficulty="medium", tolerance=0.01, unit="eV")


@chapter("CHE11-02")
def photon_ev(rng: random.Random):
    lam = rng.choice([124, 200, 248, 310, 400, 496, 620])
    return numerical(f"Find the energy (in eV) of a photon of wavelength {lam} nm. (hc = 1240 eV nm)", round(1240 / lam, 3),
                     solution="E = hc/λ.", difficulty="easy", tolerance=0.01, unit="eV")


@chapter("CHE11-02")
def subatomic(rng: random.Random):
    sym, z, a = rng.choice([("C", 6, 12), ("C", 6, 14), ("N", 7, 14), ("O", 8, 16), ("O", 8, 18), ("Na", 11, 23), ("Mg", 12, 24),
                            ("Al", 13, 27), ("Cl", 17, 35), ("Cl", 17, 37), ("K", 19, 39), ("Ca", 20, 40), ("Fe", 26, 56), ("U", 92, 238)])
    kind = rng.choice(["protons", "neutrons", "electrons"])
    v = {"protons": z, "neutrons": a - z, "electrons": z}[kind]
    return numerical(f"How many {kind} are there in a neutral atom of {sym}-{a} (Z = {z})?", v,
                     solution="Protons = electrons = Z; neutrons = A − Z.", difficulty="easy")


@chapter("CHE11-02")
def orbital_name(rng: random.Random):
    n = rng.randint(1, 5)
    l = rng.randint(0, min(n - 1, 3))
    right = f"{n}{'spdf'[l]}"
    wrong = {f"{n}{'spdf'[k]}" for k in range(4) if k != l} | {f"{n + 1}{'spdf'[l]}", f"{max(n - 1, 1)}{'spdf'[l]}"}
    return text_mcq(rng, f"Which orbital has n = {n} and l = {l}?", right, sorted(wrong - {right}),
                    solution="l = 0, 1, 2, 3 stand for s, p, d, f.", difficulty="easy")


@chapter("CHE11-02")
def max_electrons_sub(rng: random.Random):
    l = rng.randint(0, 3)
    return numerical(f"What is the maximum number of electrons in a subshell with l = {l}?", 2 * (2 * l + 1),
                     solution="Each subshell has 2l + 1 orbitals, each holding 2 electrons.", difficulty="easy")


# =========================================================================== CHE11-03 Periodicity
Z_SYMBOL = ["H", "He", "Li", "Be", "B", "C", "N", "O", "F", "Ne", "Na", "Mg", "Al", "Si", "P", "S", "Cl", "Ar", "K", "Ca", "Sc", "Ti",
            "V", "Cr", "Mn", "Fe", "Co", "Ni", "Cu", "Zn", "Ga", "Ge", "As", "Se", "Br", "Kr", "Rb", "Sr", "Y", "Zr", "Nb", "Mo", "Tc",
            "Ru", "Rh", "Pd", "Ag", "Cd", "In", "Sn", "Sb", "Te", "I", "Xe", "Cs", "Ba"]


def place(z: int) -> tuple[int, int, str]:
    """(period, group, block) for Z ≤ 56 from the shape of the periodic table."""
    starts = [(1, 1), (3, 2), (11, 3), (19, 4), (37, 5), (55, 6)]
    period = max(p for s, p in starts if z >= s)
    first = dict((p, s) for s, p in starts)[period]
    k = z - first  # position within the period, from 0
    if period == 1:
        return 1, 1 if z == 1 else 18, "s"
    if period in (2, 3):
        if k < 2:
            return period, k + 1, "s"
        return period, k + 11, "p"
    if k < 2:
        return period, k + 1, "s"
    if k < 12:
        return period, k + 1, "d"
    return period, k + 1, "p"


@chapter("CHE11-03")
def period_of(rng: random.Random):
    z = rng.randint(1, 56)
    p, _, _ = place(z)
    return mcq(rng, f"In which period of the periodic table is the element with atomic number {z}?", p,
               [x for x in range(1, 7) if x != p], solution="The period equals the highest principal quantum number in the configuration.",
               difficulty="easy")


@chapter("CHE11-03")
def group_of(rng: random.Random):
    z = rng.choice([x for x in range(1, 57) if x not in (2,)])
    _, g, _ = place(z)
    return mcq(rng, f"To which group does the element with atomic number {z} belong?", g, [x for x in (1, 2, 13, 14, 15, 16, 17, 18, 3, 11) if x != g],
               solution="Count across the period: s-block groups 1–2, d-block 3–12, p-block 13–18.", difficulty="medium")


@chapter("CHE11-03")
def block_of(rng: random.Random):
    z = rng.randint(1, 56)
    _, _, b = place(z)
    right = f"{b}-block"
    return text_mcq(rng, f"The element with atomic number {z} ({Z_SYMBOL[z - 1]}) belongs to the", right, ["s-block", "p-block", "d-block", "f-block"],
                    solution="The block is that of the subshell receiving the last electron.", difficulty="easy")


@chapter("CHE11-03")
def trend_size(rng: random.Random):
    groups = [["Li", "Na", "K", "Rb", "Cs"], ["F", "Cl", "Br", "I"], ["Be", "Mg", "Ca", "Sr", "Ba"], ["O", "S", "Se", "Te"]]
    periods = [["Na", "Mg", "Al", "Si", "P", "S", "Cl"], ["Li", "Be", "B", "C", "N", "O", "F"]]
    if rng.random() < 0.5:
        seq = rng.choice(groups)
        four = sorted(rng.sample(seq, 4), key=seq.index)
        ans = four[-1]
        why = "Atomic radius increases down a group."
    else:
        seq = rng.choice(periods)
        four = sorted(rng.sample(seq, 4), key=seq.index)
        ans = four[0]
        why = "Atomic radius decreases across a period."
    return text_mcq(rng, f"Which has the largest atomic radius: {', '.join(rng.sample(four, 4))}?", ans, [x for x in four if x != ans],
                    solution=why, difficulty="medium")


@chapter("CHE11-03")
def valence_e(rng: random.Random):
    z = rng.choice([x for x in range(1, 21)] + [31, 32, 33, 34, 35, 36, 37, 38, 49, 50, 51, 52, 53, 54, 55, 56])
    _, g, _ = place(z)
    v = g if g <= 2 else g - 10
    if z == 2:
        v = 2
    return mcq(rng, f"How many valence electrons does the element with atomic number {z} ({Z_SYMBOL[z - 1]}) have?", v,
               [x for x in range(1, 9) if x != v], solution="For s- and p-block elements: group 1–2 → 1–2, group 13–18 → 3–8.", difficulty="easy")


# =========================================================================== CHE11-04 Bonding
MO_ORDER_LIGHT = ["σ1s", "σ*1s", "σ2s", "σ*2s", "π2p", "σ2p", "π*2p", "σ*2p"]   # up to N₂ (≤ 14 electrons)
MO_ORDER_HEAVY = ["σ1s", "σ*1s", "σ2s", "σ*2s", "σ2p", "π2p", "π*2p", "σ*2p"]   # O₂, F₂ and beyond
CAP = {"σ": 2, "π": 4}


def mo_fill(n: int) -> tuple[F, int]:
    order = MO_ORDER_LIGHT if n <= 14 else MO_ORDER_HEAVY
    bond = anti = 0
    unp = 0
    for orb in order:
        cap = CAP[orb[0]]
        k = min(cap, n)
        n -= k
        if "*" in orb:
            anti += k
        else:
            bond += k
        if orb[0] == "π" and 0 < k < 4:
            unp += k if k <= 2 else 4 - k
        elif orb[0] == "σ" and k == 1:
            unp += 1
        if n == 0:
            break
    return F(bond - anti, 2), unp


DIATOMICS = [("H₂", 2), ("H₂⁺", 1), ("H₂⁻", 3), ("He₂⁺", 3), ("Li₂", 6), ("B₂", 10), ("C₂", 12), ("N₂", 14), ("N₂⁺", 13),
             ("N₂⁻", 15), ("O₂", 16), ("O₂⁺", 15), ("O₂⁻", 17), ("O₂²⁻", 18), ("F₂", 18), ("CO", 14), ("NO", 15), ("CN⁻", 14), ("NO⁺", 14)]


@chapter("CHE11-04")
def bond_order(rng: random.Random):
    sp, n = rng.choice(DIATOMICS)
    bo, _ = mo_fill(n)
    return mcq(rng, f"What is the bond order of {sp} according to molecular orbital theory?", bo,
               [x for x in (F(1, 2), 1, F(3, 2), 2, F(5, 2), 3) if x != bo], solution=f"{n} electrons; bond order = (Nb − Na)/2.",
               difficulty="hard")


@chapter("CHE11-04")
def paramagnetic(rng: random.Random):
    sp, n = rng.choice(DIATOMICS)
    _, unp = mo_fill(n)
    right = "paramagnetic" if unp else "diamagnetic"
    return text_mcq(rng, f"According to MO theory, {sp} is", right, ["paramagnetic", "diamagnetic", "ferromagnetic", "non-magnetic metal"],
                    solution=f"It has {unp} unpaired electron(s).", difficulty="medium")


# Molecule, bond pairs, lone pairs on the central atom (VSEPR).
VSEPR = [("BeCl₂", 2, 0), ("BF₃", 3, 0), ("CH₄", 4, 0), ("NH₃", 3, 1), ("H₂O", 2, 2), ("PCl₅", 5, 0), ("SF₆", 6, 0), ("SF₄", 4, 1),
         ("ClF₃", 3, 2), ("XeF₂", 2, 3), ("XeF₄", 4, 2), ("BrF₅", 5, 1), ("CO₂", 2, 0), ("SO₂", 2, 1), ("NH₄⁺", 4, 0), ("I₃⁻", 2, 3),
         ("CCl₄", 4, 0), ("PH₃", 3, 1), ("H₂S", 2, 2), ("SiCl₄", 4, 0), ("ICl₄⁻", 4, 2), ("IF₇", 7, 0)]
SHAPE = {(2, 0): "linear", (3, 0): "trigonal planar", (4, 0): "tetrahedral", (3, 1): "trigonal pyramidal", (2, 2): "bent (V-shaped)",
         (5, 0): "trigonal bipyramidal", (6, 0): "octahedral", (4, 1): "see-saw", (3, 2): "T-shaped", (2, 3): "linear",
         (4, 2): "square planar", (5, 1): "square pyramidal", (2, 1): "bent (V-shaped)", (7, 0): "pentagonal bipyramidal"}
HYB = {2: "sp", 3: "sp²", 4: "sp³", 5: "sp³d", 6: "sp³d²", 7: "sp³d³"}


@chapter("CHE11-04")
def vsepr_shape(rng: random.Random):
    mol, bp, lp = rng.choice(VSEPR)
    right = SHAPE[(bp, lp)]
    return text_mcq(rng, f"According to VSEPR theory, the shape of {mol} is", right, sorted(set(SHAPE.values()) - {right}),
                    solution=f"{bp} bond pair(s) and {lp} lone pair(s) on the central atom.", difficulty="medium")


@chapter("CHE11-04")
def hybridisation(rng: random.Random):
    mol, bp, lp = rng.choice(VSEPR)
    right = HYB[bp + lp]
    return text_mcq(rng, f"The hybridisation of the central atom in {mol} is", right, [v for v in HYB.values() if v != right],
                    solution=f"Steric number = {bp} + {lp} = {bp + lp}.", difficulty="medium")


@chapter("CHE11-04")
def lone_pairs(rng: random.Random):
    mol, _bp, lp = rng.choice(VSEPR)
    return mcq(rng, f"How many lone pairs are there on the central atom of {mol}?", lp, [x for x in range(0, 5) if x != lp],
               solution="Valence electrons of the central atom left after bonding, in pairs.", difficulty="medium")


# =========================================================================== CHE11-07 Redox
FIXED = {"O": -2, "H": 1, "F": -1, "Li": 1, "Na": 1, "K": 1, "Mg": 2, "Ca": 2, "Ba": 2, "Al": 3, "Cl": -1}
SPECIES = [("KMnO₄", "Mn", 0), ("K₂Cr₂O₇", "Cr", 0), ("H₂SO₄", "S", 0), ("SO₃²⁻", "S", -2), ("S₂O₃²⁻", "S", -2), ("NO₃⁻", "N", -1),
           ("NH₃", "N", 0), ("HNO₂", "N", 0), ("N₂O₅", "N", 0), ("ClO₄⁻", "Cl", -1), ("ClO₃⁻", "Cl", -1), ("HClO", "Cl", 0),
           ("Cr₂O₇²⁻", "Cr", -2), ("CrO₄²⁻", "Cr", -2), ("MnO₄²⁻", "Mn", -2), ("PO₄³⁻", "P", -3), ("H₃PO₃", "P", 0), ("H₃PO₂", "P", 0),
           ("Fe₃O₄", "Fe", 0), ("CO₃²⁻", "C", -2), ("C₂O₄²⁻", "C", -2), ("CH₄", "C", 0), ("Na₂S₄O₆", "S", 0), ("MnO₂", "Mn", 0),
           ("V₂O₅", "V", 0), ("K₄Fe(CN)₆", "Fe", 0), ("NaBH₄", "B", 0), ("SO₂", "S", 0), ("H₂S", "S", 0), ("IO₃⁻", "I", -1)]
PLAIN = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")


def ox_of(formula: str, target: str, total: int) -> F:
    f = formula.translate(PLAIN).replace("²⁻", "").replace("³⁻", "").replace("⁻", "")
    if "Fe(CN)6" in f:   # K₄[Fe(CN)₆]: CN⁻ counts −1 each
        return F(total - 4 * 1 + 6, 1)
    if formula == "NaBH₄":  # hydride
        return F(total - 1 + 4, 1)
    c = atoms(f)
    rest = sum(FIXED[e] * n for e, n in c.items() if e != target)
    if formula == "CH₄":
        rest = 4
    return F(total - rest, c[target])


@chapter("CHE11-07")
def ox_number_calc(rng: random.Random):
    sp, el, q = rng.choice(SPECIES)
    v = ox_of(sp, el, q)
    wrong = [v + 1, v - 1, v + 2, -v if v else F(2), v * 2]
    return mcq(rng, f"What is the oxidation number of {el} in {sp}?", v, wrong,
               solution="Sum of oxidation numbers = charge of the species; O = −2, H = +1, alkali metals = +1.", difficulty="medium")


# =========================================================================== CHE12-02 Electrochemistry
@chapter("CHE12-02")
def nernst(rng: random.Random):
    e0 = rng.choice([0.34, 0.80, 1.10, 0.46, 0.76])
    n = rng.choice([1, 2])
    q_exp = rng.choice([-2, -1, 1, 2])
    e = e0 - 0.059 / n * q_exp
    return numerical(f"For a cell reaction with n = {n} and E° = {e0:.2f} V, the reaction quotient Q = 10^{q_exp}. Find E at 298 K (in V). (2.303RT/F = 0.059 V)",
                     round(e, 4), solution=f"E = E° − (0.059/n) log Q = {e0:.2f} − (0.059/{n})({q_exp}).", difficulty="medium", tolerance=0.002, unit="V")


@chapter("CHE12-02")
def molar_conductivity(rng: random.Random):
    kappa = rng.choice([0.0025, 0.005, 0.012, 0.0141, 0.025])
    c = rng.choice([0.01, 0.02, 0.05, 0.1])
    lam = kappa * 1000 / c
    return numerical(f"A solution of concentration {c:g} mol L⁻¹ has conductivity {kappa:g} S cm⁻¹. Find its molar conductivity (in S cm² mol⁻¹).",
                     round(lam, 3), solution="Λm = κ × 1000 / c.", difficulty="medium", tolerance=0.01)


@chapter("CHE12-02")
def moles_deposited(rng: random.Random):
    i = rng.choice([1, 2, 5, 10])
    t = rng.choice([965, 1930, 4825, 9650])
    n = rng.choice([1, 2, 3])
    mol = i * t / (96500 * n)
    return numerical(f"A current of {i} A is passed for {t} s through a solution of a metal ion of charge +{n}. How many moles of metal are deposited? (F = 96 500 C mol⁻¹)",
                     round(mol, 5), solution="moles = It/(nF).", difficulty="medium", tolerance=0.0005)


# =========================================================================== CHE12-01 Solutions
@chapter("CHE12-01")
def boiling_elevation(rng: random.Random):
    m = rng.choice([0.1, 0.2, 0.25, 0.5, 1.0])
    i = rng.choice([1, 2, 3])
    kb = 0.52
    return numerical(f"Find the elevation in boiling point (in K) of a {m:g} m aqueous solution with van 't Hoff factor {i}. (Kb = 0.52 K kg mol⁻¹)",
                     round(i * kb * m, 4), solution="ΔTb = i Kb m.", difficulty="easy", tolerance=0.001, unit="K")


# =========================================================================== CHE11-01 / CHE11-06
@chapter("CHE11-06")
def ph_strong(rng: random.Random):
    k = rng.randint(1, 5)
    kind = rng.choice(["HCl", "NaOH"])
    ph = k if kind == "HCl" else 14 - k
    return numerical(f"Find the pH of 10^(−{k}) M {kind} at 25 °C (complete dissociation).", ph,
                     solution="pH = −log[H⁺]; for a base, pOH = −log[OH⁻] and pH = 14 − pOH.", difficulty="easy", tolerance=0.01)


@chapter("CHE11-01")
def moles_particles(rng: random.Random):
    sp, m = rng.choice([("H₂O", 18), ("CO₂", 44), ("NH₃", 17), ("CH₄", 16), ("O₂", 32), ("NaCl", 58.5), ("glucose", 180)])
    k = rng.choice([0.5, 1, 2, 3])
    return numerical(f"How many moles are there in {m * k:g} g of {sp} (molar mass {m:g} g mol⁻¹)?", k,
                     solution="moles = mass ÷ molar mass.", difficulty="easy", tolerance=0.001)


# =========================================================================== Physics 12
@chapter("PHY12-09")
def mirror_v(rng: random.Random):
    f = rng.choice([10, 12, 15, 20, 25, 30])
    u = rng.choice([x for x in (15, 20, 25, 30, 40, 45, 50, 60) if x != f])
    v = F(1, 1) / (F(-1, f) - F(-1, u))  # concave: f < 0, u < 0 → 1/v = 1/f − 1/u
    return mcq(rng, f"An object is {u} cm in front of a concave mirror of focal length {f} cm. Find the image distance v (sign convention, in cm).",
               v, [-v, v + 5, F(u * f, u + f)], solution="1/v + 1/u = 1/f with u and f negative for a concave mirror.", difficulty="medium", unit="cm")


@chapter("PHY12-09")
def lens_power_sum(rng: random.Random):
    f1 = rng.choice([10, 20, 25, 40, 50, 100])
    f2 = rng.choice([-20, -25, -50, -100, 20, 50])
    p = 100 / f1 + 100 / f2
    return numerical(f"Two thin lenses of focal lengths {f1} cm and {f2} cm are placed in contact. Find the power of the combination (in D).",
                     round(p, 3), solution="P = P₁ + P₂ with P = 100/f (f in cm).", difficulty="medium", tolerance=0.01, unit="D")


@chapter("PHY12-09")
def critical_angle(rng: random.Random):
    n, c = rng.choice([("2", 30), ("√2", 45), ("2/√3", 60)])
    return numerical(f"Find the critical angle (in degrees) for light going from a medium of refractive index {n} to air.", c,
                     solution="sin C = 1/n.", difficulty="medium", tolerance=0.01, unit="°")


@chapter("PHY12-09")
def apparent_depth(rng: random.Random):
    d = rng.choice([12, 24, 30, 36, 48, 60])
    n, label = rng.choice([(F(4, 3), "4/3"), (F(3, 2), "3/2")])
    return mcq(rng, f"A coin lies at the bottom of a tank of water-like liquid of depth {d} cm and refractive index {label}. Its apparent depth (in cm) is",
               F(d) / n, [F(d) * n, F(d) - n, F(d, 2)], solution="Apparent depth = real depth ÷ n.", difficulty="easy", unit="cm")


@chapter("PHY12-09")
def speed_in_medium(rng: random.Random):
    n = rng.choice([1.2, 1.25, 1.5, 2.0, 2.4])
    return numerical(f"Find the speed of light (in units of 10⁸ m/s) in a medium of refractive index {n:g}. (c = 3 × 10⁸ m/s)", round(3 / n, 4),
                     solution="v = c/n.", difficulty="easy", tolerance=0.01)


@chapter("PHY12-09")
def telescope_mag(rng: random.Random):
    fo = rng.choice([50, 100, 120, 150, 200])
    fe = rng.choice([2, 4, 5, 10])
    return numerical(f"An astronomical telescope has objective focal length {fo} cm and eyepiece focal length {fe} cm. Find its magnifying power in normal adjustment.",
                     fo / fe, solution="m = fₒ/fₑ.", difficulty="easy", tolerance=0.01)


@chapter("PHY12-09")
def lens_maker(rng: random.Random):
    n = rng.choice([1.5, 1.6])
    r = rng.choice([10, 20, 30, 40])
    f = 1 / ((n - 1) * (2 / r))
    return numerical(f"A thin equiconvex lens of refractive index {n:g} has both radii of curvature {r} cm. Find its focal length (in cm).",
                     round(f, 3), solution="1/f = (n − 1)(1/R₁ − 1/R₂) with R₁ = R, R₂ = −R.", difficulty="medium", tolerance=0.01, unit="cm")


@chapter("PHY12-09")
def prism_min_dev(rng: random.Random):
    n, d = rng.choice([("√2", 30), ("√3", 60)])
    return numerical(f"A prism of angle 60° has refractive index {n}. Find its angle of minimum deviation (in degrees).", d,
                     solution="n = sin((A + δm)/2)/sin(A/2).", difficulty="hard", tolerance=0.01, unit="°")


@chapter("PHY12-10")
def intensity_ratio(rng: random.Random):
    a1, a2 = rng.choice([(1, 2), (2, 3), (1, 3), (3, 4), (2, 5)])
    r = F((a1 + a2) ** 2, (a2 - a1) ** 2)
    return mcq(rng, f"Two coherent waves have amplitudes in the ratio {a1} : {a2}. Find Imax : Imin.", r,
               [F((a1 + a2), (a2 - a1)), F(a2 * a2, a1 * a1), F((a1 + a2) ** 2, a1 * a1)],
               solution="Imax : Imin = (a₁ + a₂)² : (a₁ − a₂)².", difficulty="medium")


@chapter("PHY12-10")
def fringe_change(rng: random.Random):
    k = rng.choice([2, 3, 4])
    what = rng.choice(["the slit separation is made", "the screen distance is made", "the wavelength is made"])
    factor = F(1, k) if what.startswith("the slit") else F(k)
    return mcq(rng, f"In Young's double-slit experiment, if {what} {k} times, the fringe width becomes how many times?", factor,
               [F(k) if factor != k else F(1, k), F(k * k), F(1, k * k)], solution="β = λD/d.", difficulty="medium")


@chapter("PHY12-10")
def brewster_n(rng: random.Random):
    ang, n = rng.choice([(60, "√3"), (45, "1")])
    if n == "1":
        return None
    return text_mcq(rng, f"Light is fully polarised on reflection at {ang}° incidence. The refractive index of the surface is", n,
                    ["√2", "√3", "1/√3", "2"], solution="tan iB = n.", difficulty="medium")


@chapter("PHY12-11")
def debroglie_mv(rng: random.Random):
    m, v = rng.choice([(9.1e-31, 1e6), (1.67e-27, 1e4), (1e-3, 100), (0.1, 10)])
    lam = 6.63e-34 / (m * v)
    exp = math.floor(math.log10(lam))
    mant = round(lam / 10 ** exp, 2)
    return numerical(f"Find the de Broglie wavelength of a particle of mass {m:g} kg moving at {v:g} m/s, as a multiple of 10^{exp} m. (h = 6.63 × 10⁻³⁴ J s)",
                     mant, solution="λ = h/(mv).", difficulty="medium", tolerance=0.02)


@chapter("PHY12-11")
def stopping_from_lambda(rng: random.Random):
    lam = rng.choice([200, 248, 310, 400])
    w = rng.choice([1.8, 2.0, 2.3, 2.5])
    kmax = 1240 / lam - w
    if kmax <= 0:
        return None
    return numerical(f"Light of wavelength {lam} nm falls on a metal of work function {w:g} eV. Find the stopping potential (in V). (hc = 1240 eV nm)",
                     round(kmax, 3), solution="eV₀ = hc/λ − φ.", difficulty="medium", tolerance=0.01, unit="V")


@chapter("PHY12-11")
def threshold_freq(rng: random.Random):
    w = rng.choice([1.65, 2.07, 2.48, 3.31, 4.14])
    nu = w * 1.6e-19 / 6.63e-34
    return numerical(f"A metal has work function {w:g} eV. Find its threshold frequency (in units of 10¹⁴ Hz). (h = 6.63 × 10⁻³⁴ J s, 1 eV = 1.6 × 10⁻¹⁹ J)",
                     round(nu / 1e14, 3), solution="ν₀ = φ/h.", difficulty="medium", tolerance=0.02)


@chapter("PHY12-12")
def bohr_radius(rng: random.Random):
    n, z = rng.choice([(1, 1), (2, 1), (3, 1), (1, 2), (2, 2), (3, 3), (4, 1)])
    r = 0.529 * n * n / z
    return numerical(f"Find the radius (in Å) of the n = {n} Bohr orbit of a hydrogen-like ion with Z = {z}. (a₀ = 0.529 Å)", round(r, 4),
                     solution="rₙ = 0.529 n²/Z Å.", difficulty="medium", tolerance=0.005, unit="Å")


@chapter("PHY12-12")
def series_limit(rng: random.Random):
    name, nf = rng.choice([("Lyman", 1), ("Balmer", 2), ("Paschen", 3)])
    lam = 1 / (1.097e7 / nf ** 2) * 1e9
    return numerical(f"Find the series-limit wavelength (in nm) of the {name} series of hydrogen. (R = 1.097 × 10⁷ m⁻¹)", round(lam, 2),
                     solution="1/λ = R/n_f² for the series limit.", difficulty="medium", tolerance=0.5, unit="nm")


@chapter("PHY12-12")
def speed_ratio(rng: random.Random):
    n1, n2 = rng.choice([(1, 2), (1, 3), (2, 4), (1, 4)])
    return mcq(rng, f"In the Bohr model of hydrogen, the electron's speed in orbit n = {n1} is how many times its speed in orbit n = {n2}?",
               F(n2, n1), [F(n1, n2), F(n2 * n2, n1 * n1), F(1)], solution="v ∝ Z/n.", difficulty="medium")


@chapter("PHY12-12")
def series_name(rng: random.Random):
    nf, name = rng.choice([(1, "Lyman"), (2, "Balmer"), (3, "Paschen"), (4, "Brackett"), (5, "Pfund")])
    return text_mcq(rng, f"Hydrogen lines in which the electron falls to n = {nf} form the", f"{name} series",
                    ["Lyman series", "Balmer series", "Paschen series", "Brackett series", "Pfund series"],
                    solution="Lyman → 1, Balmer → 2, Paschen → 3, Brackett → 4, Pfund → 5.", difficulty="easy")


@chapter("PHY12-14")
def alpha_beta(rng: random.Random):
    beta = rng.choice([19, 49, 99, 199, 24, 39])
    return mcq(rng, f"A transistor has current gain β = {beta}. Find α.", F(beta, beta + 1), [F(beta + 1, beta), F(1, beta + 1), F(beta - 1, beta)],
               solution="α = β/(1 + β).", difficulty="medium")


@chapter("PHY12-14")
def full_wave_freq(rng: random.Random):
    f = rng.choice([50, 60, 100])
    return numerical(f"A full-wave rectifier is fed with {f} Hz AC. What is the fundamental frequency (in Hz) of the output ripple?", 2 * f,
                     solution="A full-wave rectifier gives two pulses per cycle.", difficulty="easy", tolerance=0.01, unit="Hz")


@chapter("PHY12-08")
def spectrum_order(rng: random.Random):
    order = ["radio waves", "microwaves", "infrared", "visible light", "ultraviolet", "X-rays", "gamma rays"]
    a, b = sorted(rng.sample(range(7), 2))
    if rng.random() < 0.5:
        return text_mcq(rng, f"Which has the higher frequency: {order[a]} or {order[b]}?", order[b], [order[a], "both are equal", "it depends on the source"],
                        solution="Order of increasing frequency: " + ", ".join(order) + ".", difficulty="easy")
    return text_mcq(rng, f"Which has the longer wavelength: {order[a]} or {order[b]}?", order[a], [order[b], "both are equal", "it depends on the source"],
                    solution="Wavelength decreases from radio waves to gamma rays.", difficulty="easy")


@chapter("PHY12-08")
def em_energy_density(rng: random.Random):
    e0 = rng.choice([30, 60, 90, 120, 150, 300])
    return numerical(f"The electric field amplitude of an EM wave is {e0} V/m. Find the magnetic field amplitude (in nT). (c = 3 × 10⁸ m/s)",
                     round(e0 / 3e8 * 1e9, 3), solution="B₀ = E₀/c.", difficulty="easy", tolerance=0.01, unit="nT")
