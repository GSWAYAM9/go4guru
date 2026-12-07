"""Student credit ledger (ADR-030).

Deterministic rules, no LLM involvement (AGENTS.md §4):

- Every student has one ``credit_accounts`` row, locked ``FOR UPDATE`` for each grant or
  charge, so two requests cannot spend the same credits.
- Credits live in ``credit_lots``, each with its own expiry. Charges draw from plan and free
  credits first (soonest expiry first) and from top-ups last.
- Periods are 30 days. When a period ends, a new one starts on the next request: a paid plan
  grants its monthly credits, otherwise the free plan grants its monthly credits. Plan and free
  monthly credits expire with their period (no rollover); top-ups last 90 days; the one-time
  sign-up credits do not expire.
- A charge is unique per (student, action, ref). Repeating the same ref is free up to
  ``MAX_USES_PER_REF`` (e.g. replaying a lesson step's narration).
- Only students who are not part of an institution are metered; institutions pay per seat.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID
from zoneinfo import ZoneInfo

from fastapi import status
from sqlalchemy import func, or_, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.auth_context import AuthenticatedUser
from src.core.config import Settings
from src.core.errors import AppError
from src.modules.billing.models import CreditAccount, CreditLot, CreditTransaction, PaymentOrder
from src.modules.billing.student_plans import (
    StudentPlan,
    StudentPlanCatalogue,
    load_student_plan_catalogue,
)

PERIOD = timedelta(days=30)
YEAR = timedelta(days=365)
MAX_USES_PER_REF = 8
DAY_ZONE = ZoneInfo("Asia/Kolkata")
FREE_PLAN_CODE = "student_free"
NON_METERED_ROLES = frozenset(
    {
        "parent",
        "teacher",
        "mentor",
        "school_admin",
        "content_admin",
        "academic_reviewer",
        "platform_admin",
    }
)
# Plan and free credits are spent before top-ups.
_SPEND_RANK = {"free_monthly": 0, "plan": 0, "free_signup": 1, "grant": 1, "topup": 2}


@dataclass(frozen=True, slots=True)
class CreditCheck:
    metered: bool
    allowed: bool
    cost: int
    balance: int
    reason: str | None = None


@dataclass(frozen=True, slots=True)
class CreditCharge:
    metered: bool
    charged: int
    shortfall: int
    balance: int
    repeat: bool


def is_metered(caller: AuthenticatedUser, settings: Settings) -> bool:
    if not settings.credits_enforced:
        return False
    if caller.tenant_id is not None:
        return False
    roles = set(caller.roles)
    return "student" in roles and not (roles & NON_METERED_ROLES)


def _now(now: datetime | None) -> datetime:
    return now or datetime.now(UTC)


def _cost(catalogue: StudentPlanCatalogue, action: str) -> int:
    try:
        return catalogue.credits_for(action)
    except KeyError as exc:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="UNKNOWN_CREDIT_ACTION",
            message=f"'{action}' is not a priced action.",
        ) from exc


def _plan(catalogue: StudentPlanCatalogue, code: str) -> StudentPlan | None:
    return next((p for p in catalogue.plans if p.code == code), None)


async def _grant(
    db: AsyncSession,
    *,
    user_id: UUID,
    source: str,
    credits: int,
    expires_at: datetime | None,
    ref: str,
    payment_order_id: UUID | None = None,
) -> None:
    if credits <= 0:
        return
    lot = CreditLot(
        user_id=user_id,
        source=source,
        credits_granted=credits,
        credits_remaining=credits,
        expires_at=expires_at,
        payment_order_id=payment_order_id,
    )
    db.add(lot)
    await db.flush()
    db.add(
        CreditTransaction(
            user_id=user_id,
            kind="grant",
            action=source,
            ref=ref,
            credits=credits,
            lots_jsonb=[{"lot_id": str(lot.id), "credits": credits}],
        )
    )
    await db.flush()


async def _lock_account(
    db: AsyncSession, user_id: UUID, catalogue: StudentPlanCatalogue, now: datetime
) -> CreditAccount:
    account = await db.scalar(
        select(CreditAccount).where(CreditAccount.user_id == user_id).with_for_update()
    )
    if account is None:
        inserted = await db.execute(
            pg_insert(CreditAccount)
            .values(
                user_id=user_id,
                plan_code=FREE_PLAN_CODE,
                period_start=now,
                period_end=now + PERIOD,
            )
            .on_conflict_do_nothing(index_elements=["user_id"])
            .returning(CreditAccount.user_id)
        )
        if inserted.first() is not None:
            await _grant(
                db,
                user_id=user_id,
                source="free_signup",
                credits=catalogue.free_plan.signup_credits,
                expires_at=None,
                ref="signup",
            )
        account = await db.scalar(
            select(CreditAccount)
            .where(CreditAccount.user_id == user_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        assert account is not None
    await _roll_periods(db, account, catalogue, now)
    return account


async def _roll_periods(
    db: AsyncSession, account: CreditAccount, catalogue: StudentPlanCatalogue, now: datetime
) -> None:
    if now < account.period_end:
        return
    # Skip whole missed periods; only the current one is granted (no back-pay).
    missed = int((now - account.period_end) / PERIOD)
    account.period_start = account.period_end + missed * PERIOD
    account.period_end = account.period_start + PERIOD
    plan = _plan(catalogue, account.plan_code)
    paid = (
        plan is not None
        and account.plan_paid_until is not None
        and account.plan_paid_until > account.period_start
    )
    ref = f"period:{account.period_start.isoformat()}"
    if paid and plan is not None:
        await _grant(
            db,
            user_id=account.user_id,
            source="plan",
            credits=plan.monthly_credits,
            expires_at=account.period_end,
            ref=ref,
        )
    else:
        account.plan_code = FREE_PLAN_CODE
        await _grant(
            db,
            user_id=account.user_id,
            source="free_monthly",
            credits=catalogue.free_plan.monthly_credits,
            expires_at=account.period_end,
            ref=ref,
        )
    await db.flush()


def _live_lot_filter(user_id: UUID, now: datetime) -> list[Any]:
    return [
        CreditLot.user_id == user_id,
        CreditLot.credits_remaining > 0,
        or_(CreditLot.expires_at.is_(None), CreditLot.expires_at > now),
    ]


async def _balance(db: AsyncSession, user_id: UUID, now: datetime) -> int:
    total = await db.scalar(
        select(func.coalesce(func.sum(CreditLot.credits_remaining), 0)).where(
            *_live_lot_filter(user_id, now)
        )
    )
    return int(total or 0)


async def _spent_today(db: AsyncSession, user_id: UUID, now: datetime) -> int:
    local_midnight = now.astimezone(DAY_ZONE).replace(hour=0, minute=0, second=0, microsecond=0)
    spent = await db.scalar(
        select(func.coalesce(func.sum(-CreditTransaction.credits), 0)).where(
            CreditTransaction.user_id == user_id,
            CreditTransaction.kind == "charge",
            CreditTransaction.created_at >= local_midnight.astimezone(UTC),
        )
    )
    return int(spent or 0)


async def _existing_charge(
    db: AsyncSession, user_id: UUID, action: str, ref: str, *, lock: bool = False
) -> CreditTransaction | None:
    stmt = select(CreditTransaction).where(
        CreditTransaction.user_id == user_id,
        CreditTransaction.kind == "charge",
        CreditTransaction.action == action,
        CreditTransaction.ref == ref,
    )
    if lock:
        stmt = stmt.with_for_update()
    return await db.scalar(stmt)


async def check_credits(
    db: AsyncSession,
    caller: AuthenticatedUser,
    settings: Settings,
    *,
    action: str,
    ref: str | None = None,
    count_repeat: bool = True,
    now: datetime | None = None,
) -> CreditCheck:
    """Can the caller afford ``action`` now? Creates the account and rolls periods if needed.

    With ``count_repeat=False`` a ref that was already charged is always allowed (used where a
    repeat costs us nothing, e.g. cached audio or reading more pages of the same homework).
    """
    catalogue = load_student_plan_catalogue()
    cost = _cost(catalogue, action)
    if not is_metered(caller, settings):
        return CreditCheck(metered=False, allowed=True, cost=cost, balance=0)
    at = _now(now)
    await _lock_account(db, caller.id, catalogue, at)
    balance = await _balance(db, caller.id, at)
    result: CreditCheck
    existing = await _existing_charge(db, caller.id, action, ref) if ref else None
    if existing is not None:
        allowed = (not count_repeat) or existing.uses < MAX_USES_PER_REF
        result = CreditCheck(
            metered=True,
            allowed=allowed,
            cost=0,
            balance=balance,
            reason=None if allowed else "REPEAT_LIMIT",
        )
    elif await _spent_today(db, caller.id, at) + cost > catalogue.rules.daily_credit_cap:
        result = CreditCheck(True, False, cost, balance, "DAILY_CAP_REACHED")
    elif balance < cost:
        result = CreditCheck(True, False, cost, balance, "INSUFFICIENT_CREDITS")
    else:
        result = CreditCheck(True, True, cost, balance)
    await db.commit()
    return result


def raise_if_not_allowed(check: CreditCheck) -> None:
    if check.allowed:
        return
    messages = {
        "INSUFFICIENT_CREDITS": (
            status.HTTP_402_PAYMENT_REQUIRED,
            f"You need {check.cost} credits for this and have {check.balance}. "
            "Buy a top-up or upgrade your plan on the Credits page.",
        ),
        "DAILY_CAP_REACHED": (
            status.HTTP_429_TOO_MANY_REQUESTS,
            "You have reached today's credit limit. It resets at midnight (IST).",
        ),
        "REPEAT_LIMIT": (
            status.HTTP_429_TOO_MANY_REQUESTS,
            "This item has been replayed too many times.",
        ),
    }
    code = check.reason or "INSUFFICIENT_CREDITS"
    http_status, message = messages[code]
    raise AppError(
        status_code=http_status,
        code=code,
        message=message,
        details={"cost": check.cost, "balance": check.balance},
    )


async def require_credits(
    db: AsyncSession,
    caller: AuthenticatedUser,
    settings: Settings,
    *,
    action: str,
    ref: str | None = None,
    count_repeat: bool = True,
) -> CreditCheck:
    check = await check_credits(
        db, caller, settings, action=action, ref=ref, count_repeat=count_repeat
    )
    raise_if_not_allowed(check)
    return check


async def charge_credits(
    db: AsyncSession,
    caller: AuthenticatedUser,
    settings: Settings,
    *,
    action: str,
    ref: str,
    allow_shortfall: bool = True,
    count_repeat: bool = True,
    now: datetime | None = None,
) -> CreditCharge:
    """Charge ``action`` once per ``ref``. Call after the work succeeded.

    With ``allow_shortfall`` (the default, used after the AI work is already done) the balance
    is taken down to zero and the missing amount is recorded as ``shortfall``. Without it, an
    unaffordable charge raises 402 and nothing changes.
    """
    catalogue = load_student_plan_catalogue()
    cost = _cost(catalogue, action)
    if not is_metered(caller, settings):
        return CreditCharge(metered=False, charged=0, shortfall=0, balance=0, repeat=False)
    at = _now(now)
    await _lock_account(db, caller.id, catalogue, at)

    existing = await _existing_charge(db, caller.id, action, ref, lock=True)
    if existing is not None and not count_repeat:
        balance = await _balance(db, caller.id, at)
        await db.commit()
        return CreditCharge(True, 0, 0, balance, repeat=True)
    if existing is not None:
        if existing.uses >= MAX_USES_PER_REF:
            await db.rollback()
            raise_if_not_allowed(CreditCheck(True, False, 0, 0, "REPEAT_LIMIT"))
        existing.uses += 1
        balance = await _balance(db, caller.id, at)
        await db.commit()
        return CreditCharge(True, 0, 0, balance, repeat=True)

    lots = (
        await db.scalars(
            select(CreditLot).where(*_live_lot_filter(caller.id, at)).with_for_update()
        )
    ).all()
    far_future = datetime.max.replace(tzinfo=UTC)
    lots = sorted(
        lots,
        key=lambda lot: (
            _SPEND_RANK.get(lot.source, 1),
            lot.expires_at or far_future,
            lot.created_at,
        ),
    )
    remaining = cost
    used: list[dict[str, Any]] = []
    for lot in lots:
        if remaining == 0:
            break
        take = min(lot.credits_remaining, remaining)
        lot.credits_remaining -= take
        remaining -= take
        used.append({"lot_id": str(lot.id), "credits": take})
    if remaining and not allow_shortfall:
        await db.rollback()
        balance = cost - remaining
        raise_if_not_allowed(CreditCheck(True, False, cost, balance, "INSUFFICIENT_CREDITS"))

    db.add(
        CreditTransaction(
            user_id=caller.id,
            kind="charge",
            action=action,
            ref=ref,
            credits=-(cost - remaining),
            shortfall=remaining,
            lots_jsonb=used,
        )
    )
    await db.flush()
    balance = await _balance(db, caller.id, at)
    await db.commit()
    return CreditCharge(True, cost - remaining, remaining, balance, repeat=False)


# --- Summary & history ------------------------------------------------------------------------


async def credit_summary(
    db: AsyncSession,
    caller: AuthenticatedUser,
    settings: Settings,
    *,
    now: datetime | None = None,
) -> dict[str, Any]:
    catalogue = load_student_plan_catalogue()
    metered = is_metered(caller, settings)
    if not metered:
        return {
            "metered": False,
            "balance": 0,
            "plan_credits": 0,
            "top_up_credits": 0,
            "plan_code": None,
            "plan_name": None,
            "plan_paid_until": None,
            "next_refill_at": None,
            "next_refill_credits": 0,
            "spent_today": 0,
            "daily_cap": catalogue.rules.daily_credit_cap,
        }
    at = _now(now)
    account = await _lock_account(db, caller.id, catalogue, at)
    lots = (await db.scalars(select(CreditLot).where(*_live_lot_filter(caller.id, at)))).all()
    top_up = sum(lot.credits_remaining for lot in lots if lot.source == "topup")
    total = sum(lot.credits_remaining for lot in lots)
    plan = _plan(catalogue, account.plan_code)
    paid_next = (
        plan is not None
        and account.plan_paid_until is not None
        and account.plan_paid_until > account.period_end
    )
    summary = {
        "metered": True,
        "balance": total,
        "plan_credits": total - top_up,
        "top_up_credits": top_up,
        "plan_code": account.plan_code,
        "plan_name": plan.name if plan else catalogue.free_plan.name,
        "plan_paid_until": account.plan_paid_until,
        "next_refill_at": account.period_end,
        "next_refill_credits": (
            plan.monthly_credits if paid_next and plan else catalogue.free_plan.monthly_credits
        ),
        "spent_today": await _spent_today(db, caller.id, at),
        "daily_cap": catalogue.rules.daily_credit_cap,
    }
    await db.commit()
    return summary


async def credit_history(
    db: AsyncSession, caller: AuthenticatedUser, *, limit: int = 50
) -> list[CreditTransaction]:
    rows = await db.scalars(
        select(CreditTransaction)
        .where(CreditTransaction.user_id == caller.id)
        .order_by(CreditTransaction.created_at.desc())
        .limit(limit)
    )
    return list(rows.all())


# --- Purchases ------------------------------------------------------------------------------


def price_for(product_code: str, billing_cycle: str | None) -> tuple[int, str | None]:
    """Return (amount in rupees, normalised cycle) from the catalogue; never from the client."""
    catalogue = load_student_plan_catalogue()
    plan = _plan(catalogue, product_code)
    if plan is not None:
        if billing_cycle == "yearly":
            return plan.yearly_monthly_price_inr * 12, "yearly"
        if billing_cycle in (None, "monthly"):
            return plan.monthly_price_inr, "monthly"
    else:
        top_up = next((t for t in catalogue.top_ups if t.code == product_code), None)
        if top_up is not None:
            return top_up.price_inr, None
    raise AppError(
        status_code=status.HTTP_400_BAD_REQUEST,
        code="UNKNOWN_PRODUCT",
        message="Choose a plan (monthly or yearly) or a top-up.",
    )


async def fulfil_order(
    db: AsyncSession,
    *,
    provider_order_id: str,
    provider_payment_id: str,
    amount_paise: int | None = None,
    now: datetime | None = None,
) -> PaymentOrder | None:
    """Grant what an order bought. Safe to call more than once (checkout and webhook)."""
    catalogue = load_student_plan_catalogue()
    at = _now(now)
    order = await db.scalar(
        select(PaymentOrder)
        .where(PaymentOrder.provider_order_id == provider_order_id)
        .with_for_update()
    )
    if order is None:
        await db.rollback()
        return None
    if order.status == "paid":
        await db.commit()
        return order
    if amount_paise is not None and amount_paise != order.amount_paise:
        await db.rollback()
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="PAYMENT_AMOUNT_MISMATCH",
            message="The paid amount does not match the order.",
        )

    account = await _lock_account(db, order.user_id, catalogue, at)
    order.status = "paid"
    order.provider_payment_id = provider_payment_id
    order.paid_at = at
    ref = f"order:{order.id}"

    plan = _plan(catalogue, order.product_code)
    if plan is not None:
        length = YEAR if order.billing_cycle == "yearly" else PERIOD
        renewing = (
            account.plan_code == plan.code
            and account.plan_paid_until is not None
            and account.plan_paid_until > at
        )
        if renewing:
            # Same plan still running: extend it; the next period grants its credits.
            assert account.plan_paid_until is not None
            account.plan_paid_until = account.plan_paid_until + length
        else:
            account.plan_code = plan.code
            account.plan_paid_until = at + length
            account.period_start = at
            account.period_end = at + PERIOD
            await _grant(
                db,
                user_id=order.user_id,
                source="plan",
                credits=plan.monthly_credits,
                expires_at=account.period_end,
                ref=ref,
                payment_order_id=order.id,
            )
    else:
        top_up = next(t for t in catalogue.top_ups if t.code == order.product_code)
        await _grant(
            db,
            user_id=order.user_id,
            source="topup",
            credits=top_up.credits,
            expires_at=at + timedelta(days=catalogue.rules.top_up_validity_days),
            ref=ref,
            payment_order_id=order.id,
        )
    await db.commit()
    return order
