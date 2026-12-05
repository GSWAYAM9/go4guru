"""Class 10 Science templates whose answers are computed in code (ADR-023).

Chemistry answers come from ion/valency tables, the reactivity series, homologous-series
formulas and atom-balanced equations (each equation's balance is checked at import time);
genetics answers from Punnett squares; ecology answers from the 10 percent law.
"""

from __future__ import annotations

import random
import re
from collections import Counter
from fractions import Fraction
from itertools import product
from math import gcd

from gen_core import chapter, mcq, numerical
from gen_core import text_mcq as _text_mcq


def text_mcq(*args, **kwargs):
    """Text options, but the answer is computed here, so it counts as generated, not AI-written."""
    rec = _text_mcq(*args, **kwargs)
    if rec is not None:
        rec.pop("_factual", None)
    return rec


SUB = str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")
SUP = {1: "⁺", 2: "²⁺", 3: "³⁺", -1: "⁻", -2: "²⁻", -3: "³⁻"}


def pretty(formula: str) -> str:
    return formula.translate(SUB)


def atoms(formula: str) -> Counter:
    """Count atoms in a formula like Ca(OH)2 or CuSO4."""
    def parse(s: str, i: int) -> tuple[Counter, int]:
        c: Counter = Counter()
        while i < len(s):
            ch = s[i]
            if ch == "(":
                inner, i = parse(s, i + 1)
                m = re.match(r"\d+", s[i:])
                k = int(m.group()) if m else 1
                i += len(m.group()) if m else 0
                for e, n in inner.items():
                    c[e] += n * k
            elif ch == ")":
                return c, i + 1
            else:
                m = re.match(r"([A-Z][a-z]?)(\d*)", s[i:])
                if not m:
                    raise ValueError(s)
                c[m.group(1)] += int(m.group(2) or 1)
                i += len(m.group())
        return c, i

    return parse(formula, 0)[0]


def side(text: str) -> list[tuple[int, str]]:
    out = []
    for term in text.split(" + "):
        m = re.match(r"(\d*)(.+)", term.strip())
        out.append((int(m.group(1) or 1), m.group(2)))
    return out


# --------------------------------------------------------------------------- SCI10-01
EQUATIONS = [
    "3Fe + 4H2O -> Fe3O4 + 4H2",
    "2Mg + O2 -> 2MgO",
    "2H2 + O2 -> 2H2O",
    "CH4 + 2O2 -> CO2 + 2H2O",
    "Zn + H2SO4 -> ZnSO4 + H2",
    "2Pb(NO3)2 -> 2PbO + 4NO2 + O2",
    "CaCO3 -> CaO + CO2",
    "2FeSO4 -> Fe2O3 + SO2 + SO3",
    "2AgCl -> 2Ag + Cl2",
    "2H2O -> 2H2 + O2",
    "Fe + CuSO4 -> FeSO4 + Cu",
    "Na2SO4 + BaCl2 -> BaSO4 + 2NaCl",
    "2Cu + O2 -> 2CuO",
    "CuO + H2 -> Cu + H2O",
    "Pb(NO3)2 + 2KI -> PbI2 + 2KNO3",
    "2Na + 2H2O -> 2NaOH + H2",
    "Ca + 2H2O -> Ca(OH)2 + H2",
    "2Al + 6HCl -> 2AlCl3 + 3H2",
    "Fe2O3 + 2Al -> Al2O3 + 2Fe",
    "C2H5OH + 3O2 -> 2CO2 + 3H2O",
    "2KClO3 -> 2KCl + 3O2",
    "N2 + 3H2 -> 2NH3",
    "Na2CO3 + 2HCl -> 2NaCl + H2O + CO2",
    "NaOH + HCl -> NaCl + H2O",
    "Ca(OH)2 + CO2 -> CaCO3 + H2O",
    "2C4H10 + 13O2 -> 8CO2 + 10H2O",
    "C3H8 + 5O2 -> 3CO2 + 4H2O",
    "MnO2 + 4HCl -> MnCl2 + 2H2O + Cl2",
    "ZnO + C -> Zn + CO",
    "2ZnS + 3O2 -> 2ZnO + 2SO2",
    "2HgO -> 2Hg + O2",
    "3MnO2 + 4Al -> 3Mn + 2Al2O3",
    "BaCl2 + H2SO4 -> BaSO4 + 2HCl",
    "2NaHCO3 -> Na2CO3 + H2O + CO2",
    "CaO + H2O -> Ca(OH)2",
    "Zn + 2HCl -> ZnCl2 + H2",
    "Mg + 2HCl -> MgCl2 + H2",
    "4Na + O2 -> 2Na2O",
    "2K + 2H2O -> 2KOH + H2",
    "2Cu2O + Cu2S -> 6Cu + SO2",
    "2Cu2S + 3O2 -> 2Cu2O + 2SO2",
    "CH3COOH + NaOH -> CH3COONa + H2O",
    "Cu + 2AgNO3 -> Cu(NO3)2 + 2Ag",
    "2NaCl + 2H2O -> 2NaOH + Cl2 + H2",
    "Ca(OH)2 + Cl2 -> CaOCl2 + H2O",
    "4Al + 3O2 -> 2Al2O3",
    "C6H12O6 + 6O2 -> 6CO2 + 6H2O",
    "6CO2 + 6H2O -> C6H12O6 + 6O2",
]


