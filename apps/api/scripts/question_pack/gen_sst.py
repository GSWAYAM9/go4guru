"""Social Science (economics) templates whose answers are computed in code (ADR-023)."""

from __future__ import annotations

import random

from gen_core import chapter, mcq, numerical
from gen_sci10 import text_mcq

COUNTRIES = ["Country A", "Country B", "Country C"]


@chapter("SST10-18")
def per_capita(rng: random.Random):
    pop = rng.choice([5, 8, 10, 20, 25, 40, 50])
    pci = rng.choice([800, 1200, 1500, 2000, 2500, 3000, 4000])
    total = pop * pci
    return numerical(f"A country has a total income of ₹{total} crore and a population of {pop} crore. What is its per capita income (in ₹)?",
                     pci, solution="Per capita income = total income ÷ population.", difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST10-18")
def average_income(rng: random.Random):
    incomes = [rng.choice(range(5000, 60001, 1000)) for _ in range(5)]
    avg = sum(incomes) / 5
    return numerical(f"Five citizens of a country earn ₹{', ₹'.join(map(str, incomes))} a month. What is the average monthly income (in ₹)?",
                     avg, solution="Add the incomes and divide by 5.", difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST10-18")
def equal_average(rng: random.Random):
    avg = rng.choice([10000, 12000, 15000, 20000])
    a = [avg] * 5
    k = rng.randint(1, 4)
    b = [rng.choice([1000, 2000, 3000, 5000]) for _ in range(4)]
    b.append(avg * 5 - sum(b))
    shown = ", ".join(f"₹{x}" for x in (a if k % 2 else b))
    other = ", ".join(f"₹{x}" for x in (b if k % 2 else a))
    fair = "first" if k % 2 else "second"
    return text_mcq(rng, f"Two countries have five citizens each. Incomes in the first: {shown}. In the second: {other}. "
                    "Both have the same average income. In which country is income more equally distributed?",
                    f"The {fair} country", ["The first country", "The second country", "Both equally", "Cannot be said"],
                    solution="Averages hide distribution; where everyone earns about the same, distribution is more equal.",
                    difficulty="medium")


@chapter("SST10-18")
def bmi(rng: random.Random):
    h = rng.choice([1.4, 1.5, 1.6, 1.7, 1.8])
    w = rng.choice([40, 45, 50, 55, 60, 65, 70, 80])
    b = round(w / h ** 2, 1)
    return numerical(f"A person weighs {w} kg and is {h:g} m tall. What is the Body Mass Index (to one decimal place)?", b,
                     solution=f"BMI = weight ÷ height² = {w} ÷ {h:g}² ≈ {b}.", difficulty="medium", tolerance=0.1)


@chapter("SST10-18")
def imr_rate(rng: random.Random):
    births = rng.choice([1000, 2000, 5000, 10000])
    rate = rng.choice([6, 12, 25, 30, 38, 45])
    deaths = births * rate // 1000
    return numerical(f"In a district, {births} babies were born alive in a year and {deaths} died before age one. What is the infant mortality rate (per 1000 live births)?",
                     rate, solution="IMR = infant deaths ÷ live births × 1000.", difficulty="medium", tolerance=0.01)


@chapter("SST10-19")
def gdp_total(rng: random.Random):
    p, s, t = rng.choice([10, 15, 20, 25]) * 1000, rng.choice([20, 25, 30, 40]) * 1000, rng.choice([40, 50, 60, 70]) * 1000
    return numerical(f"A country's primary sector produces final goods worth ₹{p} crore, the secondary sector ₹{s} crore and the tertiary sector ₹{t} crore. What is its GDP (in ₹ crore)?",
                     p + s + t, solution="GDP is the sum of final goods and services of all three sectors.", difficulty="easy",
                     tolerance=0.01, unit="₹ crore")


@chapter("SST10-19")
def sector_share(rng: random.Random):
    parts = [rng.choice([10, 15, 20, 25]), rng.choice([20, 25, 30]), rng.choice([40, 45, 50, 55])]
    total = sum(parts)
    i = rng.randrange(3)
    name = ["primary", "secondary", "tertiary"][i]
    share = round(100 * parts[i] / total, 2)
    return numerical(f"GDP from the primary, secondary and tertiary sectors is ₹{parts[0]}, ₹{parts[1]} and ₹{parts[2]} lakh crore. "
                     f"What percentage of GDP comes from the {name} sector?", share,
                     solution=f"{parts[i]} ÷ {total} × 100 = {share}%.", difficulty="medium", tolerance=0.01, unit="%")


@chapter("SST10-19")
def final_vs_intermediate(rng: random.Random):
    wheat, flour, bread = rng.choice([8, 10, 12]), rng.choice([15, 18, 20]), rng.choice([30, 35, 40, 50])
    return mcq(rng, f"A farmer sells wheat for ₹{wheat} to a mill, the mill sells flour for ₹{flour} to a baker, and the baker sells bread for ₹{bread} to consumers. "
               "How much should be counted in GDP?", bread, [wheat + flour + bread, wheat + flour, flour, bread - wheat],
               solution="Only the value of final goods is counted, to avoid double counting.", difficulty="medium", unit="₹")


@chapter("SST10-19")
def disguised(rng: random.Random):
    need = rng.randint(2, 4)
    have = need + rng.randint(1, 4)
    return numerical(f"A family farm needs only {need} people to work it, but {have} family members work on it. How many are disguisedly unemployed?",
                     have - need, solution="Those whose removal would not reduce output are disguisedly unemployed.",
                     difficulty="easy", tolerance=0.01)


@chapter("SST10-20")
def simple_interest(rng: random.Random):
    p = rng.choice([5000, 10000, 20000, 25000, 40000, 50000])
    r = rng.choice([6, 8, 10, 12, 15, 24, 36])
    t = rng.choice([1, 2, 3])
    i = p * r * t / 100
    return numerical(f"A farmer borrows ₹{p} at {r}% simple interest per year for {t} year(s). How much interest must be paid (in ₹)?",
                     i, solution=f"Interest = {p} × {r} × {t} / 100 = ₹{i:g}.", difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST10-20")
def total_repay(rng: random.Random):
    p = rng.choice([2000, 5000, 8000, 10000, 15000])
    r = rng.choice([3, 4, 5]) if rng.random() < 0.5 else rng.choice([12, 15, 18])
    per = "per month" if r <= 5 else "per year"
    t = rng.choice([3, 4, 6, 12]) if per == "per month" else rng.choice([1, 2])
    unit_t = "months" if per == "per month" else "year(s)"
    amt = p + p * r * t / 100
    return numerical(f"Someone borrows ₹{p} at {r}% simple interest {per} for {t} {unit_t}. What is the total amount to be repaid (in ₹)?",
                     amt, solution=f"Interest = {p} × {r} × {t}/100; add it to the principal: ₹{amt:g}.", difficulty="medium",
                     tolerance=0.01, unit="₹")


@chapter("SST10-20")
def cheaper_loan(rng: random.Random):
    p = rng.choice([10000, 20000, 30000])
    bank = rng.choice([8, 10, 12, 14])
    lender = rng.choice([3, 4, 5])  # per month
    diff = p * (lender * 12 - bank) / 100
    return numerical(f"A bank charges {bank}% interest a year; a moneylender charges {lender}% a month. On a one-year loan of ₹{p}, "
                     "how much more interest (in ₹) does the moneylender charge?", diff,
                     solution=f"Moneylender: {lender} × 12 = {lender * 12}% a year. Difference {lender * 12 - bank}% of ₹{p}.",
                     difficulty="hard", tolerance=0.01, unit="₹")


@chapter("SST10-20")
def bank_cash(rng: random.Random):
    dep = rng.choice([100, 200, 500, 1000, 2000])
    pct = 15
    return numerical(f"A bank holds deposits of ₹{dep} crore and keeps about {pct}% as cash to meet withdrawals. How much (in ₹ crore) can it lend?",
                     dep * (100 - pct) / 100, solution="It lends the deposits it does not keep as cash.", difficulty="medium",
                     tolerance=0.01, unit="₹ crore")


@chapter("SST10-21")
def import_duty(rng: random.Random):
    price = rng.choice([100, 200, 250, 400, 500, 1000])
    duty = rng.choice([5, 10, 20, 25, 40, 50])
    return numerical(f"An imported toy costs ₹{price} before tax. The government puts a {duty}% import tax on it. What is its price after the tax (in ₹)?",
                     price * (1 + duty / 100), solution="Import tax is a trade barrier that raises the price of imports.",
                     difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST10-21")
def compare_price(rng: random.Random):
    local = rng.choice([120, 150, 180, 200])
    imp = rng.choice([80, 100, 120, 140])
    duty = rng.choice([10, 25, 50, 60, 80])
    after = imp * (1 + duty / 100)
    if after == local:
        return None
    right = "The imported toy" if after < local else "The Indian toy"
    return text_mcq(rng, f"An Indian toy costs ₹{local}. A similar imported toy costs ₹{imp} before a {duty}% import tax. Which is cheaper after the tax?",
                    right, ["The imported toy", "The Indian toy", "Both cost the same", "Cannot be said"],
                    solution=f"Imported price after tax = ₹{after:g}.", difficulty="medium")
