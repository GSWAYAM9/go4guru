"""ORM models for Subscription Plans and Tenant Entitlements (F-036)."""

from __future__ import annotations

from datetime import datetime
from typing import Any
from uuid import UUID

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Uuid, func, text
from sqlalchemy.orm import Mapped, mapped_column

from src.core.database import Base, TimestampMixin, UUIDPrimaryKeyMixin
from src.core.outbox import JSONBVariant


class SubscriptionPlan(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "subscription_plans"

    code: Mapped[str] = mapped_column(String(48), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    tier: Mapped[str] = mapped_column(String(32), nullable=False)
    monthly_price_inr: Mapped[int] = mapped_column(
        Integer, server_default=text("0"), nullable=False
    )
    max_students: Mapped[int] = mapped_column(Integer, server_default=text("100"), nullable=False)
    max_teachers: Mapped[int] = mapped_column(Integer, server_default=text("15"), nullable=False)
    max_branches: Mapped[int] = mapped_column(Integer, server_default=text("2"), nullable=False)
    entitlements_jsonb: Mapped[dict[str, Any]] = mapped_column(
        JSONBVariant, default=dict, nullable=False
    )
    is_active: Mapped[bool] = mapped_column(Boolean, server_default=text("true"), nullable=False)


class TenantSubscription(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "tenant_subscriptions"

    tenant_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("organizations.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    plan_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("subscription_plans.id", ondelete="RESTRICT"),
        nullable=False,
    )
    status: Mapped[str] = mapped_column(String(24), server_default=text("'active'"), nullable=False)
    seat_limit: Mapped[int] = mapped_column(Integer, server_default=text("100"), nullable=False)
    starts_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    ends_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    entitlement_overrides_jsonb: Mapped[dict[str, Any]] = mapped_column(
        JSONBVariant, default=dict, nullable=False
    )


# --- Student credits & payments (ADR-030) ---------------------------------------------------


class CreditAccount(TimestampMixin, Base):
    """One row per student. Locked (FOR UPDATE) for every grant or charge."""

    __tablename__ = "credit_accounts"

    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    plan_code: Mapped[str] = mapped_column(String(48), nullable=False)
    plan_paid_until: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    period_start: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    period_end: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class CreditLot(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A block of granted credits with its own expiry; charges draw from lots."""

    __tablename__ = "credit_lots"

    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    source: Mapped[str] = mapped_column(String(24), nullable=False)
    credits_granted: Mapped[int] = mapped_column(Integer, nullable=False)
    credits_remaining: Mapped[int] = mapped_column(Integer, nullable=False)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    payment_order_id: Mapped[UUID | None] = mapped_column(Uuid(as_uuid=True))


class CreditTransaction(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """Append-only history: grants (+) and charges (-)."""

    __tablename__ = "credit_transactions"

    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    kind: Mapped[str] = mapped_column(String(16), nullable=False)
    action: Mapped[str] = mapped_column(String(48), nullable=False)
    ref: Mapped[str] = mapped_column(String(160), nullable=False)
    credits: Mapped[int] = mapped_column(Integer, nullable=False)
    shortfall: Mapped[int] = mapped_column(Integer, server_default=text("0"), nullable=False)
    uses: Mapped[int] = mapped_column(Integer, server_default=text("1"), nullable=False)
    lots_jsonb: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONBVariant, default=list, nullable=False
    )


class PaymentOrder(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    """A Razorpay order for a plan period or a top-up. Fulfilled at most once."""

    __tablename__ = "payment_orders"

    user_id: Mapped[UUID] = mapped_column(
        Uuid(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    product_code: Mapped[str] = mapped_column(String(48), nullable=False)
    billing_cycle: Mapped[str | None] = mapped_column(String(16))
    amount_paise: Mapped[int] = mapped_column(Integer, nullable=False)
    currency: Mapped[str] = mapped_column(String(3), nullable=False)
    provider_order_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    provider_payment_id: Mapped[str | None] = mapped_column(String(64), unique=True)
    status: Mapped[str] = mapped_column(
        String(16), server_default=text("'created'"), nullable=False
    )
    paid_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