def _parse_eq(eq: str) -> tuple[list[tuple[int, str]], list[tuple[int, str]]]:
    lhs, rhs = eq.split(" -> ")
    return side(lhs), side(rhs)


for _eq in EQUATIONS:  # every equation must balance, or the build stops
    _l, _r = _parse_eq(_eq)
    _cl: Counter = Counter()
    _cr: Counter = Counter()
    for k, f in _l:
        for e, n in atoms(f).items():
            _cl[e] += k * n
    for k, f in _r:
        for e, n in atoms(f).items():
            _cr[e] += k * n
    if _cl != _cr:
        raise SystemExit(f"unbalanced equation: {_eq}")


def pretty_eq(eq: str) -> str:
    lhs, rhs = _parse_eq(eq)
    term = lambda k, f: (str(k) if k > 1 else "") + pretty(f)  # noqa: E731
    return " + ".join(term(k, f) for k, f in lhs) + " → " + " + ".join(term(k, f) for k, f in rhs)


def _skeleton(eq: str) -> str:
    lhs, rhs = _parse_eq(eq)
    return " + ".join(pretty(f) for _, f in lhs) + " → " + " + ".join(pretty(f) for _, f in rhs)


@chapter("SCI10-01")
def balance_coefficient(rng: random.Random):
    eq = rng.choice(EQUATIONS)
    lhs, rhs = _parse_eq(eq)
    terms = lhs + rhs
    k, f = rng.choice(terms)
    return mcq(rng, f"When the equation {_skeleton(eq)} is balanced with the smallest whole numbers, "
               f"what is the coefficient of {pretty(f)}?", k,
               [x for x in [k + 1, k - 1, k + 2, 2 * k, k + 3] if x > 0],
               solution="Balanced: " + pretty_eq(eq) + ".", difficulty="medium")


@chapter("SCI10-01")
def balance_atoms_count(rng: random.Random):
    eq = rng.choice(EQUATIONS)
    lhs, _ = _parse_eq(eq)
    total: Counter = Counter()
    for k, f in lhs:
        for e, n in atoms(f).items():
            total[e] += k * n
    el = rng.choice(sorted(total))
    n = total[el]
    return mcq(rng, f"In the balanced equation {pretty_eq(eq)}, how many atoms of {el} are on each side?", n,
               [x for x in [n + 1, n - 1, n + 2, 2 * n, n + 4] if x > 0],
               solution="Count atoms in each reactant, multiplied by its coefficient. Both sides have the same number.",
               difficulty="easy")


@chapter("SCI10-01")
def law_of_mass(rng: random.Random):
    a, b = rng.randint(5, 60), rng.randint(5, 60)
    c = rng.randint(1, a + b - 1)
    d = a + b - c
    return numerical(f"In a reaction, {a} g of A reacts completely with {b} g of B to give {c} g of C and some D. "
                     "What is the mass of D (in g)?", d,
                     solution=f"Mass is conserved: {a} + {b} − {c} = {d} g.", difficulty="easy", unit="g")


