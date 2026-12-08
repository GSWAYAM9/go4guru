"""Student plan and credit catalogue (ADR-029)."""

from __future__ import annotations

import json

import pytest
from pydantic import ValidationError
from src.modules.billing.student_plans import (
    CATALOGUE_PATH,
    StudentPlanCatalogue,
    load_student_plan_catalogue,
    net_revenue_inr,
    worst_case_margin,
)


def _raw() -> dict:
    return json.loads(CATALOGUE_PATH.read_text(encoding="utf-8"))


def test_catalogue_loads_with_agreed_plans() -> None:
    cat = load_student_plan_catalogue()
    assert [(p.code, p.monthly_price_inr, p.monthly_credits, p.max_lessons) for p in cat.plans] == [
        ("student_starter", 999, 1500, 10),
        ("student_scholar", 1599, 2400, 16),
        ("student_exam_pro", 2499, 3600, 24),
    ]
    assert [p.code for p in cat.plans if p.highlighted] == ["student_scholar"]
    assert cat.free_plan.signup_credits == 200
    assert cat.free_plan.monthly_credits == 50
    assert cat.credits_per_lesson == 150
    assert [(t.credits, t.price_inr) for t in cat.top_ups] == [(500, 299), (1500, 799)]
    assert cat.rules.plan_credits_roll_over is False
    assert cat.rules.top_up_validity_days == 90


def test_no_action_costs_more_than_the_credit_ceiling() -> None:
    cat = load_student_plan_catalogue()
    for price in cat.credit_prices:
        assert price.estimated_cost_inr / price.credits <= cat.credit_cost_ceiling_inr + 1e-9


@pytest.mark.parametrize("yearly", [False, True])
def test_paid_plans_keep_margin_when_every_credit_is_spent(yearly: bool) -> None:
    cat = load_student_plan_catalogue()
    for plan in cat.plans:
        price = plan.yearly_monthly_price_inr if yearly else plan.monthly_price_inr
        margin = worst_case_margin(price, plan.monthly_credits, cat.credit_cost_ceiling_inr)
        # Floors agreed in ADR-036: 45% monthly, 35% yearly, even if every credit is spent.
        assert margin >= (0.35 if yearly else 0.45), plan.code


def test_top_ups_never_sell_below_cost() -> None:
    cat = load_student_plan_catalogue()
    for top_up in cat.top_ups:
        assert (
            worst_case_margin(top_up.price_inr, top_up.credits, cat.credit_cost_ceiling_inr) > 0.25
        )


def test_net_revenue_removes_gst_and_payment_fee() -> None:
    assert round(net_revenue_inr(1180), 2) == round(1000 * (1 - 0.0236), 2)


def test_lesson_count_must_match_credits() -> None:
    raw = _raw()
    raw["plans"][0]["max_lessons"] = 12
    with pytest.raises(ValidationError, match="max_lessons"):
        StudentPlanCatalogue.model_validate(raw)


def test_overpriced_action_is_rejected() -> None:
    raw = _raw()
    raw["credit_prices"][0]["credits"] = 10  # lesson step at ₹0.88 per credit
    with pytest.raises(ValidationError, match="ceiling"):
        StudentPlanCatalogue.model_validate(raw)


def test_free_plan_must_cover_a_trial_lesson() -> None:
    raw = _raw()
    raw["free_plan"]["signup_credits"] = 100
    with pytest.raises(ValidationError, match="trial lesson"):
        StudentPlanCatalogue.model_validate(raw)


def test_duplicate_action_is_rejected() -> None:
    raw = _raw()
    raw["credit_prices"].append(dict(raw["credit_prices"][-1]))
    with pytest.raises(ValidationError, match="duplicate"):
        StudentPlanCatalogue.model_validate(raw)
