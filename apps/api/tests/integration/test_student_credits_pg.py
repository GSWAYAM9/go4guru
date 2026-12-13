"""Student credit ledger and Razorpay payments against real PostgreSQL (ADR-030).

The Razorpay values below are test fixtures, not real keys; no network call is made.
"""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID, uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from src.core.auth_context import AuthenticatedUser
from src.core.config import Settings
from src.core.database import DatabaseManager
from src.core.errors import AppError
from src.main import create_app
from src.modules.billing import credits as credit_service
from src.modules.billing import router as billing_router_module
from src.modules.billing.models import CreditLot, CreditTransaction, PaymentOrder

from tests.conftest import StubCheck
from tests.integration.conftest import register_and_login
from tests.integration.test_phase1_e2e_pg import pg18_database_url  # noqa: F401

KEY_SECRET = "test-key-secret-not-real"
WEBHOOK_SECRET = "test-webhook-secret-not-real"
RUN = uuid4().hex[:8]  # order/payment ids are unique across runs on a shared database


def _settings(url: str, tmp_path: Any) -> Settings:
    return Settings(
        app_env="test",
        database_url=url,
        jwt_secret_key="integration-fixture-jwt-secret-key-0123456789",
        storage_local_dir=str(tmp_path / "private_storage"),
        razorpay_key_id="rzp_test_fixture",
        razorpay_key_secret=KEY_SECRET,
        razorpay_webhook_secret=WEBHOOK_SECRET,
    )


@pytest.fixture
async def pay_app(pg18_database_url: str, tmp_path: Any) -> AsyncIterator[Any]:  # noqa: F811
    settings = _settings(pg18_database_url, tmp_path)
    app = create_app(settings_override=settings)
    app.state.db = DatabaseManager(settings=settings)
    app.state.redis = StubCheck(healthy=True)
    try:
        yield app
    finally:
        await app.state.db.dispose()


@pytest.fixture
async def pay_client(pay_app: Any) -> AsyncIterator[AsyncClient]:
    async with AsyncClient(transport=ASGITransport(app=pay_app), base_url="http://testserver") as c:
        c.app_state = pay_app.state  # type: ignore[attr-defined]
        yield c


def _caller(user: dict[str, Any], roles: tuple[str, ...] = ("student",)) -> AuthenticatedUser:
    return AuthenticatedUser(
        id=UUID(user["id"]),
        email=user["email"],
        roles=roles,
        permissions=frozenset(),
        tenant_id=None,
        session_id=UUID(int=0),
        mfa_verified=False,
        is_minor=False,
    )


async def _new_student(client: AsyncClient) -> tuple[dict[str, str], dict[str, Any]]:
    return await register_and_login(client, "student")


def _sign(message: bytes, secret: str) -> str:
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


async def _add_order(
    app: Any, user_id: str, product: str, cycle: str | None, rupees: int, order_id: str
) -> None:
    async with app.state.db.session_factory() as db:
        db.add(
            PaymentOrder(
                user_id=UUID(user_id),
                product_code=product,
                billing_cycle=cycle,
                amount_paise=rupees * 100,
                currency="INR",
                provider_order_id=order_id,
            )
        )
        await db.commit()


