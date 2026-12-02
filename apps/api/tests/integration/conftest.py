"""Shared PostgreSQL integration fixtures (client, db_session, role-authenticated headers).

Requires GO4GURU_TEST_DATABASE_URL (or the local PG18 binaries used by test_phase1_e2e_pg).
"""

from __future__ import annotations

from collections.abc import AsyncIterator
from typing import Any
from uuid import uuid4

import pyotp
import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.config import Settings
from src.core.database import DatabaseManager
from src.main import create_app
from src.modules.identity.models import Role, User, UserRole

from tests.conftest import StubCheck
from tests.integration.test_phase1_e2e_pg import pg18_database_url  # noqa: F401

PRIVILEGED = {"platform_admin", "school_admin", "content_admin", "academic_reviewer"}
PASSWORD = "IntegrationPass!123"


@pytest.fixture
async def pg_app(pg18_database_url: str, tmp_path: Any) -> AsyncIterator[Any]:  # noqa: F811
    settings = Settings(
        app_env="test",
        database_url=pg18_database_url,
        jwt_secret_key="integration-fixture-jwt-secret-key-0123456789",
        storage_local_dir=str(tmp_path / "private_storage"),
    )
    app = create_app(settings_override=settings)
    db_mgr = DatabaseManager(settings=settings)
    app.state.db = db_mgr
    app.state.redis = StubCheck(healthy=True)
    try:
        yield app
    finally:
        await db_mgr.dispose()


@pytest.fixture
async def client(pg_app: Any) -> AsyncIterator[AsyncClient]:
    async with AsyncClient(transport=ASGITransport(app=pg_app), base_url="http://testserver") as c:
        c.app_state = pg_app.state  # type: ignore[attr-defined]
        yield c


@pytest.fixture
async def api_client(client: AsyncClient) -> AsyncClient:
    return client


@pytest.fixture
async def db_session(pg_app: Any) -> AsyncIterator[AsyncSession]:
    async with pg_app.state.db.session_factory() as session:
        yield session


async def register_and_login(
    client: AsyncClient, role: str = "student"
) -> tuple[dict[str, str], dict[str, Any]]:
    """Register a fresh account, grant `role` (with TOTP MFA for privileged roles)."""
    email = f"{role}.{uuid4().hex[:10]}@example.com"
    reg = await client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": PASSWORD,
            "display_name": f"Test {role}",
            "date_of_birth_year": 2000,
            "role": role if role in {"student", "parent", "teacher"} else "student",
        },
    )
    assert reg.status_code == 201, reg.text
    user = reg.json()["user"]
    if role not in {"student", "parent", "teacher"}:
        state = client.app_state  # type: ignore[attr-defined]
        async with state.db.session_factory() as db:
            db_user = await db.scalar(select(User).where(User.email == email))
            role_row = await db.scalar(select(Role).where(Role.code == role))
            assert db_user is not None and role_row is not None
            db.add(UserRole(user_id=db_user.id, role_id=role_row.id))
            await db.commit()
    login = await client.post("/api/v1/auth/login", json={"email": email, "password": PASSWORD})
    assert login.status_code == 200, login.text
    headers = {"Authorization": f"Bearer {login.json()['access_token']}"}
    if role in PRIVILEGED:
        setup = await client.post("/api/v1/auth/mfa/setup", headers=headers)
        assert setup.status_code == 200, setup.text
        verify = await client.post(
            "/api/v1/auth/mfa/verify",
            headers=headers,
            json={"code": pyotp.TOTP(setup.json()["secret"]).now()},
        )
        assert verify.status_code == 200, verify.text
        headers = {"Authorization": f"Bearer {verify.json()['access_token']}"}
    return headers, user


@pytest.fixture
async def student_headers(client: AsyncClient) -> dict[str, str]:
    return (await register_and_login(client, "student"))[0]


@pytest.fixture
async def reviewer_headers(client: AsyncClient) -> dict[str, str]:
    return (await register_and_login(client, "academic_reviewer"))[0]


@pytest.fixture
async def admin_headers(client: AsyncClient) -> dict[str, str]:
    return (await register_and_login(client, "platform_admin"))[0]