# --------------------------------------------------------------------------- SCI10-02
ACIDS = [("HCl", "hydrochloric acid", "Cl", "chloride", 1), ("HNO3", "nitric acid", "NO3", "nitrate", 1),
         ("H2SO4", "sulphuric acid", "SO4", "sulphate", 2)]
BASES = [("NaOH", "sodium hydroxide", "Na", "sodium", 1), ("KOH", "potassium hydroxide", "K", "potassium", 1),
         ("Ca(OH)2", "calcium hydroxide", "Ca", "calcium", 2), ("Mg(OH)2", "magnesium hydroxide", "Mg", "magnesium", 2),
         ("Cu(OH)2", "copper(II) hydroxide", "Cu", "copper(II)", 2), ("Al(OH)3", "aluminium hydroxide", "Al", "aluminium", 3)]


def _group(sym: str) -> str:
    return sym if re.fullmatch(r"[A-Z][a-z]?", sym) else f"({sym})"


def salt_formula(cat: str, cv: int, an: str, av: int) -> str:
    g = gcd(cv, av)
    nc, na = av // g, cv // g
    left = cat + (str(nc) if nc > 1 else "")
    right = (_group(an) + str(na)) if na > 1 else an
    return left + right


@chapter("SCI10-02")
def neutral_salt_name(rng: random.Random):
    a, b = rng.choice(ACIDS), rng.choice(BASES)
    right = f"{b[3]} {a[3]}"
    wrong = [f"{b[3]} {x[3]}" for x in ACIDS if x != a] + [f"{y[3]} {a[3]}" for y in BASES if y != b]
    rng.shuffle(wrong)
    return text_mcq(rng, f"Which salt is formed when {a[1]} is neutralised by {b[1]}?", right, wrong,
                    solution=f"Acid + base → salt + water. The salt takes the metal from the base and the radical from the acid: {right}.",
                    difficulty="easy")


@chapter("SCI10-02")
def neutral_salt_formula(rng: random.Random):
    a, b = rng.choice(ACIDS), rng.choice(BASES)
    right = pretty(salt_formula(b[2], b[4], a[2], a[4]))
    pool = {pretty(salt_formula(b[2], v1, a[2], v2)) for v1 in (1, 2, 3) for v2 in (1, 2, 3)} - {right}
    return text_mcq(rng, f"What is the formula of the salt formed when {pretty(a[0])} reacts with {pretty(b[0])}?",
                    right, sorted(pool), solution=f"Balance the charges of the ions: {right}.",
                    difficulty="medium")


@chapter("SCI10-02")
def ph_compare(rng: random.Random):
    vals = rng.sample([round(x * 0.5, 1) for x in range(1, 28)], 4)
    want = rng.choice(["most acidic", "most basic"])
    ans = min(vals) if want == "most acidic" else max(vals)
    names = ["P", "Q", "R", "S"]
    listing = ", ".join(f"{n}: pH {v:g}" for n, v in zip(names, vals))
    right = names[vals.index(ans)]
    return text_mcq(rng, f"Four solutions have these pH values — {listing}. Which one is {want}?", right,
                    [n for n in names if n != right],
                    solution="Lower pH means more acidic; higher pH means more basic.",
                    difficulty="easy")


@chapter("SCI10-02")
def ph_nature(rng: random.Random):
    v = round(rng.choice([x * 0.5 for x in range(0, 29)]), 1)
    kind = "acidic" if v < 7 else "basic (alkaline)" if v > 7 else "neutral"
    return text_mcq(rng, f"A solution has a pH of {v:g}. Its nature is", kind,
                    ["acidic", "basic (alkaline)", "neutral", "amphoteric"],
                    solution="pH below 7 is acidic, 7 is neutral, above 7 is basic.", difficulty="easy")