async def test_new_student_gets_signup_credits_and_lesson_steps_are_charged_once(
    pay_client: AsyncClient,
) -> None:
    headers, _ = await _new_student(pay_client)
    me = await pay_client.get("/api/v1/billing/credits/me", headers=headers)
    assert me.status_code == 200, me.text
    body = me.json()
    assert body["metered"] is True
    assert body["balance"] == 200
    assert body["plan_name"] == "Free"
    assert body["next_refill_credits"] == 50
    assert body["payments_enabled"] is True

    check = await pay_client.post(
        "/api/v1/billing/credits/check",
        headers=headers,
        json={"action": "whiteboard_lesson_step", "ref": "lesson:wb-1:0"},
    )
    assert check.json() == {
        "metered": True,
        "allowed": True,
        "cost": 30,
        "balance": 200,
        "reason": None,
    }

    first = await pay_client.post(
        "/api/v1/billing/credits/charge",
        headers=headers,
        json={"action": "whiteboard_lesson_step", "ref": "lesson:wb-1:0"},
    )
    assert first.json()["charged"] == 30
    assert first.json()["balance"] == 170

    # Replaying the same step is free, up to the repeat limit.
    for _ in range(credit_service.MAX_USES_PER_REF - 1):
        again = await pay_client.post(
            "/api/v1/billing/credits/charge",
            headers=headers,
            json={"action": "whiteboard_lesson_step", "ref": "lesson:wb-1:0"},
        )
        assert again.status_code == 200
        assert again.json()["repeat"] is True
        assert again.json()["balance"] == 170
    blocked = await pay_client.post(
        "/api/v1/billing/credits/charge",
        headers=headers,
        json={"action": "whiteboard_lesson_step", "ref": "lesson:wb-1:0"},
    )
    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "REPEAT_LIMIT"

    history = await pay_client.get("/api/v1/billing/credits/history", headers=headers)
    kinds = [(r["kind"], r["action"], r["credits"]) for r in history.json()]
    assert ("charge", "whiteboard_lesson_step", -30) in kinds
    assert ("grant", "free_signup", 200) in kinds


async def test_unaffordable_action_is_refused_and_late_charge_stops_at_zero(
    pay_client: AsyncClient,
) -> None:
    headers, _ = await _new_student(pay_client)
    for step in range(6):  # 6 x 30 = 180 of 200
        r = await pay_client.post(
            "/api/v1/billing/credits/charge",
            headers=headers,
            json={"action": "whiteboard_lesson_step", "ref": f"lesson:wb-2:{step}"},
        )
        assert r.json()["charged"] == 30
    check = await pay_client.post(
        "/api/v1/billing/credits/check",
        headers=headers,
        json={"action": "whiteboard_lesson_step", "ref": "lesson:wb-2:6"},
    )
    assert check.json()["allowed"] is False
    assert check.json()["reason"] == "INSUFFICIENT_CREDITS"

    # Work already done is charged down to zero; the missing part is recorded.
    late = await pay_client.post(
        "/api/v1/billing/credits/charge",
        headers=headers,
        json={"action": "whiteboard_lesson_step", "ref": "lesson:wb-2:6"},
    )
    assert late.json() == {
        "metered": True,
        "charged": 20,
        "shortfall": 10,
        "balance": 0,
        "repeat": False,
    }


async def test_unknown_action_and_bad_ref_are_rejected(pay_client: AsyncClient) -> None:
    headers, _ = await _new_student(pay_client)
    bad_action = await pay_client.post(
        "/api/v1/billing/credits/charge",
        headers=headers,
        json={"action": "free_money", "ref": "x"},
    )
    assert bad_action.status_code == 422
    bad_ref = await pay_client.post(
        "/api/v1/billing/credits/charge",
        headers=headers,
        json={"action": "chat_message", "ref": "has spaces;drop"},
    )
    assert bad_ref.status_code == 422
    anon = await pay_client.get("/api/v1/billing/credits/me")
    assert anon.status_code == 401


async def test_daily_cap_blocks_new_spending(pay_app: Any, pay_client: AsyncClient) -> None:
    _, user = await _new_student(pay_client)
    caller = _caller(user)
    settings = pay_app.state.settings
    async with pay_app.state.db.session_factory() as db:
        await _add_order(pay_app, user["id"], "topup_1500", None, 799, f"order_cap_1_{RUN}")
        await credit_service.fulfil_order(
            db, provider_order_id=f"order_cap_1_{RUN}", provider_payment_id=f"pay_cap_1_{RUN}"
        )
    async with pay_app.state.db.session_factory() as db:
        for step in range(20):  # 600 credits = the daily cap
            await credit_service.charge_credits(
                db, caller, settings, action="whiteboard_lesson_step", ref=f"cap:{step}"
            )
        check = await credit_service.check_credits(db, caller, settings, action="chat_message")
    assert check.allowed is False
    assert check.reason == "DAILY_CAP_REACHED"
    assert check.balance == 1700 - 600


