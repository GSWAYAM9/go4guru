"""Minimal Razorpay client: create orders and verify signatures (ADR-030).

Keys come only from the environment (``RAZORPAY_KEY_ID``, ``RAZORPAY_KEY_SECRET``,
``RAZORPAY_WEBHOOK_SECRET``). The key secret never leaves the server; the browser only
receives the public key id and the order id.
"""

from __future__ import annotations

import hashlib
import hmac
from typing import Any

import httpx
from fastapi import status

from src.core.config import Settings
from src.core.errors import AppError


def payments_configured(settings: Settings) -> bool:
    return bool(
        settings.razorpay_key_id.strip() and settings.razorpay_key_secret.get_secret_value().strip()
    )


def require_payments_configured(settings: Settings) -> None:
    if not payments_configured(settings):
        raise AppError(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            code="PAYMENTS_NOT_CONFIGURED",
            message="Online payment is not available yet. Please try again later.",
        )


def _hmac_hex(secret: str, message: bytes) -> str:
    return hmac.new(secret.encode("utf-8"), message, hashlib.sha256).hexdigest()


def verify_checkout_signature(
    *, order_id: str, payment_id: str, signature: str, key_secret: str
) -> bool:
    """Razorpay Checkout signs ``order_id|payment_id`` with the key secret."""
    if not (order_id and payment_id and signature and key_secret):
        return False
    expected = _hmac_hex(key_secret, f"{order_id}|{payment_id}".encode())
    return hmac.compare_digest(expected, signature)


def verify_webhook_signature(*, body: bytes, signature: str, webhook_secret: str) -> bool:
    """Webhooks sign the raw request body with the webhook secret."""
    if not (signature and webhook_secret):
        return False
    return hmac.compare_digest(_hmac_hex(webhook_secret, body), signature)


async def create_order(
    settings: Settings,
    *,
    amount_paise: int,
    receipt: str,
    notes: dict[str, str],
    transport: httpx.AsyncBaseTransport | None = None,
) -> dict[str, Any]:
    require_payments_configured(settings)
    try:
        async with httpx.AsyncClient(timeout=15.0, transport=transport) as client:
            response = await client.post(
                f"{settings.razorpay_api_base.rstrip('/')}/orders",
                auth=(settings.razorpay_key_id, settings.razorpay_key_secret.get_secret_value()),
                json={
                    "amount": amount_paise,
                    "currency": "INR",
                    "receipt": receipt[:40],
                    "notes": notes,
                },
            )
    except httpx.HTTPError as exc:
        raise AppError(
            status_code=status.HTTP_502_BAD_GATEWAY,
            code="PAYMENT_PROVIDER_UNAVAILABLE",
            message="Could not reach the payment provider. Please try again.",
        ) from exc
    if response.status_code >= 400:
        raise AppError(
            status_code=status.HTTP_502_BAD_GATEWAY,
            code="PAYMENT_ORDER_FAILED",
            message="The payment provider refused to create the order.",
        )
    data = response.json()
    if not isinstance(data, dict) or not data.get("id"):
        raise AppError(
            status_code=status.HTTP_502_BAD_GATEWAY,
            code="PAYMENT_ORDER_FAILED",
            message="The payment provider returned an unexpected reply.",
        )
    return data
