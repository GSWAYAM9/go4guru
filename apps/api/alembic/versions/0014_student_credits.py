"""Student credits and Razorpay payment orders (ADR-030).

- credit_accounts: one row per student (plan, paid-until, current 30-day period). Row-locked
  for every grant or charge so concurrent requests cannot double-spend.
- credit_lots: blocks of granted credits, each with its own expiry.
- credit_transactions: append-only history; a charge is unique per (user, action, ref).
- payment_orders: Razorpay orders, fulfilled at most once.

Expand-only: four new tables; nothing existing changes.

Revision ID: 0014_student_credits
Revises: 0013_homework_multi_question
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0014_student_credits"
down_revision = "0013_homework_multi_question"
branch_labels = None
depends_on = None


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    ]


def _user_fk(table: str) -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint(
        ["user_id"], ["users.id"], name=op.f(f"fk_{table}_user_id_users"), ondelete="CASCADE"
    )


def upgrade() -> None:
    op.create_table(
        "credit_accounts",
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("plan_code", sa.String(length=48), nullable=False),
        sa.Column("plan_paid_until", sa.DateTime(timezone=True), nullable=True),
        sa.Column("period_start", sa.DateTime(timezone=True), nullable=False),
        sa.Column("period_end", sa.DateTime(timezone=True), nullable=False),
        *_timestamps(),
        sa.CheckConstraint("period_end > period_start", name=op.f("ck_credit_accounts_period")),
        _user_fk("credit_accounts"),
        sa.PrimaryKeyConstraint("user_id", name=op.f("pk_credit_accounts")),
    )

    op.create_table(
        "payment_orders",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("product_code", sa.String(length=48), nullable=False),
        sa.Column("billing_cycle", sa.String(length=16), nullable=True),
        sa.Column("amount_paise", sa.Integer(), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("provider_order_id", sa.String(length=64), nullable=False),
        sa.Column("provider_payment_id", sa.String(length=64), nullable=True),
        sa.Column(
            "status", sa.String(length=16), server_default=sa.text("'created'"), nullable=False
        ),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        *_timestamps(),
        sa.CheckConstraint("amount_paise > 0", name=op.f("ck_payment_orders_amount")),
        sa.CheckConstraint("status IN ('created', 'paid')", name=op.f("ck_payment_orders_status")),
        sa.CheckConstraint(
            "billing_cycle IS NULL OR billing_cycle IN ('monthly', 'yearly')",
            name=op.f("ck_payment_orders_cycle"),
        ),
        _user_fk("payment_orders"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_payment_orders")),
        sa.UniqueConstraint("provider_order_id", name=op.f("uq_payment_orders_provider_order_id")),
        sa.UniqueConstraint(
            "provider_payment_id", name=op.f("uq_payment_orders_provider_payment_id")
        ),
    )
    op.create_index("ix_payment_orders_user_created", "payment_orders", ["user_id", "created_at"])

    op.create_table(
        "credit_lots",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("source", sa.String(length=24), nullable=False),
        sa.Column("credits_granted", sa.Integer(), nullable=False),
        sa.Column("credits_remaining", sa.Integer(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("payment_order_id", sa.Uuid(), nullable=True),
        *_timestamps(),
        sa.CheckConstraint("credits_granted > 0", name=op.f("ck_credit_lots_granted")),
        sa.CheckConstraint(
            "credits_remaining >= 0 AND credits_remaining <= credits_granted",
            name=op.f("ck_credit_lots_remaining"),
        ),
        sa.CheckConstraint(
            "source IN ('free_signup', 'free_monthly', 'plan', 'topup', 'grant')",
            name=op.f("ck_credit_lots_source"),
        ),
        _user_fk("credit_lots"),
        sa.ForeignKeyConstraint(
            ["payment_order_id"],
            ["payment_orders.id"],
            name=op.f("fk_credit_lots_payment_order_id_payment_orders"),
            ondelete="SET NULL",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_credit_lots")),
    )
    op.create_index("ix_credit_lots_user_expires", "credit_lots", ["user_id", "expires_at"])

    op.create_table(
        "credit_transactions",
        sa.Column("id", sa.Uuid(), server_default=sa.text("gen_random_uuid()"), nullable=False),
        sa.Column("user_id", sa.Uuid(), nullable=False),
        sa.Column("kind", sa.String(length=16), nullable=False),
        sa.Column("action", sa.String(length=48), nullable=False),
        sa.Column("ref", sa.String(length=160), nullable=False),
        sa.Column("credits", sa.Integer(), nullable=False),
        sa.Column("shortfall", sa.Integer(), server_default=sa.text("0"), nullable=False),
        sa.Column("uses", sa.Integer(), server_default=sa.text("1"), nullable=False),
        sa.Column(
            "lots_jsonb",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        *_timestamps(),
        sa.CheckConstraint("kind IN ('grant', 'charge')", name=op.f("ck_credit_transactions_kind")),
        sa.CheckConstraint("shortfall >= 0", name=op.f("ck_credit_transactions_shortfall")),
        _user_fk("credit_transactions"),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_credit_transactions")),
        sa.UniqueConstraint(
            "user_id",
            "kind",
            "action",
            "ref",
            name=op.f("uq_credit_transactions_user_kind_action_ref"),
        ),
    )
    op.create_index(
        "ix_credit_transactions_user_created", "credit_transactions", ["user_id", "created_at"]
    )


def downgrade() -> None:
    op.drop_index("ix_credit_transactions_user_created", table_name="credit_transactions")
    op.drop_table("credit_transactions")
    op.drop_index("ix_credit_lots_user_expires", table_name="credit_lots")
    op.drop_table("credit_lots")
    op.drop_index("ix_payment_orders_user_created", table_name="payment_orders")
    op.drop_table("payment_orders")
    op.drop_table("credit_accounts")