async def test_concurrent_charges_cannot_double_spend(
    pay_app: Any, pay_client: AsyncClient
) -> None:
    _, user = await _new_student(pay_client)
    caller = _caller(user)
    settings = pay_app.state.settings
    async with pay_app.state.db.session_factory() as db:
        for step in range(5):  # leave 50
            await credit_service.charge_credits(
                db, caller, settings, action="whiteboard_lesson_step", ref=f"race-pre:{step}"
            )

    async def attempt(ref: str) -> str:
        async with pay_app.state.db.session_factory() as db:
            try:
                await credit_service.charge_credits(
                    db,
                    caller,
                    settings,
                    action="whiteboard_lesson_step",
                    ref=ref,
                    allow_shortfall=False,
                )
            except AppError as exc:
                return exc.code
            return "ok"

    results = await asyncio.gather(attempt("race:a"), attempt("race:b"))
    assert sorted(results) == ["INSUFFICIENT_CREDITS", "ok"]
    async with pay_app.state.db.session_factory() as db:
        lots = (await db.scalars(select(CreditLot).where(CreditLot.user_id == caller.id))).all()
        assert sum(lot.credits_remaining for lot in lots) == 20


async def test_new_period_grants_free_monthly_credits_and_expires_old_ones(
    pay_app: Any, pay_client: AsyncClient
) -> None:
    _, user = await _new_student(pay_client)
    caller = _caller(user)
    settings = pay_app.state.settings
    now = datetime.now(UTC)
    async with pay_app.state.db.session_factory() as db:
        first = await credit_service.credit_summary(db, caller, settings, now=now)
    assert first["balance"] == 200
    later = now + timedelta(days=31)
    async with pay_app.state.db.session_factory() as db:
        second = await credit_service.credit_summary(db, caller, settings, now=later)
    assert second["balance"] == 250  # sign-up credits never expire; +50 for the new period
    after_two = later + timedelta(days=30)
    async with pay_app.state.db.session_factory() as db:
        third = await credit_service.credit_summary(db, caller, settings, now=after_two)
    assert third["balance"] == 250  # last period's 50 expired, this period's 50 granted


async def test_plan_purchase_grants_credits_and_top_ups_are_spent_last(
    pay_app: Any, pay_client: AsyncClient
) -> None:
    headers, user = await _new_student(pay_client)
    caller = _caller(user)
    settings = pay_app.state.settings
    await _add_order(pay_app, user["id"], "student_scholar", "monthly", 1599, f"order_plan_1_{RUN}")
    signature = _sign(f"order_plan_1_{RUN}|pay_plan_1_{RUN}".encode(), KEY_SECRET)
    verified = await pay_client.post(
        "/api/v1/billing/checkout/verify",
        headers=headers,
        json={
            "razorpay_order_id": f"order_plan_1_{RUN}",
            "razorpay_payment_id": f"pay_plan_1_{RUN}",
            "razorpay_signature": signature,
        },
    )
    assert verified.status_code == 200, verified.text
    body = verified.json()
    assert body["plan_name"] == "Scholar"
    assert body["balance"] == 200 + 2400
    # Verifying again grants nothing more.
    again = await pay_client.post(
        "/api/v1/billing/checkout/verify",
        headers=headers,
        json={
            "razorpay_order_id": f"order_plan_1_{RUN}",
            "razorpay_payment_id": f"pay_plan_1_{RUN}",
            "razorpay_signature": signature,
        },
    )
    assert again.json()["balance"] == 2600

    await _add_order(pay_app, user["id"], "topup_500", None, 299, f"order_top_1_{RUN}")
    async with pay_app.state.db.session_factory() as db:
        await credit_service.fulfil_order(
            db, provider_order_id=f"order_top_1_{RUN}", provider_payment_id=f"pay_top_1_{RUN}"
        )
        await credit_service.charge_credits(db, caller, settings, action="mock_test", ref="mock:1")
        lots = (await db.scalars(select(CreditLot).where(CreditLot.user_id == caller.id))).all()
    by_source = {lot.source: lot.credits_remaining for lot in lots}
    assert by_source["plan"] == 2400 - 12
    assert by_source["topup"] == 500

    # A monthly plan that is not renewed falls back to Free at the next period.
    async with pay_app.state.db.session_factory() as db:
        later = await credit_service.credit_summary(
            db, caller, settings, now=datetime.now(UTC) + timedelta(days=31)
        )
    assert later["plan_code"] == "student_free"
    assert later["top_up_credits"] == 500


