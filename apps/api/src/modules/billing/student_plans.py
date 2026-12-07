"""Student plan and credit catalogue (ADR-029).

The catalogue lives in ``student_plans.json`` next to this file so the web pricing page
can be checked against the same numbers in its tests. Everything here is deterministic:
prices, credit allowances and credit prices are never decided by an LLM.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

from pydantic import BaseModel, Field, model_validator

CATALOGUE_PATH = Path(__file__).with_name("student_plans.json")

# Net revenue after 18% GST (prices are GST-inclusive) and the 2.36% Razorpay fee.
GST_RATE = 0.18
PAYMENT_FEE_RATE = 0.0236
LESSON_STEPS = 5


class CreditRules(BaseModel):
    plan_credits_roll_over: bool
    top_up_validity_days: int = Field(ge=1, le=365)
    spend_order: list[str]
    daily_credit_cap: int = Field(ge=1)
    charge_only_on_success: bool


class FreePlan(BaseModel):
    code: str
    name: str
    signup_credits: int = Field(ge=0)
    monthly_credits: int = Field(ge=0)
    includes: list[str]
    excludes: list[str]


class StudentPlan(BaseModel):
    code: str
    name: str
    monthly_price_inr: int = Field(gt=0)
    yearly_monthly_price_inr: int = Field(gt=0)
    monthly_price_usd: int = Field(gt=0)
    yearly_monthly_price_usd: int = Field(gt=0)
    monthly_credits: int = Field(gt=0)
    max_lessons: int = Field(gt=0)
    highlighted: bool = False


class TopUp(BaseModel):
    code: str
    credits: int = Field(gt=0)
    price_inr: int = Field(gt=0)
    price_usd: int = Field(gt=0)


class CreditPrice(BaseModel):
    action: str
    label: str
    credits: int = Field(gt=0)
    estimated_cost_inr: float = Field(ge=0)


class StudentPlanCatalogue(BaseModel):
    version: str
    credit_cost_ceiling_inr: float = Field(gt=0)
    rules: CreditRules
    free_plan: FreePlan
    plans: list[StudentPlan]
    top_ups: list[TopUp]
    credit_prices: list[CreditPrice]

    @model_validator(mode="after")
    def _check_consistency(self) -> StudentPlanCatalogue:
        actions = [p.action for p in self.credit_prices]
        if len(actions) != len(set(actions)):
            raise ValueError("credit_prices has a duplicate action")
        if "whiteboard_lesson_step" not in actions:
            raise ValueError("credit_prices must price whiteboard_lesson_step")
        for price in self.credit_prices:
            if price.estimated_cost_inr / price.credits > self.credit_cost_ceiling_inr + 1e-9:
                raise ValueError(f"{price.action} costs more per credit than the ceiling")
        lesson = self.credits_for("whiteboard_lesson_step") * LESSON_STEPS
        for plan in self.plans:
            if plan.monthly_credits // lesson != plan.max_lessons:
                raise ValueError(f"{plan.code}: max_lessons does not match its credits")
            if plan.yearly_monthly_price_inr >= plan.monthly_price_inr:
                raise ValueError(f"{plan.code}: yearly price must be lower than monthly")
        if self.free_plan.signup_credits < lesson:
            raise ValueError("Free sign-up credits must cover one full trial lesson")
        return self

    def credits_for(self, action: str) -> int:
        for price in self.credit_prices:
            if price.action == action:
                return price.credits
        raise KeyError(action)

    @property
    def credits_per_lesson(self) -> int:
        return self.credits_for("whiteboard_lesson_step") * LESSON_STEPS


def net_revenue_inr(price_inr: float) -> float:
    """What go4guru keeps from a GST-inclusive price after GST and the payment fee."""
    return price_inr / (1 + GST_RATE) * (1 - PAYMENT_FEE_RATE)


def worst_case_margin(price_inr: float, credits: int, ceiling_inr: float) -> float:
    """Share of net revenue kept if every credit is spent at the ceiling cost."""
    net = net_revenue_inr(price_inr)
    return (net - credits * ceiling_inr) / net


@lru_cache(maxsize=1)
def load_student_plan_catalogue() -> StudentPlanCatalogue:
    data = json.loads(CATALOGUE_PATH.read_text(encoding="utf-8"))
    return StudentPlanCatalogue.model_validate(data)
