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


# --------------------------------------------------------------------------- Class 9
@chapter("SST09-03")
def lapse_rate(rng: random.Random):
    base = rng.choice([20, 25, 28, 30, 32, 35])
    h = rng.choice([500, 1000, 1500, 2000, 3000, 4000])
    t = base - 6.5 * h / 1000
    return numerical(f"The temperature at sea level is {base} °C. Using the normal lapse rate of 6.5 °C per 1000 m, what is the temperature at {h} m?",
                     t, solution=f"{base} − 6.5 × {h}/1000 = {t:g} °C.", difficulty="medium", tolerance=0.01, unit="°C")


@chapter("SST09-03")
def temp_range(rng: random.Random):
    hi = rng.randint(25, 46)
    lo = rng.randint(2, hi - 5)
    return numerical(f"A place recorded a maximum temperature of {hi} °C and a minimum of {lo} °C in a day. What is the diurnal range of temperature (in °C)?",
                     hi - lo, solution="Range = maximum − minimum.", difficulty="easy", tolerance=0.01, unit="°C")


@chapter("SST09-03")
def mean_temp(rng: random.Random):
    hi = rng.randint(20, 44)
    lo = rng.randint(0, hi - 4)
    return numerical(f"On a day the maximum temperature was {hi} °C and the minimum {lo} °C. What was the mean daily temperature (in °C)?",
                     (hi + lo) / 2, solution="Mean = (maximum + minimum) ÷ 2.", difficulty="easy", tolerance=0.01, unit="°C")


@chapter("SST09-03")
def annual_rain(rng: random.Random):
    months = [rng.choice([0, 2, 5, 10, 20, 40, 80, 150, 250, 300]) for _ in range(12)]
    return numerical(f"Monthly rainfall (mm) at a station from January to December was {', '.join(map(str, months))}. What is the total annual rainfall (in mm)?",
                     sum(months), solution="Add the rainfall of all twelve months.", difficulty="easy", tolerance=0.01, unit="mm")


@chapter("SST09-07")
def fptp_winner(rng: random.Random):
    names = ["Asha", "Bharat", "Chitra", "Dev"]
    votes = rng.sample(range(8000, 60000, 500), 4)
    win = names[votes.index(max(votes))]
    listing = ", ".join(f"{n}: {v}" for n, v in zip(names, votes))
    return text_mcq(rng, f"In a constituency using first-past-the-post, the votes polled were {listing}. Who wins?", win,
                    [n for n in names if n != win], solution="The candidate with the most votes wins, even without a majority.",
                    difficulty="easy")