async def test_yearly_plan_refills_every_period(pay_app: Any, pay_client: AsyncClient) -> None:
    _, user = await _new_student(pay_client)
    caller = _caller(user)
    settings = pay_app.state.settings
    await _add_order(
        pay_app, user["id"], "student_exam_pro", "yearly", 2099 * 12, f"order_year_1_{RUN}"
    )
    async with pay_app.state.db.session_factory() as db:
        await credit_service.fulfil_order(
            db, provider_order_id=f"order_year_1_{RUN}", provider_payment_id=f"pay_year_1_{RUN}"
        )
    async with pay_app.state.db.session_factory() as db:
        later = await credit_service.credit_summary(
            db, caller, settings, now=datetime.now(UTC) + timedelta(days=95)
        )
    assert later["plan_code"] == "student_exam_pro"
    assert later["plan_credits"] == 200 + 3600  # sign-up credits + this period's plan credits


async def test_checkout_rejects_bad_signature_and_other_users_orders(
    pay_app: Any, pay_client: AsyncClient
) -> None:
    owner_headers, owner = await _new_student(pay_client)
    other_headers, _ = await _new_student(pay_client)
    await _add_order(pay_app, owner["id"], "topup_500", None, 299, f"order_own_1_{RUN}")
    bad = await pay_client.post(
        "/api/v1/billing/checkout/verify",
        headers=owner_headers,
        json={
            "razorpay_order_id": f"order_own_1_{RUN}",
            "razorpay_payment_id": f"pay_own_1_{RUN}",
            "razorpay_signature": "0" * 64,
        },
    )
    assert bad.status_code == 400
    assert bad.json()["error"]["code"] == "PAYMENT_SIGNATURE_INVALID"
    stolen = await pay_client.post(
        "/api/v1/billing/checkout/verify",
        headers=other_headers,
        json={
            "razorpay_order_id": f"order_own_1_{RUN}",
            "razorpay_payment_id": f"pay_own_1_{RUN}",
            "razorpay_signature": _sign(f"order_own_1_{RUN}|pay_own_1_{RUN}".encode(), KEY_SECRET),
        },
    )
    assert stolen.status_code == 404


async def test_webhook_fulfils_once_and_checks_signature_and_amount(
    pay_app: Any, pay_client: AsyncClient
) -> None:
    headers, user = await _new_student(pay_client)
    await _add_order(pay_app, user["id"], "topup_500", None, 299, f"order_hook_1_{RUN}")

    def event(amount: int) -> bytes:
        return json.dumps(
            {
                "event": "payment.captured",
                "payload": {
                    "payment": {
                        "entity": {
                            "id": f"pay_hook_1_{RUN}",
                            "order_id": f"order_hook_1_{RUN}",
                            "amount": amount,
                        }
                    }
                },
            }
        ).encode()

    unsigned = await pay_client.post(
        "/api/v1/billing/webhooks/razorpay",
        content=event(29900),
        headers={"X-Razorpay-Signature": "bad"},
    )
    assert unsigned.status_code == 400

    wrong_amount = event(100)
    mismatch = await pay_client.post(
        "/api/v1/billing/webhooks/razorpay",
        content=wrong_amount,
        headers={"X-Razorpay-Signature": _sign(wrong_amount, WEBHOOK_SECRET)},
    )
    assert mismatch.status_code == 400

    body = event(29900)
    for _ in range(2):
        ok = await pay_client.post(
            "/api/v1/billing/webhooks/razorpay",
            content=body,
            headers={"X-Razorpay-Signature": _sign(body, WEBHOOK_SECRET)},
        )
        assert ok.status_code == 200
        assert ok.json() == {"status": "ok"}
    me = await pay_client.get("/api/v1/billing/credits/me", headers=headers)
    assert me.json()["top_up_credits"] == 500
    assert me.json()["balance"] == 700
    async with pay_app.state.db.session_factory() as db:
        grants = (
            await db.scalars(
                select(CreditTransaction).where(
                    CreditTransaction.user_id == UUID(user["id"]),
                    CreditTransaction.action == "topup",
                )
            )
        ).all()
    assert len(grants) == 1


