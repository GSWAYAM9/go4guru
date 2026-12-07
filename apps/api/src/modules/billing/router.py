"""FastAPI router for Subscription Plans & Tenant Entitlements (/api/v1/billing/*)."""

from __future__ import annotations

import json
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.auth_context import (
    AuthenticatedUser,
    get_current_user,
    get_db_session,
    require_permissions,
)
from src.core.config import Settings, get_settings
from src.core.errors import AppError
from src.modules.billing import credits as credit_service
from src.modules.billing import razorpay
from src.modules.billing.models import PaymentOrder
from src.modules.billing.schemas import (
    CheckoutOrderRequest,
    CheckoutOrderResponse,
    CheckoutVerifyRequest,
    CreditChargeRequest,
    CreditChargeResponse,
    CreditCheckRequest,
    CreditCheckResponse,
    CreditSummaryResponse,
    CreditTransactionOut,
    PublicCreditPrice,
    PublicFreePlan,
    PublicStudentPlan,
    PublicTopUp,
    StudentPlanCatalogueResponse,
    SubscriptionPlanResponse,
    TenantSubscriptionResponse,
    TenantSubscriptionUpdateRequest,
)
from src.modules.billing.service import (
    get_tenant_subscription,
    list_subscription_plans,
    update_tenant_subscription,
)
from src.modules.billing.student_plans import load_student_plan_catalogue

billing_router = APIRouter(prefix="/api/v1/billing", tags=["billing"])


@billing_router.get("/student-plans", response_model=StudentPlanCatalogueResponse)
async def list_student_plans_endpoint() -> StudentPlanCatalogueResponse:
    """Public student pricing (ADR-029).

    Deliberately unauthenticated: it returns only the prices and credit allowances shown on
    the public pricing page. No user, tenant or vendor-cost data is read or returned.
    """
    catalogue = load_student_plan_catalogue()
    return StudentPlanCatalogueResponse(
        version=catalogue.version,
        credits_per_lesson=catalogue.credits_per_lesson,
        plan_credits_roll_over=catalogue.rules.plan_credits_roll_over,
        top_up_validity_days=catalogue.rules.top_up_validity_days,
        free_plan=PublicFreePlan(**catalogue.free_plan.model_dump(exclude={"excludes"})),
        plans=[PublicStudentPlan(**p.model_dump()) for p in catalogue.plans],
        top_ups=[PublicTopUp(**t.model_dump()) for t in catalogue.top_ups],
        credit_prices=[
            PublicCreditPrice(**c.model_dump(exclude={"estimated_cost_inr"}))
            for c in catalogue.credit_prices
        ],
    )


@billing_router.get("/plans", response_model=list[SubscriptionPlanResponse])
async def list_plans_endpoint(
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
    _caller: AuthenticatedUser = Depends(require_permissions("billing:manage_subscription")),  # noqa: B008
) -> list[SubscriptionPlanResponse]:
    return await list_subscription_plans(db)


@billing_router.get("/tenants/{tenant_id}/subscription", response_model=TenantSubscriptionResponse)
async def get_tenant_subscription_endpoint(
    tenant_id: UUID,
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
    caller: AuthenticatedUser = Depends(require_permissions("billing:manage_subscription")),  # noqa: B008
) -> TenantSubscriptionResponse:
    if not caller.has_role("platform_admin") and caller.tenant_id != tenant_id:
        raise AppError(
            status_code=status.HTTP_403_FORBIDDEN,
            code="CROSS_TENANT_FORBIDDEN",
            message="Cannot inspect subscription for another tenant.",
        )
    return await get_tenant_subscription(db, tenant_id)


@billing_router.put("/tenants/{tenant_id}/subscription", response_model=TenantSubscriptionResponse)
async def update_tenant_subscription_endpoint(
    tenant_id: UUID,
    payload: TenantSubscriptionUpdateRequest,
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
    caller: AuthenticatedUser = Depends(require_permissions("billing:manage_subscription")),  # noqa: B008
) -> TenantSubscriptionResponse:
    return await update_tenant_subscription(db, caller, tenant_id, payload)


# --- Student credits & payments (ADR-030) ---------------------------------------------------


def _settings(request: Request) -> Settings:
    return getattr(request.app.state, "settings", None) or get_settings()


def _metered_or_403(caller: AuthenticatedUser, settings: Settings) -> None:
    if not credit_service.is_metered(caller, settings):
        raise AppError(
            status_code=status.HTTP_403_FORBIDDEN,
            code="CREDITS_NOT_APPLICABLE",
            message="Credits and purchases apply to individual student accounts only.",
        )


@billing_router.get("/credits/me", response_model=CreditSummaryResponse)
async def my_credits_endpoint(
    request: Request,
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
    caller: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
) -> CreditSummaryResponse:
    settings = _settings(request)
    summary = await credit_service.credit_summary(db, caller, settings)
    return CreditSummaryResponse(**summary, payments_enabled=razorpay.payments_configured(settings))


@billing_router.get("/credits/history", response_model=list[CreditTransactionOut])
async def my_credit_history_endpoint(
    limit: int = Query(default=50, ge=1, le=200),
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
    caller: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
) -> list[CreditTransactionOut]:
    rows = await credit_service.credit_history(db, caller, limit=limit)
    return [
        CreditTransactionOut(
            id=r.id,
            kind=r.kind,
            action=r.action,
            credits=r.credits,
            shortfall=r.shortfall,
            uses=r.uses,
            created_at=r.created_at,
        )
        for r in rows
    ]