@chapter("SST09-07")
def vote_share(rng: random.Random):
    total = rng.choice([50000, 80000, 100000, 120000, 200000])
    got = rng.choice(range(5000, total // 2, 2500))
    share = round(100 * got / total, 2)
    return numerical(f"A candidate received {got} votes out of {total} valid votes. What was the vote share (in %)?", share,
                     solution=f"{got} ÷ {total} × 100 = {share}%.", difficulty="easy", tolerance=0.01, unit="%")


@chapter("SST09-07")
def turnout(rng: random.Random):
    voters = rng.choice([100000, 150000, 200000, 250000])
    pct = rng.choice([52, 58, 60, 64, 67, 70, 75])
    cast = voters * pct // 100
    return numerical(f"A constituency has {voters} registered voters and {cast} people voted. What was the voter turnout (in %)?", pct,
                     solution="Turnout = votes cast ÷ registered voters × 100.", difficulty="easy", tolerance=0.01, unit="%")


@chapter("SST09-07")
def margin(rng: random.Random):
    a, b = sorted(rng.sample(range(20000, 70000, 250), 2), reverse=True)
    return numerical(f"The winner got {a} votes and the runner-up {b} votes. What was the winning margin?", a - b,
                     solution="Margin = winner's votes − runner-up's votes.", difficulty="easy", tolerance=0.01)


@chapter("SST09-07")
def deposit(rng: random.Random):
    total = rng.choice([60000, 90000, 120000, 150000])
    got = rng.choice(range(5000, total // 3, 1000))
    lose = got < total / 6
    right = "Loses the security deposit" if lose else "Keeps the security deposit"
    return text_mcq(rng, f"A candidate gets {got} of {total} valid votes. A candidate who gets less than one-sixth of the valid votes forfeits the deposit. What happens?",
                    right, ["Loses the security deposit", "Keeps the security deposit", "Wins the seat", "Is disqualified from voting"],
                    solution=f"One-sixth of {total} = {total // 6}.", difficulty="medium")


@chapter("SST09-08")
def opportunity_cost(rng: random.Random):
    options = rng.sample([("tuition earnings", 3000), ("working at a shop", 2500), ("selling vegetables", 1800), ("delivery job", 4000),
                          ("painting walls", 2200), ("data entry work", 3500)], 3)
    chosen, others = options[0], options[1:]
    best = max(o[1] for o in others)
    return mcq(rng, f"Riya chooses {chosen[0]} for the weekend. Her other options were {others[0][0]} (₹{others[0][1]}) and {others[1][0]} (₹{others[1][1]}). "
               "What is the opportunity cost of her choice?", best, [min(o[1] for o in others), chosen[1], sum(o[1] for o in others), 0],
               solution="Opportunity cost is the value of the next best alternative given up.", difficulty="medium", unit="₹")


@chapter("SST09-08")
def budget_choice(rng: random.Random):
    budget = rng.choice([200, 300, 500, 600, 1000])
    a = rng.choice([20, 25, 40, 50])
    b = rng.choice([10, 20, 25])
    n = rng.randint(1, budget // a - 1)
    left = budget - n * a
    return numerical(f"With ₹{budget}, Arjun buys {n} notebooks at ₹{a} each and spends the rest on pens at ₹{b} each. How many pens can he buy?",
                     left // b, solution=f"Money left = ₹{left}; pens = {left} ÷ {b}, rounded down.", difficulty="easy", tolerance=0.01)


@chapter("SST09-08")
def ppf_trade(rng: random.Random):
    a = rng.choice([100, 120, 200, 240])
    b = rng.choice([50, 60, 80, 100])
    k = rng.choice([10, 20, 25])
    give = k * b / a
    return numerical(f"A farmer can grow either {a} kg of wheat or {b} kg of pulses on her land, trading off at a constant rate. "
                     f"How many kg of pulses must she give up to grow {k} more kg of wheat?", give,
                     solution=f"Each kg of wheat costs {b}/{a} kg of pulses: {k} × {b}/{a} = {give:g}.", difficulty="hard", tolerance=0.01, unit="kg")


@chapter("SST09-09")
def equilibrium(rng: random.Random):
    p = rng.randint(10, 40)
    q = rng.randint(50, 200)
    bd = rng.choice([1, 2, 3, 4])
    bs = rng.choice([1, 2, 3, 5])
    a = q + bd * p
    c = q - bs * p
    if c < -200:
        return None
    k = lambda n: "" if n == 1 else str(n)  # noqa: E731
    supply = f"{c} + {k(bs)}P" if c > 0 else (f"{k(bs)}P" if c == 0 else f"{k(bs)}P − {-c}")
    return numerical(f"Demand for a good is Qd = {a} − {k(bd)}P and supply is Qs = {supply}. What is the equilibrium price P?",
                     p, solution=f"Set Qd = Qs: {a} − {bd}P = {c} + {bs}P, so P = {p}.", difficulty="hard", tolerance=0.01)


@chapter("SST09-09")
def excess(rng: random.Random):
    qd = rng.randint(40, 200)
    qs = rng.randint(40, 200)
    if qd == qs:
        return None
    right = "Shortage (excess demand); price tends to rise" if qd > qs else "Surplus (excess supply); price tends to fall"
    return text_mcq(rng, f"At the current price, buyers want {qd} units and sellers offer {qs} units. What is the situation?", right,
                    ["Shortage (excess demand); price tends to rise", "Surplus (excess supply); price tends to fall",
                     "Equilibrium; price stays the same", "Price must fall to zero"],
                    solution="Compare quantity demanded with quantity supplied.", difficulty="medium")


@chapter("SST09-09")
def price_change(rng: random.Random):
    old = rng.choice([20, 25, 40, 50, 80, 100, 120])
    pct = rng.choice([5, 10, 20, 25, 50])
    up = rng.random() < 0.5
    new = old * (1 + pct / 100) if up else old * (1 - pct / 100)
    return numerical(f"The price of onions {'rises' if up else 'falls'} by {pct}% from ₹{old} per kg. What is the new price (in ₹ per kg)?",
                     new, solution="Apply the percentage change to the old price.", difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST09-09")
def total_revenue(rng: random.Random):
    p = rng.choice([10, 15, 20, 30, 40, 50])
    q = rng.choice([100, 150, 200, 250, 400])
    return numerical(f"A seller sells {q} units at ₹{p} each. What is the total revenue (in ₹)?", p * q,
                     solution="Total revenue = price × quantity sold.", difficulty="easy", tolerance=0.01, unit="₹")


# --------------------------------------------------------------------------- Class 8
@chapter("SST08-05")
def majority_mark(rng: random.Random):
    n = rng.choice([40, 60, 70, 90, 117, 140, 175, 224, 230, 243, 288, 403, 543])
    return numerical(f"A legislature has {n} elected members. What is the minimum number of seats a party needs for a simple majority?",
                     n // 2 + 1, solution="More than half the seats: ⌊n/2⌋ + 1.", difficulty="medium", tolerance=0.01)


@chapter("SST08-05")
def seat_share(rng: random.Random):
    n = rng.choice([60, 90, 140, 200, 288, 543])
    w = rng.randint(n // 6, n // 2)
    return numerical(f"A party wins {w} of the {n} seats in an assembly. What percentage of seats did it win (to two decimals)?",
                     round(100 * w / n, 2), solution="Seat share = seats won ÷ total seats × 100.", difficulty="easy", tolerance=0.01, unit="%")


@chapter("SST08-05")
def coalition_need(rng: random.Random):
    n = rng.choice([90, 140, 200, 288, 543])
    have = rng.randint(n // 4, n // 2)
    need = n // 2 + 1 - have
    return numerical(f"In a house of {n}, a party has {have} seats. How many more seats must it get from allies to form a majority government?",
                     need, solution=f"Majority = {n // 2 + 1}; {n // 2 + 1} − {have} = {need}.", difficulty="medium", tolerance=0.01)


@chapter("SST08-06")
def special_majority(rng: random.Random):
    present = rng.choice([300, 360, 420, 450, 480, 510])
    need = -(-2 * present // 3)
    return numerical(f"For a constitutional amendment, a two-thirds majority of members present and voting is needed. If {present} members vote, at least how many must vote in favour?",
                     need, solution=f"2/3 of {present} = {2 * present / 3:g}; round up to {need}.", difficulty="hard", tolerance=0.01)


@chapter("SST08-06")
def bill_result(rng: random.Random):
    total = rng.choice([250, 300, 400, 450, 500])
    yes = rng.randint(total // 3, total - total // 3)
    no = total - yes
    if yes == no:
        return None
    right = "The bill is passed" if yes > no else "The bill is defeated"
    return text_mcq(rng, f"In a house, {yes} members vote for a bill and {no} vote against it. A simple majority of those voting is needed. What happens?",
                    right, ["The bill is passed", "The bill is defeated", "The Speaker must vote", "The bill goes to the courts"],
                    solution="Compare votes for and against.", difficulty="easy")


@chapter("SST08-07")
def profit(rng: random.Random):
    units = rng.choice([100, 200, 250, 500])
    price = rng.choice([20, 30, 40, 50])
    rent, wages, raw = rng.choice([500, 1000, 1500]), rng.choice([1000, 2000, 3000]), rng.choice([1000, 2000, 2500])
    p = units * price - (rent + wages + raw)
    return numerical(f"A workshop sells {units} items at ₹{price} each. It pays ₹{rent} rent, ₹{wages} wages and ₹{raw} for raw materials. What is its profit (in ₹)?",
                     p, solution="Profit = total revenue − total cost.", difficulty="medium", tolerance=0.01, unit="₹")


@chapter("SST08-07")
def productivity(rng: random.Random):
    workers = rng.choice([2, 4, 5, 8, 10, 20])
    per = rng.choice([5, 8, 10, 12, 15, 25])
    return numerical(f"{workers} workers together make {workers * per} chairs a week. What is the output per worker per week?", per,
                     solution="Output per worker = total output ÷ number of workers.", difficulty="easy", tolerance=0.01)


@chapter("SST08-07")
def interest_capital(rng: random.Random):
    loan = rng.choice([10000, 20000, 50000, 100000])
    r = rng.choice([8, 10, 12])
    return numerical(f"An entrepreneur borrows ₹{loan} as capital at {r}% interest a year. How much interest is paid in one year (in ₹)?",
                     loan * r / 100, solution="Interest is the reward paid for capital.", difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST08-13")
def density(rng: random.Random):
    area = rng.choice([500, 1000, 2000, 2500, 4000, 5000])
    d = rng.choice([50, 120, 200, 382, 450, 1100])
    return numerical(f"A district has an area of {area} km² and a population of {area * d}. What is its population density (persons per km²)?",
                     d, solution="Density = population ÷ area.", difficulty="easy", tolerance=0.01)


@chapter("SST08-13")
def growth_rate(rng: random.Random):
    old = rng.choice([10000, 20000, 50000, 80000, 100000])
    pct = rng.choice([2, 5, 8, 10, 12, 15, 17.7, 20])
    new = old * (1 + pct / 100)
    return numerical(f"A town's population grew from {old} to {new:g} in ten years. What was the decadal growth rate (in %)?", pct,
                     solution="Growth rate = (new − old) ÷ old × 100.", difficulty="medium", tolerance=0.01, unit="%")


@chapter("SST08-13")
def sex_ratio(rng: random.Random):
    males = rng.choice([1000, 2000, 5000, 10000])
    r = rng.choice([850, 900, 918, 940, 943, 970, 1020, 1084])
    females = males * r // 1000
    return numerical(f"A village has {males} males and {females} females. What is its sex ratio (females per 1000 males)?", r,
                     solution="Sex ratio = females ÷ males × 1000.", difficulty="medium", tolerance=0.01)


@chapter("SST08-13")
def natural_growth(rng: random.Random):
    b = rng.choice([16, 18, 20, 22, 25, 30])
    d = rng.choice([5, 6, 7, 8, 10])
    return numerical(f"A country has a birth rate of {b} and a death rate of {d} per 1000 people a year. What is its natural growth rate (per 1000)?",
                     b - d, solution="Natural growth = birth rate − death rate.", difficulty="easy", tolerance=0.01)


@chapter("SST08-14")
def urban_share(rng: random.Random):
    total = rng.choice([100000, 200000, 500000, 1000000])
    pct = rng.choice([20, 25, 31, 35, 40, 48, 60])
    urban = total * pct // 100
    return numerical(f"A state has a population of {total}, of whom {urban} live in towns and cities. What is its level of urbanisation (in %)?",
                     pct, solution="Urban share = urban population ÷ total × 100.", difficulty="easy", tolerance=0.01, unit="%")


@chapter("SST08-14")
def migrants(rng: random.Random):
    pop = rng.choice([100000, 200000, 400000])
    inm = rng.choice([5000, 8000, 10000, 20000])
    outm = rng.choice([1000, 2000, 3000, 4000])
    return numerical(f"A city of {pop} people receives {inm} migrants and loses {outm} people who move away in a year, with no other change. What is its new population?",
                     pop + inm - outm, solution="New population = old + in-migrants − out-migrants.", difficulty="easy", tolerance=0.01)


# --------------------------------------------------------------------------- Class 7
@chapter("SST07-02")
def weekly_avg_temp(rng: random.Random):
    t = [rng.randint(18, 42) for _ in range(7)]
    return numerical(f"The maximum temperatures (°C) of a city for a week were {', '.join(map(str, t))}. What was the average maximum temperature (in °C, two decimals)?",
                     round(sum(t) / 7, 2), solution="Add the seven readings and divide by 7.", difficulty="easy", tolerance=0.01, unit="°C")


@chapter("SST07-02")
def hottest_day(rng: random.Random):
    days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
    t = rng.sample(range(24, 46), 5)
    want = rng.choice(["hottest", "coolest"])
    ans = days[t.index(max(t) if want == "hottest" else min(t))]
    listing = ", ".join(f"{d} {v} °C" for d, v in zip(days, t))
    return text_mcq(rng, f"Maximum temperatures recorded: {listing}. Which day was the {want}?", ans, [d for d in days if d != ans],
                    solution="Compare the readings.", difficulty="easy")


@chapter("SST07-02")
def rain_days(rng: random.Random):
    r = [rng.choice([0, 0, 0, 2, 5, 12, 20, 35]) for _ in range(10)]
    wet = sum(1 for x in r if x > 0)
    return numerical(f"Rainfall (mm) over ten days was {', '.join(map(str, r))}. On how many days did it rain?", wet,
                     solution="Count the days with rainfall above zero.", difficulty="easy", tolerance=0.01)


@chapter("SST07-11")
def barter_rate(rng: random.Random):
    goods = [("kg of rice", "kg of dal"), ("baskets", "clay pots"), ("hens", "goats"), ("metres of cloth", "pairs of sandals")]
    a, b = rng.choice(goods)
    x, y = rng.choice([(3, 2), (5, 2), (8, 3), (4, 3), (7, 2)])
    k = rng.choice([2, 3, 4, 5])
    return numerical(f"In a barter village, {x} {a} are exchanged for {y} {b}. How many {a} are needed for {y * k} {b}?", x * k,
                     solution=f"The ratio is {x}:{y}; multiply both by {k}.", difficulty="medium", tolerance=0.01)


@chapter("SST07-11")
def money_value(rng: random.Random):
    notes = {500: rng.randint(0, 3), 200: rng.randint(0, 3), 100: rng.randint(0, 4), 50: rng.randint(0, 3), 10: rng.randint(0, 5)}
    total = sum(k * v for k, v in notes.items())
    if total == 0:
        return None
    desc = ", ".join(f"{v} note(s) of ₹{k}" for k, v in notes.items() if v)
    return numerical(f"Meena has {desc}. How much money does she have (in ₹)?", total,
                     solution="Multiply each note's value by the number of notes and add.", difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST07-11")
def change_back(rng: random.Random):
    price = rng.choice([35, 48, 72, 125, 160, 245, 370])
    paid = next(n for n in (50, 100, 200, 500) if n >= price)
    return numerical(f"A shopkeeper sells an item for ₹{price}. The customer pays with a ₹{paid} note. How much change is returned (in ₹)?",
                     paid - price, solution="Change = amount paid − price.", difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST07-12")
def trader_margin(rng: random.Random):
    cost = rng.choice([10, 15, 20, 25, 30])
    sell = cost + rng.choice([2, 4, 5, 8, 10])
    qty = rng.choice([50, 100, 200])
    return numerical(f"A vegetable trader buys {qty} kg of tomatoes at ₹{cost} per kg from a wholesale market and sells them at ₹{sell} per kg. What is the trader's earning before other costs (in ₹)?",
                     (sell - cost) * qty, solution="Earning = (selling price − buying price) × quantity.", difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST07-12")
def markup_pct(rng: random.Random):
    cost = rng.choice([40, 50, 80, 100, 200])
    pct = rng.choice([5, 10, 20, 25, 50])
    return numerical(f"A shopkeeper buys a shirt for ₹{cost} and sells it at a {pct}% margin on cost. What is the selling price (in ₹)?",
                     cost * (1 + pct / 100), solution="Selling price = cost + margin.", difficulty="medium", tolerance=0.01, unit="₹")


@chapter("SST07-12")
def chain_price(rng: random.Random):
    farm = rng.choice([8, 10, 12, 15])
    w = rng.choice([2, 3, 4])
    r = rng.choice([4, 5, 6, 8])
    return numerical(f"A farmer sells brinjals at ₹{farm} per kg. The wholesaler adds ₹{w} per kg and the retailer adds ₹{r} per kg. What does the consumer pay per kg (in ₹)?",
                     farm + w + r, solution="Each trader in the chain adds a margin.", difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST07-13")
def yield_per_ha(rng: random.Random):
    area = rng.choice([2, 4, 5, 8, 10])
    y = rng.choice([20, 25, 30, 35, 40])
    return numerical(f"A farmer harvests {area * y} quintals of wheat from {area} hectares. What is the yield per hectare (in quintals)?", y,
                     solution="Yield = production ÷ area.", difficulty="easy", tolerance=0.01)


@chapter("SST07-13")
def farm_income(rng: random.Random):
    q = rng.choice([20, 30, 40, 50])
    msp = rng.choice([2015, 2125, 2183, 2275])
    cost = rng.choice([20000, 30000, 40000])
    return numerical(f"A farmer sells {q} quintals of wheat at ₹{msp} per quintal. The cost of cultivation was ₹{cost}. What is the net income (in ₹)?",
                     q * msp - cost, solution="Net income = sales − cost.", difficulty="medium", tolerance=0.01, unit="₹")


@chapter("SST07-20")
def savings_interest(rng: random.Random):
    p = rng.choice([1000, 2000, 5000, 10000])
    r = rng.choice([3, 4, 5, 6, 7])
    t = rng.choice([1, 2, 3])
    return numerical(f"Ravi keeps ₹{p} in a bank deposit at {r}% simple interest per year. How much interest does he earn in {t} year(s) (in ₹)?",
                     p * r * t / 100, solution="Interest = principal × rate × time ÷ 100.", difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST07-20")
def compound_one(rng: random.Random):
    p = rng.choice([1000, 2000, 5000, 10000])
    r = rng.choice([5, 10])
    amt = p * (1 + r / 100) ** 2
    return numerical(f"₹{p} is deposited at {r}% interest compounded yearly. What is the amount after 2 years (in ₹)?", round(amt, 2),
                     solution=f"{p} × (1 + {r}/100)² = ₹{amt:g}.", difficulty="hard", tolerance=0.01, unit="₹")


@chapter("SST07-20")
def emi_total(rng: random.Random):
    emi = rng.choice([500, 1000, 1500, 2000, 2500])
    months = rng.choice([6, 12, 18, 24])
    loan = emi * months * rng.choice([80, 85, 90]) // 100
    return numerical(f"A loan of ₹{loan} is repaid in {months} monthly instalments of ₹{emi}. How much extra (interest) is paid in total (in ₹)?",
                     emi * months - loan, solution="Total paid − loan amount.", difficulty="medium", tolerance=0.01, unit="₹")


# --------------------------------------------------------------------------- Class 6
def _yr(y: int) -> str:
    return f"{-y} BCE" if y < 0 else f"{y} CE"


@chapter("SST06-04")
def years_between(rng: random.Random):
    a = rng.choice([-2600, -1500, -600, -326, -261, -100, -50])
    b = rng.choice([50, 320, 600, 1206, 1526, 1857, 1947])
    gap = b - a - 1  # there is no year zero
    return numerical(f"How many years passed between {_yr(a)} and {_yr(b)}? (Remember there is no year 0.)", gap,
                     solution=f"{-a} years BCE + {b} years CE − 1 = {gap}.", difficulty="hard", tolerance=0.01)


@chapter("SST06-04")
def years_ce(rng: random.Random):
    a = rng.choice([320, 606, 1206, 1336, 1526, 1757, 1857])
    b = rng.choice([1885, 1919, 1947, 1950, 2000, 2024])
    if b <= a:
        return None
    return numerical(f"How many years are there between {a} CE and {b} CE?", b - a, solution="Subtract the earlier year from the later one.",
                     difficulty="easy", tolerance=0.01)


@chapter("SST06-04")
def years_bce(rng: random.Random):
    a, b = sorted(rng.sample([2600, 1900, 1500, 600, 563, 327, 268, 185, 100], 2), reverse=True)
    return numerical(f"How many years are there between {a} BCE and {b} BCE?", a - b,
                     solution="In BCE, earlier years have larger numbers; subtract.", difficulty="medium", tolerance=0.01)


@chapter("SST06-04")
def century_of(rng: random.Random):
    y = rng.choice([45, 120, 199, 320, 476, 606, 999, 1001, 1206, 1498, 1526, 1757, 1857, 1900, 1947, 2001, 2024])
    c = (y - 1) // 100 + 1
    sfx = {1: "st", 2: "nd", 3: "rd"}.get(c % 10 if c % 100 not in (11, 12, 13) else 0, "th")
    right = f"{c}{sfx} century CE"
    def name(n):
        s = {1: "st", 2: "nd", 3: "rd"}.get(n % 10 if n % 100 not in (11, 12, 13) else 0, "th")
        return f"{n}{s} century CE"
    return text_mcq(rng, f"In which century does the year {y} CE fall?", right, [name(c - 1), name(c + 1), name(c + 2)] if c > 1 else [name(2), name(3), name(4)],
                    solution="The 1st century is years 1–100, the 2nd is 101–200, and so on.", difficulty="medium")


@chapter("SST06-04")
def bce_century(rng: random.Random):
    y = rng.choice([50, 150, 326, 563, 600, 1500, 2600])
    c = (y - 1) // 100 + 1
    def name(n):
        s = {1: "st", 2: "nd", 3: "rd"}.get(n % 10 if n % 100 not in (11, 12, 13) else 0, "th")
        return f"{n}{s} century BCE"
    return text_mcq(rng, f"In which century does the year {y} BCE fall?", name(c), [name(c - 1) if c > 1 else name(c + 3), name(c + 1), name(c + 2)],
                    solution="Counting backwards: 1–100 BCE is the 1st century BCE.", difficulty="medium")


@chapter("SST06-02")
def time_diff(rng: random.Random):
    a = rng.choice([0, 15, 30, 45, 60, 75, 82.5, 90])
    b = rng.choice([0, 15, 30, 45, 60, 75, 90, 120])
    if a == b:
        return None
    d = abs(a - b) * 4
    return numerical(f"Two places are at {a:g}° E and {b:g}° E. What is the difference in their local times (in minutes)?", d,
                     solution="Each degree of longitude equals 4 minutes of time.", difficulty="medium", tolerance=0.01, unit="min")


@chapter("SST06-02")
def map_scale(rng: random.Random):
    cm = rng.choice([1, 2, 3, 4, 5, 7.5])
    km = rng.choice([5, 10, 20, 50, 100])
    d = rng.choice([2, 3, 4.5, 6, 8, 10])
    return numerical(f"On a map, {cm:g} cm represents {km} km. Two towns are {d:g} cm apart on the map. What is the real distance (in km)?",
                     d * km / cm, solution="Real distance = map distance × (ground distance per cm).", difficulty="medium", tolerance=0.01, unit="km")


@chapter("SST06-02")
def hemisphere(rng: random.Random):
    lat = rng.choice([-45, -30, -23.5, -10, 10, 23.5, 30, 45, 66.5])
    lon = rng.choice([-120, -75, -45, 30, 77, 90, 140])
    ns = "Northern" if lat > 0 else "Southern"
    ew = "Eastern" if lon > 0 else "Western"
    right = f"{ns} and {ew} hemispheres"
    opts = [f"{a} and {b} hemispheres" for a in ("Northern", "Southern") for b in ("Eastern", "Western")]
    return text_mcq(rng, f"A place lies at {abs(lat):g}° {'N' if lat > 0 else 'S'}, {abs(lon)}° {'E' if lon > 0 else 'W'}. In which hemispheres is it?",
                    right, [o for o in opts if o != right], solution="N/S of the equator and E/W of the prime meridian.", difficulty="easy")


@chapter("SST06-11")
def women_seats(rng: random.Random):
    n = rng.choice([9, 12, 15, 18, 21, 24, 30])
    return numerical(f"A gram panchayat has {n} seats. At least one-third must be reserved for women. How many seats is that?", n // 3,
                     solution="One-third of the seats.", difficulty="easy", tolerance=0.01)


@chapter("SST06-11")
def quorum(rng: random.Random):
    voters = rng.choice([300, 600, 900, 1200, 1500])
    frac = rng.choice([10, 20])
    return numerical(f"A village has {voters} voters. If a Gram Sabha meeting needs at least {frac}% of voters present, how many must attend?",
                     voters * frac // 100, solution="Take the given percentage of all voters.", difficulty="easy", tolerance=0.01)


@chapter("SST06-13")
def daily_wage(rng: random.Random):
    w = rng.choice([250, 300, 350, 400, 500])
    d = rng.choice([6, 10, 15, 20, 26])
    return numerical(f"A worker earns ₹{w} a day and works {d} days in a month. What is the monthly income (in ₹)?", w * d,
                     solution="Income = daily wage × days worked.", difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST06-13")
def unpaid_hours(rng: random.Random):
    h = rng.choice([3, 4, 5, 6])
    d = 7
    return numerical(f"A homemaker spends {h} hours a day on cooking, cleaning and care, every day of the week. How many hours of unpaid work is that in a week?",
                     h * d, solution="Hours per day × 7.", difficulty="easy", tolerance=0.01)


@chapter("SST06-14")
def sales_income(rng: random.Random):
    p = rng.choice([10, 15, 20, 30, 40])
    q = rng.choice([30, 50, 60, 80, 100])
    c = rng.choice([200, 300, 500])
    return numerical(f"A potter sells {q} pots at ₹{p} each. The clay and fuel cost ₹{c}. What does the potter earn (in ₹)?",
                     p * q - c, solution="Earning = sales − cost.", difficulty="easy", tolerance=0.01, unit="₹")


@chapter("SST06-14")
def sector_classify(rng: random.Random):
    acts = {"Fishing": "Primary", "Mining coal": "Primary", "Growing wheat": "Primary", "Rearing cattle": "Primary",
            "Making bread in a bakery": "Secondary", "Weaving cloth in a mill": "Secondary", "Building a house": "Secondary",
            "Making furniture": "Secondary", "Teaching in a school": "Tertiary", "Driving a bus": "Tertiary",
            "Working in a bank": "Tertiary", "Treating patients in a hospital": "Tertiary", "Selling goods in a shop": "Tertiary"}
    a = rng.choice(sorted(acts))
    right = f"{acts[a]} sector"
    return text_mcq(rng, f"'{a}' is an economic activity of which sector?", right,
                    ["Primary sector", "Secondary sector", "Tertiary sector", "Household sector"],
                    solution="Primary uses nature directly; secondary makes goods; tertiary provides services.", difficulty="easy")
