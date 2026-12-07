"""Pydantic v2 schemas for Subscription Plans & Tenant Entitlements (F-036)."""

from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


class SubscriptionPlanResponse(BaseModel):
    id: UUID
    code: str
    name: str
    tier: str
    monthly_price_inr: int
    max_students: int
    max_teachers: int
    max_branches: int
    entitlements: dict[str, bool]
    is_active: bool


class TenantSubscriptionResponse(BaseModel):
    id: UUID
    tenant_id: UUID
    plan_id: UUID
    plan_code: str
    plan_name: str
    tier: str
    status: str
    seat_limit: int
    max_teachers: int
    max_branches: int
    effective_entitlements: dict[str, bool]
    starts_at: datetime
    ends_at: datetime | None


class TenantSubscriptionUpdateRequest(BaseModel):
    plan_code: str = Field(min_length=2, max_length=48)
    status: Literal["trial", "active", "past_due", "cancelled"] = "active"
    seat_limit: int | None = Field(default=None, ge=1, le=100000)
    entitlement_overrides: dict[str, bool] | None = None


class PublicCreditPrice(BaseModel):
    action: str
    label: str
    credits: int


class PublicTopUp(BaseModel):
    code: str
    credits: int
    price_inr: int
    price_usd: int


class PublicStudentPlan(BaseModel):
    code: str
    name: str
    monthly_price_inr: int
    yearly_monthly_price_inr: int
    monthly_price_usd: int
    yearly_monthly_price_usd: int
    monthly_credits: int
    max_lessons: int
    highlighted: bool


class PublicFreePlan(BaseModel):
    code: str
    name: str
    signup_credits: int
    monthly_credits: int
    includes: list[str]


class StudentPlanCatalogueResponse(BaseModel):
    """Public pricing data. Internal vendor cost estimates are never included."""

    version: str
    credits_per_lesson: int
    plan_credits_roll_over: bool
    top_up_validity_days: int
    free_plan: PublicFreePlan
    plans: list[PublicStudentPlan]
    top_ups: list[PublicTopUp]
    credit_prices: list[PublicCreditPrice]


# --- Student credits & payments (ADR-030) ---------------------------------------------------

CreditAction = Literal[
    "whiteboard_lesson_step",
    "voice_doubt",
    "hard_doubt",
    "mock_test",
    "photo_doubt",
    "chat_message",
    "practice_set",
    "read_aloud",
]


class CreditSummaryResponse(BaseModel):
    metered: bool
    balance: int
    plan_credits: int
    top_up_credits: int
    plan_code: str | None
    plan_name: str | None
    plan_paid_until: datetime | None
    next_refill_at: datetime | None
    next_refill_credits: int
    spent_today: int
    daily_cap: int
    payments_enabled: bool


class CreditTransactionOut(BaseModel):
    id: UUID
    kind: str
    action: str
    credits: int
    shortfall: int
    uses: int
    created_at: datetime


class CreditCheckRequest(BaseModel):
    action: CreditAction
    ref: str | None = Field(default=None, min_length=1, max_length=160)


class CreditCheckResponse(BaseModel):
    metered: bool
    allowed: bool
    cost: int
    balance: int
    reason: str | None


class CreditChargeRequest(BaseModel):
    action: CreditAction
    ref: str = Field(min_length=1, max_length=160, pattern=r"^[A-Za-z0-9:_\-.]+$")


class CreditChargeResponse(BaseModel):
    metered: bool
    charged: int
    shortfall: int
    balance: int
    repeat: bool


class CheckoutOrderRequest(BaseModel):
    product_code: str = Field(min_length=2, max_length=48)
    billing_cycle: Literal["monthly", "yearly"] | None = None


class CheckoutOrderResponse(BaseModel):
    order_id: str
    key_id: str
    amount_paise: int
    currency: str
    product_code: str
    billing_cycle: str | None
    description: str


class CheckoutVerifyRequest(BaseModel):
    razorpay_order_id: str = Field(min_length=1, max_length=64)
    razorpay_payment_id: str = Field(min_length=1, max_length=64)
    razorpay_signature: str = Field(min_length=1, max_length=256)
