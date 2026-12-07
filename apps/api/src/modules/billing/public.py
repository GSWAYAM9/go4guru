"""Public contract boundary for billing module (Phase 8 F-036)."""

from __future__ import annotations

from dataclasses import dataclass
from uuid import UUID

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.auth_context import AuthenticatedUser
from src.core.config import Settings, get_settings
from src.modules.billing import credits as _credits
from src.modules.billing.router import billing_router
from src.modules.billing.service import (
    assert_quota_for_tenant,
    ensure_default_tenant_subscription,
    get_tenant_subscription,
)

MODULE_NAME = "billing"
MODULE_PHASE = "Phase 8"
MODULE_STATUS = "IMPLEMENTED"


@dataclass(frozen=True, slots=True)
class TenantEntitlementsContract:
    tenant_id: UUID
    plan_code: str
    plan_name: str
    tier: str
    status: str
    seat_limit: int
    max_teachers: int
    max_branches: int
    entitlements: dict[str, bool]


async def attach_default_plan_to_tenant(
    db: AsyncSession,
    *,
    tenant_id: UUID,
    plan_code: str = "school_starter",
) -> TenantEntitlementsContract:
    sub = await ensure_default_tenant_subscription(db, tenant_id=tenant_id, plan_code=plan_code)
    return TenantEntitlementsContract(
        tenant_id=sub.tenant_id,
        plan_code=sub.plan_code,
        plan_name=sub.plan_name,
        tier=sub.tier,
        status=sub.status,
        seat_limit=sub.seat_limit,
        max_teachers=sub.max_teachers,
        max_branches=sub.max_branches,
        entitlements=dict(sub.effective_entitlements),
    )


async def get_tenant_entitlements_contract(
    db: AsyncSession, tenant_id: UUID
) -> TenantEntitlementsContract | None:
    try:
        sub = await get_tenant_subscription(db, tenant_id)
    except Exception:
        return None
    return TenantEntitlementsContract(
        tenant_id=sub.tenant_id,
        plan_code=sub.plan_code,
        plan_name=sub.plan_name,
        tier=sub.tier,
        status=sub.status,
        seat_limit=sub.seat_limit,
        max_teachers=sub.max_teachers,
        max_branches=sub.max_branches,
        entitlements=dict(sub.effective_entitlements),
    )


async def assert_tenant_quota_available(
    db: AsyncSession,
    *,
    tenant_id: UUID,
    resource: str,
    current_used: int,
) -> None:
    await assert_quota_for_tenant(
        db,
        tenant_id=tenant_id,
        resource=resource,
        current_used=current_used,
    )


# --- Student credits (ADR-030) ----------------------------------------------------------------


def credit_settings(request: Request) -> Settings:
    return getattr(request.app.state, "settings", None) or get_settings()


async def require_student_credits(
    db: AsyncSession,
    caller: AuthenticatedUser,
    request: Request | None = None,
    *,
    action: str,
    ref: str | None = None,
    count_repeat: bool = True,
    settings: Settings | None = None,
) -> None:
    """Raise 402/429 before AI work the caller cannot afford. No-op for unmetered users."""
    await _credits.require_credits(
        db,
        caller,
        settings or credit_settings_or_default(request),
        action=action,
        ref=ref,
        count_repeat=count_repeat,
    )


async def charge_student_credits(
    db: AsyncSession,
    caller: AuthenticatedUser,
    request: Request | None = None,
    *,
    action: str,
    ref: str,
    count_repeat: bool = True,
    settings: Settings | None = None,
) -> None:
    """Charge after the work succeeded (once per ref). No-op for unmetered users."""
    await _credits.charge_credits(
        db,
        caller,
        settings or credit_settings_or_default(request),
        action=action,
        ref=ref,
        count_repeat=count_repeat,
    )


def is_metered_student(caller: AuthenticatedUser, settings: Settings) -> bool:
    return _credits.is_metered(caller, settings)


def credit_settings_or_default(request: Request | None) -> Settings:
    return credit_settings(request) if request is not None else get_settings()


__all__ = [
    "MODULE_NAME",
    "MODULE_PHASE",
    "MODULE_STATUS",
    "TenantEntitlementsContract",
    "assert_tenant_quota_available",
    "attach_default_plan_to_tenant",
    "billing_router",
    "charge_student_credits",
    "credit_settings",
    "get_tenant_entitlements_contract",
    "is_metered_student",
    "require_student_credits",
]