@chapter("SCI10-02")
def h_ion_ratio(rng: random.Random):
    p1 = rng.randint(1, 6)
    p2 = rng.randint(p1 + 1, min(p1 + 4, 13))
    r = 10 ** (p2 - p1)
    return mcq(rng, f"Solution A has pH {p1} and solution B has pH {p2}. The H⁺ ion concentration of A is how many times that of B?",
               r, [p2 - p1, r // 10 if r > 10 else 5, r * 10, 2 * (p2 - p1)],
               solution=f"Each unit of pH is a factor of 10, so 10^{p2 - p1} = {r}.", difficulty="medium")


METALS_ACID = [("Zn", "zinc", 2), ("Mg", "magnesium", 2), ("Fe", "iron(II)", 2), ("Al", "aluminium", 3), ("Ca", "calcium", 2), ("Na", "sodium", 1)]


@chapter("SCI10-02")
def metal_acid_salt(rng: random.Random):
    m, a = rng.choice(METALS_ACID), rng.choice(ACIDS[0:1] + ACIDS[2:3])
    right = pretty(salt_formula(m[0], m[2], a[2], a[4]))
    pool = {pretty(salt_formula(m[0], v1, a[2], v2)) for v1 in (1, 2, 3) for v2 in (1, 2)} - {right}
    pool |= {pretty(m[0] + "O")} if m[0] != "Na" else {"Na2O".translate(SUB)}
    metal = m[1].replace("(II)", "")
    return text_mcq(rng, f"{metal.capitalize()} reacts with dilute {a[1]} to give hydrogen gas and a salt. The salt's formula is",
                    right, sorted(pool - {right}), solution=f"Metal + acid → salt + hydrogen; salt = {right}.",
                    difficulty="medium")


# --------------------------------------------------------------------------- SCI10-03
CATIONS = [("Na", "sodium", 1), ("K", "potassium", 1), ("Ag", "silver", 1), ("NH4", "ammonium", 1),
           ("Ca", "calcium", 2), ("Mg", "magnesium", 2), ("Zn", "zinc", 2), ("Cu", "copper(II)", 2),
           ("Fe", "iron(II)", 2), ("Fe", "iron(III)", 3), ("Al", "aluminium", 3)]
ANIONS = [("Cl", "chloride", 1), ("O", "oxide", 2), ("S", "sulphide", 2), ("OH", "hydroxide", 1),
          ("NO3", "nitrate", 1), ("SO4", "sulphate", 2), ("CO3", "carbonate", 2), ("PO4", "phosphate", 3)]


def ionic(cat: tuple, an: tuple) -> str:
    g = gcd(cat[2], an[2])
    nc, na = an[2] // g, cat[2] // g
    c = (_group(cat[0]) + str(nc)) if nc > 1 else cat[0]
    a = (_group(an[0]) + str(na)) if na > 1 else an[0]
    return c + a


@chapter("SCI10-03")
def ionic_formula(rng: random.Random):
    cat, an = rng.choice(CATIONS), rng.choice(ANIONS)
    if cat[0] == "NH4" and an[0] in ("O", "OH", "S"):
        return None
    right = ionic(cat, an)
    wrong = {ionic((cat[0], cat[1], v1), (an[0], an[1], v2)) for v1 in (1, 2, 3) for v2 in (1, 2, 3)} - {right}
    return text_mcq(rng, f"What is the formula of {cat[1]} {an[1]}?", pretty(right), sorted(pretty(w) for w in wrong),
                    solution=f"Ions {cat[0]}{SUP[cat[2]]} and {an[0]}{SUP[-an[2]]} combine so charges cancel: {pretty(right)}.",
                    difficulty="medium")


@chapter("SCI10-03")
def ionic_valency(rng: random.Random):
    cat, an = rng.choice(CATIONS), rng.choice(ANIONS)
    if cat[0] == "NH4" and an[0] in ("O", "OH", "S"):
        return None
    f = pretty(ionic(cat, an))
    return mcq(rng, f"In the compound {f} ({cat[1]} {an[1]}), what is the valency of the {cat[1].split('(')[0]} ion?",
               cat[2], [1, 2, 3, 4], solution=f"The anion {an[1]} has valency {an[2]}; balancing charges gives {cat[2]}.",
               difficulty="medium")


ELEMENTS = ["H", "He", "Li", "Be", "B", "C", "N", "O", "F", "Ne", "Na", "Mg", "Al", "Si", "P", "S", "Cl", "Ar", "K", "Ca"]
NAMES = ["hydrogen", "helium", "lithium", "beryllium", "boron", "carbon", "nitrogen", "oxygen", "fluorine", "neon",
         "sodium", "magnesium", "aluminium", "silicon", "phosphorus", "sulphur", "chlorine", "argon", "potassium", "calcium"]


def shells(z: int) -> list[int]:
    out, caps = [], [2, 8, 8, 2]
    for cap in caps:
        if z <= 0:
            break
        out.append(min(cap, z))
        z -= cap
    return out


@chapter("SCI10-03")
def electron_config(rng: random.Random):
    z = rng.randint(3, 20)
    right = ", ".join(map(str, shells(z)))
    s = shells(z)
    wrong = {", ".join(map(str, w)) for w in ([2, z - 2] if z > 2 else [z], [z - 2, 2], s[:-1] + [s[-1] + 1],
                                              s[:-1] + [max(s[-1] - 1, 1)], [2, 8, z - 10] if z > 10 else [1, z - 1])}
    wrong.discard(right)
    return text_mcq(rng, f"The electronic configuration of {NAMES[z - 1]} (atomic number {z}) is", right, sorted(wrong),
                    solution=f"Shells K, L, M, N fill as 2, 8, 8, 2: {right}.", difficulty="easy")


ION_ELEMENTS = {3: 1, 4: 2, 11: 1, 12: 2, 13: 3, 19: 1, 20: 2, 7: -3, 8: -2, 9: -1, 15: -3, 16: -2, 17: -1}


@chapter("SCI10-03")
def ion_charge(rng: random.Random):
    z = rng.choice(sorted(ION_ELEMENTS))
    q = ION_ELEMENTS[z]
    right = f"{ELEMENTS[z - 1]}{SUP[q]}"
    wrong = [f"{ELEMENTS[z - 1]}{SUP[x]}" for x in SUP if x != q]
    kind = "loses" if q > 0 else "gains"
    return text_mcq(rng, f"{NAMES[z - 1].capitalize()} (atomic number {z}) forms an ion to get a noble-gas configuration. The ion is",
                    right, wrong, solution=f"Configuration {', '.join(map(str, shells(z)))}: it {kind} {abs(q)} electron(s).",
                    difficulty="medium")


@chapter("SCI10-03")
def metal_or_not(rng: random.Random):
    z = rng.choice(sorted(ION_ELEMENTS))
    right = "metal" if ION_ELEMENTS[z] > 0 else "non-metal"
    return text_mcq(rng, f"An element has electronic configuration {', '.join(map(str, shells(z)))}. It is most likely a",
                    right, ["metal", "non-metal", "noble gas", "metalloid"],
                    solution="Atoms with 1–3 valence electrons tend to lose them (metals); with 5–7 they gain electrons (non-metals).",
                    difficulty="medium")


REACTIVITY = ["K", "Na", "Ca", "Mg", "Al", "Zn", "Fe", "Pb", "Cu", "Hg", "Ag", "Au"]
METAL_NAME = {"K": "potassium", "Na": "sodium", "Ca": "calcium", "Mg": "magnesium", "Al": "aluminium", "Zn": "zinc",
              "Fe": "iron", "Pb": "lead", "Cu": "copper", "Hg": "mercury", "Ag": "silver", "Au": "gold"}
SALT_OF = {"Zn": "zinc sulphate", "Fe": "iron(II) sulphate", "Pb": "lead nitrate", "Cu": "copper sulphate",
           "Ag": "silver nitrate", "Mg": "magnesium sulphate", "Al": "aluminium sulphate"}
DISPLACERS = ["Mg", "Al", "Zn", "Fe", "Pb", "Cu", "Ag"]  # metals safe to put in a salt solution


@chapter("SCI10-03")
def displacement(rng: random.Random):
    pairs = [(m, s) for m in DISPLACERS for s in SALT_OF if m != s]
    good = [(m, s) for m, s in pairs if REACTIVITY.index(m) < REACTIVITY.index(s)]
    bad = [(m, s) for m, s in pairs if REACTIVITY.index(m) > REACTIVITY.index(s)]
    m, s = rng.choice(good)
    fmt = lambda p: f"{METAL_NAME[p[0]].capitalize()} + {SALT_OF[p[1]]} solution"  # noqa: E731
    return text_mcq(rng, "In which case will a displacement reaction take place?", fmt((m, s)),
                    [fmt(p) for p in rng.sample(bad, 6)],
                    solution=f"{METAL_NAME[m].capitalize()} is above {METAL_NAME[s]} in the reactivity series, so it displaces it.",
                    difficulty="medium")


@chapter("SCI10-03")
def more_reactive(rng: random.Random):
    four = rng.sample(REACTIVITY, 4)
    want = rng.choice(["most", "least"])
    ans = min(four, key=REACTIVITY.index) if want == "most" else max(four, key=REACTIVITY.index)
    return text_mcq(rng, f"Which of these metals is the {want} reactive: {', '.join(METAL_NAME[m] for m in four)}?",
                    METAL_NAME[ans], [METAL_NAME[m] for m in four if m != ans],
                    solution="Reactivity series: K > Na > Ca > Mg > Al > Zn > Fe > Pb > (H) > Cu > Hg > Ag > Au.",
                    difficulty="easy")


# --------------------------------------------------------------------------- SCI10-04
STEM = ["meth", "eth", "prop", "but", "pent", "hex", "hept", "oct", "non", "dec"]


def hydro(n: int, kind: str) -> tuple[str, str]:
    h = {"ane": 2 * n + 2, "ene": 2 * n, "yne": 2 * n - 2}[kind]
    return STEM[n - 1] + kind, f"C{n if n > 1 else ''}H{h}".replace("C1H", "CH")


@chapter("SCI10-04")
def hydrocarbon_formula(rng: random.Random):
    kind = rng.choice(["ane", "ene", "yne"])
    n = rng.randint(1 if kind == "ane" else 2, 10)
    name, f = hydro(n, kind)
    wrong = {hydro(n, k)[1] for k in ("ane", "ene", "yne") if not (k != "ane" and n == 1)}
    wrong |= {hydro(n + 1, kind)[1], hydro(max(n - 1, 2), kind)[1]}
    wrong.discard(f)
    return text_mcq(rng, f"The molecular formula of {name} is", pretty(f), sorted(pretty(w) for w in wrong),
                    solution=f"Alkanes CₙH₂ₙ₊₂, alkenes CₙH₂ₙ, alkynes CₙH₂ₙ₋₂; here n = {n}.",
                    difficulty="easy")


@chapter("SCI10-04")
def hydrocarbon_name(rng: random.Random):
    kind = rng.choice(["ane", "ene", "yne"])
    n = rng.randint(1 if kind == "ane" else 2, 10)
    name, f = hydro(n, kind)
    wrong = {STEM[n - 1] + k for k in ("ane", "ene", "yne") if k != kind} | {STEM[min(n, 9)] + kind, STEM[max(n - 2, 0)] + kind}
    wrong.discard(name)
    return text_mcq(rng, f"The hydrocarbon with formula {pretty(f)} is", name, sorted(wrong),
                    solution=f"{n} carbon atom(s) → '{STEM[n - 1]}'; formula type gives '-{kind}'.",
                    difficulty="medium")


@chapter("SCI10-04")
def alkane_bonds(rng: random.Random):
    n = rng.randint(1, 10)
    name, f = hydro(n, "ane")
    b = 3 * n + 1
    return mcq(rng, f"How many covalent bonds are there in a molecule of {name} ({pretty(f)})?", b, [b - 1, b + 1, 2 * n + 2, 4 * n],
               solution=f"(n − 1) C–C bonds + (2n + 2) C–H bonds = 3n + 1 = {b}.", difficulty="hard")


@chapter("SCI10-04")
def molar_mass_hc(rng: random.Random):
    kind = rng.choice(["ane", "ene", "yne"])
    n = rng.randint(1 if kind == "ane" else 2, 8)
    name, f = hydro(n, kind)
    h = atoms(f)["H"]
    m = 12 * n + h
    return mcq(rng, f"What is the molecular mass of {name} ({pretty(f)})? (C = 12 u, H = 1 u)", m, [m + 14, m - 14, m + 2, m - 2],
               solution=f"12 × {n} + 1 × {h} = {m} u.", difficulty="easy", unit="u")


@chapter("SCI10-04")
def homologue_gap(rng: random.Random):
    k = rng.randint(1, 4)
    return mcq(rng, f"Two members of a homologous series differ by {k} carbon atom(s). By how many units does their molecular mass differ?",
               14 * k, [12 * k, 16 * k, 14 * k + 2, 2 * k], solution=f"Each –CH₂– adds 14 u: 14 × {k} = {14 * k} u.",
               difficulty="medium", unit="u")


@chapter("SCI10-04")
def iupac_name(rng: random.Random):
    family = rng.choice(["alcohol", "aldehyde", "ketone", "carboxylic acid", "chloroalkane", "bromoalkane"])
    n = rng.randint(3, 4) if family == "ketone" else rng.randint(1, 6)
    stem = STEM[n - 1]
    names = {"alcohol": f"{stem}anol", "aldehyde": f"{stem}anal", "ketone": f"{stem}anone",
             "carboxylic acid": f"{stem}anoic acid", "chloroalkane": f"chloro{stem}ane", "bromoalkane": f"bromo{stem}ane"}
    right = names[family]
    wrong = [v for k, v in names.items() if k != family]
    return text_mcq(rng, f"What is the IUPAC name of the {family} with {n} carbon atom(s)?", right, wrong,
                    solution=f"Stem '{stem}' for {n} carbons; the functional group gives the prefix or suffix.",
                    difficulty="medium")


# --------------------------------------------------------------------------- SCI10-08
TRAITS = [("height", "tall", "dwarf", "T"), ("seed shape", "round", "wrinkled", "R"),
          ("seed colour", "yellow", "green", "Y"), ("flower colour", "violet", "white", "V"),
          ("pod colour", "green", "yellow", "G"), ("flower position", "axial", "terminal", "A")]
GENOS = ["XX", "Xx", "xx"]


def cross(g1: str, g2: str) -> Counter:
    return Counter("".join(sorted(a + b)) for a, b in product(g1, g2))


@chapter("SCI10-08")
def mono_ratio(rng: random.Random):
    t = rng.choice(TRAITS)
    p1, p2 = rng.choice(GENOS), rng.choice(GENOS)
    L = t[3]
    g1, g2 = p1.replace("X", L).replace("x", L.lower()), p2.replace("X", L).replace("x", L.lower())
    kids = cross(g1, g2)
    dom = sum(v for k, v in kids.items() if L in k)
    rec = 4 - dom
    right = f"{dom // gcd(dom, rec)} {t[1]} : {rec // gcd(dom, rec)} {t[2]}" if rec and dom else (f"all {t[1]}" if dom else f"all {t[2]}")
    options = [f"3 {t[1]} : 1 {t[2]}", f"1 {t[1]} : 1 {t[2]}", f"all {t[1]}", f"all {t[2]}", f"1 {t[1]} : 3 {t[2]}"]
    return text_mcq(rng, f"In pea plants, {t[1]} ({L}) is dominant over {t[2]} ({L.lower()}) for {t[0]}. "
                    f"What phenotypic ratio is expected in the offspring of {g1} × {g2}?", right,
                    [o for o in options if o != right],
                    solution=f"Punnett square gives {dict(kids)} → {right}.", difficulty="medium")


@chapter("SCI10-08")
def mono_fraction(rng: random.Random):
    t = rng.choice(TRAITS)
    L = t[3]
    g1, g2 = rng.choice([(L + L.lower(), L + L.lower()), (L + L.lower(), L.lower() * 2), (L * 2, L.lower() * 2)])
    n = rng.choice([400, 800, 1000, 1200, 1600, 2000])
    kids = cross(g1, g2)
    dom = sum(v for k, v in kids.items() if L in k)
    ans = n * dom // 4
    return mcq(rng, f"{t[1].capitalize()} ({L}) is dominant over {t[2]} ({L.lower()}). A cross {g1} × {g2} gives {n} plants. "
               f"About how many are expected to be {t[1]}?", ans,
               [n * k // 4 for k in (1, 2, 3, 4) if n * k // 4 != ans] + [n // 3],
               solution=f"{dom} of 4 boxes in the Punnett square are {t[1]}: {dom}/4 × {n} = {ans}.", difficulty="medium")


@chapter("SCI10-08")
def dihybrid_count(rng: random.Random):
    n = rng.choice([160, 320, 480, 640, 800, 960, 1600])
    cls = [("round and yellow", 9), ("round and green", 3), ("wrinkled and yellow", 3), ("wrinkled and green", 1)]
    name, k = rng.choice(cls)
    ans = n * k // 16
    return mcq(rng, f"In Mendel's dihybrid cross (RRYY × rryy), the F₂ generation has {n} seeds. About how many are {name}?",
               ans, [n * j // 16 for j in (1, 3, 9) if n * j // 16 != ans] + [n // 4, n // 2],
               solution=f"F₂ ratio 9 : 3 : 3 : 1, so {k}/16 × {n} = {ans}.", difficulty="hard")


@chapter("SCI10-08")
def genotype_fraction(rng: random.Random):
    t = rng.choice(TRAITS)
    L = t[3]
    g1, g2 = rng.choice([(L + L.lower(), L + L.lower()), (L + L.lower(), L.lower() * 2), (L * 2, L + L.lower())])
    kids = cross(g1, g2)
    target = rng.choice(sorted(kids))
    f = Fraction(kids[target], 4)
    wrong = [Fraction(x, 4) for x in (1, 2, 3, 4, 0) if Fraction(x, 4) != f]
    return mcq(rng, f"What fraction of the offspring of {g1} × {g2} will have genotype {target}?", f, wrong,
               solution=f"Punnett square: {dict(kids)} out of 4.", difficulty="medium")


@chapter("SCI10-08")
def sex_chance(rng: random.Random):
    k = rng.randint(1, 4)
    p = Fraction(1, 2 ** k)
    wrong = [Fraction(1, 2), Fraction(1, 2 ** (k + 1)), Fraction(1, 4), Fraction(1, 8), Fraction(1, 3)]
    return mcq(rng, f"In humans, what is the probability that a couple's {k} children are all boys?", p,
               [w for w in wrong if w != p],
               solution=f"Each child: father's X or Y sperm, chance 1/2; for {k} children (1/2)^{k} = {p}.", difficulty="hard")


# --------------------------------------------------------------------------- SCI10-13
CHAINS = [["grass", "grasshopper", "frog", "snake", "eagle"], ["phytoplankton", "zooplankton", "small fish", "large fish"],
          ["grass", "deer", "lion"], ["grass", "rabbit", "fox"], ["plants", "insects", "frog", "snake"],
          ["grass", "goat", "man"], ["algae", "small fish", "crane"], ["grain", "mouse", "snake", "hawk"]]
LEVEL = ["producer", "primary consumer", "secondary consumer", "tertiary consumer", "quaternary consumer"]


@chapter("SCI10-13")
def trophic_energy(rng: random.Random):
    e = rng.choice([1000, 2000, 5000, 10000, 20000, 50000, 100000])
    k = rng.randint(1, 3)
    ans = e / 10 ** k
    return mcq(rng, f"Producers in a food chain hold {e} J of energy. By the 10 percent law, how much energy reaches trophic level {k + 1}?",
               ans, [e / 10 ** (k + 1), e / 10 ** max(k - 1, 0), e * 0.9, e / (2 * k)],
               solution=f"Each transfer passes about 10%: {e} × (0.1)^{k} = {ans:g} J.", difficulty="medium", unit="J")


@chapter("SCI10-13")
def trophic_back(rng: random.Random):
    top = rng.choice([1, 2, 5, 10, 20, 50])
    k = rng.randint(1, 3)
    ans = top * 10 ** k
    return mcq(rng, f"A consumer at trophic level {k + 1} receives {top} kJ of energy. About how much energy was in the producers (10 percent law)?",
               ans, [top * 10 ** (k + 1), top * 10 ** max(k - 1, 0), top * k, top * 100 * k + 1],
               solution=f"Multiply by 10 for each step back: {top} × 10^{k} = {ans} kJ.", difficulty="medium", unit="kJ")


@chapter("SCI10-13")
def trophic_role(rng: random.Random):
    chain = rng.choice(CHAINS)
    i = rng.randrange(len(chain))
    right = LEVEL[i]
    return text_mcq(rng, f"In the food chain {' → '.join(chain)}, the {chain[i]} is a", right, [x for x in LEVEL if x != right],
                    solution="The first organism is the producer; each later link is the next consumer level.",
                    difficulty="easy")


@chapter("SCI10-13")
def trophic_level_no(rng: random.Random):
    chain = rng.choice(CHAINS)
    i = rng.randrange(len(chain))
    return mcq(rng, f"In the food chain {' → '.join(chain)}, at which trophic level is the {chain[i]}?", i + 1,
               [x for x in range(1, 6) if x != i + 1], solution="Count from the producer, which is level 1.", difficulty="easy")
