"""Better Auth (web Google / email sign-in) session tokens are accepted by the API (ADR-013)."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Any

from httpx import AsyncClient
from sqlalchemy import text
from src.core.better_auth_bridge import clear_cache

BA_TABLES = """
CREATE TABLE IF NOT EXISTS "user" (
  id text PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE,
  "emailVerified" boolean NOT NULL DEFAULT false, role text,
  "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS "session" (
  id text PRIMARY KEY, "expiresAt" timestamptz NOT NULL, token text NOT NULL UNIQUE,
  "userId" text NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
  "createdAt" timestamptz NOT NULL DEFAULT now(), "updatedAt" timestamptz NOT NULL DEFAULT now()
);
"""


async def _ba_session(
    client: AsyncClient, *, uid: str, email: str, role: str | None, expires: datetime
) -> str:
    token = f"ba{uid}tokenvalue0123456789"
    async with client.app_state.db.session_factory() as db:  # type: ignore[attr-defined]
        for stmt in BA_TABLES.strip().split(";\n"):
            await db.execute(text(stmt))
        await db.execute(
            text('INSERT INTO "user" (id, name, email, role) VALUES (:id, :n, :e, :r)'),
            {"id": uid, "n": "Swayam Test", "e": email, "r": role},
        )
        await db.execute(
            text(
                'INSERT INTO "session" (id, "expiresAt", token, "userId") VALUES (:s, :x, :t, :u)'
            ),
            {"s": f"s-{uid}", "x": expires, "t": token, "u": uid},
        )
        await db.commit()
    return token


async def test_better_auth_session_bridge(client: AsyncClient, db_session: Any) -> None:
    clear_cache()
    future = datetime.now(UTC) + timedelta(days=1)

    # 1. Valid Google/Better Auth session -> API account provisioned on first use as student.
    token = await _ba_session(
        client, uid="u1", email="Google.User@Example.com", role="student", expires=future
    )
    me = await client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200, me.text
    body = me.json()
    assert body["email"] == "google.user@example.com"
    assert body["display_name"] == "Swayam Test"
    assert "student" in body["roles"]

    # Same token again (cached) and a fresh lookup both resolve to the same single account.
    clear_cache()
    me2 = await client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert me2.status_code == 200 and me2.json()["id"] == body["id"]
    count = (
        await db_session.execute(
            text("SELECT count(*) FROM users WHERE email = 'google.user@example.com'")
        )
    ).scalar()
    assert count == 1

    # Student permissions work on a protected student endpoint.
    notes = await client.get("/api/v1/notes", headers={"Authorization": f"Bearer {token}"})
    assert notes.status_code == 200, notes.text

    # 2. Expired session -> 401.
    expired = await _ba_session(
        client,
        uid="u2",
        email="old@example.com",
        role="student",
        expires=datetime.now(UTC) - timedelta(minutes=1),
    )
    r = await client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {expired}"})
    assert r.status_code == 401

    # 3. Unknown token -> 401.
    r = await client.get(
        "/api/v1/users/me", headers={"Authorization": "Bearer notarealsessiontoken12345"}
    )
    assert r.status_code == 401

    # 4. A privileged Better Auth role is NOT carried over (API MFA login still required).
    admin = await _ba_session(
        client, uid="u3", email="boss@example.com", role="platform_admin", expires=future
    )
    r = await client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {admin}"})
    assert r.status_code == 200
    assert r.json()["roles"] == ["student"]

    # 5. A role chosen later in the web app (bridgeable) is granted on the next lookup.
    async with client.app_state.db.session_factory() as db:  # type: ignore[attr-defined]
        await db.execute(text("UPDATE \"user\" SET role = 'teacher' WHERE id = 'u1'"))
        await db.commit()
    clear_cache()
    r = await client.get("/api/v1/users/me", headers={"Authorization": f"Bearer {token}"})
    assert r.status_code == 200
    assert set(r.json()["roles"]) == {"student", "teacher"}