@billing_router.post("/credits/check", response_model=CreditCheckResponse)
async def check_credits_endpoint(
    request: Request,
    payload: CreditCheckRequest,
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
    caller: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
) -> CreditCheckResponse:
    check = await credit_service.check_credits(
        db, caller, _settings(request), action=payload.action, ref=payload.ref
    )
    return CreditCheckResponse(
        metered=check.metered,
        allowed=check.allowed,
        cost=check.cost,
        balance=check.balance,
        reason=check.reason,
    )


@billing_router.post("/credits/charge", response_model=CreditChargeResponse)
async def charge_credits_endpoint(
    request: Request,
    payload: CreditChargeRequest,
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
    caller: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
) -> CreditChargeResponse:
    """Charge the caller's own credits. Used by the web app's server routes after AI work.

    It can only ever spend the caller's own credits, so it needs no extra trust.
    """
    result = await credit_service.charge_credits(
        db, caller, _settings(request), action=payload.action, ref=payload.ref
    )
    return CreditChargeResponse(
        metered=result.metered,
        charged=result.charged,
        shortfall=result.shortfall,
        balance=result.balance,
        repeat=result.repeat,
    )


@billing_router.post(
    "/checkout/orders",
    response_model=CheckoutOrderResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_checkout_order_endpoint(
    request: Request,
    payload: CheckoutOrderRequest,
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
    caller: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
) -> CheckoutOrderResponse:
    settings = _settings(request)
    _metered_or_403(caller, settings)
    razorpay.require_payments_configured(settings)
    rupees, cycle = credit_service.price_for(payload.product_code, payload.billing_cycle)
    amount_paise = rupees * 100
    provider = await razorpay.create_order(
        settings,
        amount_paise=amount_paise,
        receipt=f"g4g-{caller.id.hex[:12]}-{payload.product_code}",
        notes={"product_code": payload.product_code, "billing_cycle": cycle or ""},
    )
    order = PaymentOrder(
        user_id=caller.id,
        product_code=payload.product_code,
        billing_cycle=cycle,
        amount_paise=amount_paise,
        currency="INR",
        provider_order_id=str(provider["id"]),
    )
    db.add(order)
    await db.commit()
    label = payload.product_code.replace("student_", "").replace("_", " ").title()
    description = (
        f"{label} plan ({cycle})" if cycle else f"{label.replace('Topup ', '')} credit top-up"
    )
    return CheckoutOrderResponse(
        order_id=order.provider_order_id,
        key_id=settings.razorpay_key_id,
        amount_paise=amount_paise,
        currency="INR",
        product_code=payload.product_code,
        billing_cycle=cycle,
        description=description,
    )


@billing_router.post("/checkout/verify", response_model=CreditSummaryResponse)
async def verify_checkout_endpoint(
    request: Request,
    payload: CheckoutVerifyRequest,
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
    caller: AuthenticatedUser = Depends(get_current_user),  # noqa: B008
) -> CreditSummaryResponse:
    """Confirm a Checkout payment by its signature and grant what was bought (idempotent)."""
    settings = _settings(request)
    razorpay.require_payments_configured(settings)
    valid = razorpay.verify_checkout_signature(
        order_id=payload.razorpay_order_id,
        payment_id=payload.razorpay_payment_id,
        signature=payload.razorpay_signature,
        key_secret=settings.razorpay_key_secret.get_secret_value(),
    )
    if not valid:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="PAYMENT_SIGNATURE_INVALID",
            message="The payment could not be verified.",
        )
    owner = await db.scalar(
        select(PaymentOrder.user_id).where(
            PaymentOrder.provider_order_id == payload.razorpay_order_id
        )
    )
    if owner is None or owner != caller.id:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="PAYMENT_ORDER_NOT_FOUND",
            message="This order was not found.",
        )
    await credit_service.fulfil_order(
        db,
        provider_order_id=payload.razorpay_order_id,
        provider_payment_id=payload.razorpay_payment_id,
    )
    summary = await credit_service.credit_summary(db, caller, settings)
    return CreditSummaryResponse(**summary, payments_enabled=True)


@billing_router.post("/webhooks/razorpay")
async def razorpay_webhook_endpoint(
    request: Request,
    db: AsyncSession = Depends(get_db_session),  # noqa: B008
) -> dict[str, str]:
    """Razorpay webhook (no session; authenticated by the HMAC signature of the raw body)."""
    settings = _settings(request)
    body = await request.body()
    secret = settings.razorpay_webhook_secret.get_secret_value()
    if not razorpay.verify_webhook_signature(
        body=body,
        signature=request.headers.get("X-Razorpay-Signature", ""),
        webhook_secret=secret,
    ):
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="WEBHOOK_SIGNATURE_INVALID",
            message="Invalid webhook signature.",
        )
    try:
        event = json.loads(body)
    except ValueError as exc:
        raise AppError(
            status_code=status.HTTP_400_BAD_REQUEST,
            code="WEBHOOK_BODY_INVALID",
            message="Invalid webhook body.",
        ) from exc
    if event.get("event") not in {"payment.captured", "order.paid"}:
        return {"status": "ignored"}
    payment = (((event.get("payload") or {}).get("payment") or {}).get("entity")) or {}
    order_id = payment.get("order_id")
    payment_id = payment.get("id")
    if not order_id or not payment_id:
        return {"status": "ignored"}
    order = await credit_service.fulfil_order(
        db,
        provider_order_id=str(order_id),
        provider_payment_id=str(payment_id),
        amount_paise=int(payment["amount"]) if payment.get("amount") is not None else None,
    )
    return {"status": "ok" if order is not None else "unknown_order"}