async def test_checkout_order_uses_catalogue_price(
    pay_client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    headers, _ = await _new_student(pay_client)
    seen: dict[str, Any] = {}

    async def fake_create_order(settings: Settings, **kwargs: Any) -> dict[str, Any]:
        seen.update(kwargs)
        return {"id": f"order_created_1_{RUN}"}

    monkeypatch.setattr(billing_router_module.razorpay, "create_order", fake_create_order)
    created = await pay_client.post(
        "/api/v1/billing/checkout/orders",
        headers=headers,
        json={"product_code": "student_scholar", "billing_cycle": "yearly"},
    )
    assert created.status_code == 201, created.text
    assert created.json()["amount_paise"] == 1349 * 12 * 100
    assert created.json()["key_id"] == "rzp_test_fixture"
    assert seen["amount_paise"] == 1349 * 12 * 100
    unknown = await pay_client.post(
        "/api/v1/billing/checkout/orders",
        headers=headers,
        json={"product_code": "student_platinum"},
    )
    assert unknown.status_code == 400


async def test_parents_are_not_metered_and_cannot_buy(pay_client: AsyncClient) -> None:
    headers, _ = await register_and_login(pay_client, "parent")
    me = await pay_client.get("/api/v1/billing/credits/me", headers=headers)
    assert me.json()["metered"] is False
    buy = await pay_client.post(
        "/api/v1/billing/checkout/orders",
        headers=headers,
        json={"product_code": "topup_500"},
    )
    assert buy.status_code == 403


async def test_checkout_unavailable_without_keys(
    pg18_database_url: str,  # noqa: F811
    tmp_path: Any,
) -> None:
    settings = Settings(
        app_env="test",
        database_url=pg18_database_url,
        jwt_secret_key="integration-fixture-jwt-secret-key-0123456789",
        storage_local_dir=str(tmp_path / "private_storage"),
    )
    app = create_app(settings_override=settings)
    app.state.db = DatabaseManager(settings=settings)
    app.state.redis = StubCheck(healthy=True)
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://t") as client:
            client.app_state = app.state  # type: ignore[attr-defined]
            headers, _ = await register_and_login(client, "student")
            me = await client.get("/api/v1/billing/credits/me", headers=headers)
            assert me.json()["payments_enabled"] is False
            buy = await client.post(
                "/api/v1/billing/checkout/orders",
                headers=headers,
                json={"product_code": "topup_500"},
            )
            assert buy.status_code == 503
            assert buy.json()["error"]["code"] == "PAYMENTS_NOT_CONFIGURED"
    finally:
        await app.state.db.dispose()


async def test_api_features_refuse_when_out_of_credits_and_do_not_charge_failures(
    pay_app: Any, pay_client: AsyncClient
) -> None:
    headers, user = await _new_student(pay_client)
    # A request that fails inside the feature (unknown exam) is not charged.
    failed = await pay_client.post(
        "/api/v1/exam-prep/NOT_AN_EXAM/mocks/generate", headers=headers, json={}
    )
    assert 400 <= failed.status_code < 500
    me = await pay_client.get("/api/v1/billing/credits/me", headers=headers)
    assert me.json()["balance"] == 200

    caller = _caller(user)
    async with pay_app.state.db.session_factory() as db:
        for step in range(7):  # 210 > 200: balance reaches zero
            await credit_service.charge_credits(
                db,
                caller,
                pay_app.state.settings,
                action="whiteboard_lesson_step",
                ref=f"drain:{step}",
            )
    for path, body in (
        ("/api/v1/practice/sessions", {"limit": 5}),
        ("/api/v1/exam-prep/JEE_MAIN/mocks/generate", {}),
    ):
        refused = await pay_client.post(path, headers=headers, json=body)
        assert refused.status_code == 402, (path, refused.text)
        assert refused.json()["error"]["code"] == "INSUFFICIENT_CREDITS"


async def test_free_repeats_never_hit_the_repeat_limit(
    pay_app: Any, pay_client: AsyncClient
) -> None:
    _, user = await _new_student(pay_client)
    caller = _caller(user)
    settings = pay_app.state.settings
    async with pay_app.state.db.session_factory() as db:
        for _ in range(credit_service.MAX_USES_PER_REF + 5):
            check = await credit_service.check_credits(
                db, caller, settings, action="photo_doubt", ref="homework:x", count_repeat=False
            )
            assert check.allowed
            await credit_service.charge_credits(
                db, caller, settings, action="photo_doubt", ref="homework:x", count_repeat=False
            )
        summary = await credit_service.credit_summary(db, caller, settings)
    assert summary["balance"] == 200 - 4


async def _drain(pay_app: Any, user: dict[str, Any]) -> None:
    caller = _caller(user)
    async with pay_app.state.db.session_factory() as db:
        for step in range(7):  # 210 > 200
            await credit_service.charge_credits(
                db,
                caller,
                pay_app.state.settings,
                action="whiteboard_lesson_step",
                ref=f"drain:{step}",
            )


async def test_every_ai_endpoint_refuses_a_student_without_credits(
    pay_app: Any, pay_client: AsyncClient
) -> None:
    """Each endpoint that calls an AI, OCR or voice provider checks credits first (ADR-030)."""
    headers, user = await _new_student(pay_client)
    await _drain(pay_app, user)
    some_id = str(uuid4())
    ai_session = await pay_client.post(
        "/api/v1/ai/sessions", headers=headers, json={"title": "Credits check"}
    )
    assert ai_session.status_code == 201, ai_session.text
    calls: list[tuple[str, str, dict[str, Any]]] = [
        ("POST", f"/api/v1/ai/sessions/{ai_session.json()['id']}/turns", {"message": "Why?"}),
        ("POST", "/api/v1/practice/sessions", {"limit": 5}),
        ("POST", "/api/v1/exam-prep/JEE_MAIN/mocks/generate", {}),
        ("POST", "/api/v1/exam-prep/JEE_MAIN/practice", {}),
        ("POST", f"/api/v1/homework/submissions/{some_id}/pages/1/read", {}),
        ("POST", f"/api/v1/homework/submissions/{some_id}/evaluate", {}),
        ("POST", f"/api/v1/homework/submissions/{some_id}/retry", {"revised_work_text": "x = 2"}),
        (
            "PATCH",
            f"/api/v1/homework/submissions/{some_id}/ocr",
            {"pages": [{"page_no": 1, "corrected_text": "x + 2 = 4"}]},
        ),
        ("POST", f"/api/v1/classroom/sessions/{some_id}/doubt", {"question": "Why?"}),
        ("POST", "/api/v1/voice/tts", {"text": "Hello class", "language_code": "en"}),
        ("POST", "/api/v1/voice/stt", {"language_code": "en", "audio_base64": "AAAA"}),
    ]
    for method, path, body in calls:
        response = await pay_client.request(method, path, headers=headers, json=body)
        assert response.status_code in (402, 422), (path, response.status_code, response.text)
        if response.status_code == 402:
            assert response.json()["error"]["code"] == "INSUFFICIENT_CREDITS", path
        else:  # body schema differs from this sketch; the credit gate is tested elsewhere
            pytest.fail(f"{path}: request body rejected before the credit check: {response.text}")


async def test_read_aloud_is_capped_for_students(pay_client: AsyncClient) -> None:
    headers, _ = await _new_student(pay_client)
    long = await pay_client.post(
        "/api/v1/voice/tts", headers=headers, json={"text": "a" * 1001, "language_code": "en"}
    )
    assert long.status_code == 413
    assert long.json()["error"]["code"] == "READ_ALOUD_TOO_LONG"
    # The browser-transcript path of speech-to-text calls no provider and needs no credits.
    hint = await pay_client.post(
        "/api/v1/voice/stt",
        headers=headers,
        json={"language_code": "en", "browser_transcript_hint": "hello"},
    )
    assert hint.status_code == 200, hint.text
    # Other languages are refused before any provider or credit check (English only, ADR-038).
    other = await pay_client.post(
        "/api/v1/voice/stt",
        headers=headers,
        json={"language_code": "xx", "browser_transcript_hint": "hello"},
    )
    assert other.status_code == 422
    assert other.json()["error"]["code"] == "LANGUAGE_NOT_SUPPORTED"
