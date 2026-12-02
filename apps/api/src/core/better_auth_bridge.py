"""Accept Better Auth (web app Google / email sign-in) session tokens as API credentials.

The Next.js app signs users in with Better Auth, which stores sessions in the same PostgreSQL
database as this API (tables "session" and "user"). When a Bearer token is not one of this API's
own JWTs, it is looked up there; on first use the person gets an API account (users,
user_profiles, student_profiles, user_roles) keyed by email. See ADR-013 in docs/DECISION_LOG.md.

Privileged roles are never granted through this bridge: they keep requiring the API's own
login with TOTP MFA. Raw SQL is used on purpose so src.core does not import domain modules.
"""

from __future__ import annotations

import hashlib
import logging
import time
import uuid
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

logger = logging.getLogger(__name__)

# Roles a Better Auth account may carry into this API. Anything else maps to "student".
BRIDGEABLE_ROLES: frozenset[str] = frozenset({"student", "parent", "teacher", "mentor"})
_CACHE_TTL_SECONDS = 60.0
_CACHE_MAX = 2048
_SESSION_NAMESPACE = uuid.UUID("6f1d7c1e-2b9a-4f0e-9c3d-5a7b8e1f2a40")

_cache: dict[str, tuple[float, dict[str, Any] | None]] = {}


def _cache_key(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def clear_cache() -> None:
    _cache.clear()


def looks_like_better_auth_token(token: str) -> bool:
    # Our JWTs have exactly three dot-separated parts; Better Auth tokens are opaque strings
    # (optionally "token.signature" when copied from the signed cookie).
    return token.count(".") != 2 and 16 <= len(token) <= 512


async def _lookup(db: Any, token: str) -> dict[str, Any] | None:
    raw = token.split(".", 1)[0]
    row = (
        (
            await db.execute(
                text(
                    'SELECT s.id AS sid, s."expiresAt" AS expires_at, u.email AS email, '
                    "u.name AS name, u.role AS role "
                    'FROM "session" s JOIN "user" u ON u.id = s."userId" '
                    "WHERE s.token = :token LIMIT 1"
                ),
                {"token": raw},
            )
        )
        .mappings()
        .first()
    )
    if row is None:
        return None
    expires_at = row["expires_at"]
    if expires_at is not None:
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=UTC)
        if expires_at <= datetime.now(UTC):
            return None
    email = str(row["email"] or "").lower().strip()
    if not email:
        return None
    role = str(row["role"] or "student").split(",")[0].strip()
    return {
        "ba_session_id": str(row["sid"]),
        "email": email,
        "name": (str(row["name"] or "").strip() or email.split("@")[0])[:120],
        "role": role if role in BRIDGEABLE_ROLES else "student",
    }


async def _provision(db: Any, info: dict[str, Any]) -> dict[str, Any]:
    """Find or create the API user for this email and return its roles/permissions."""
    user_row = (
        (
            await db.execute(
                text("SELECT id, is_minor FROM users WHERE email = :email AND deleted_at IS NULL"),
                {"email": info["email"]},
            )
        )
        .mappings()
        .first()
    )
    if user_row is None:
        user_row = (
            (
                await db.execute(
                    text(
                        "INSERT INTO users (email, password_hash, status, last_login_at) "
                        "VALUES (:email, '!better-auth', 'active', now()) "
                        "ON CONFLICT (email) DO UPDATE SET last_login_at = now() "
                        "RETURNING id, is_minor"
                    ),
                    {"email": info["email"]},
                )
            )
            .mappings()
            .one()
        )
        await db.execute(
            text(
                "INSERT INTO user_profiles (user_id, display_name) VALUES (:uid, :name) "
                "ON CONFLICT (user_id) DO NOTHING"
            ),
            {"uid": user_row["id"], "name": info["name"]},
        )
        if info["role"] == "student":
            await db.execute(
                text(
                    "INSERT INTO student_profiles (user_id) VALUES (:uid) "
                    "ON CONFLICT (user_id) DO NOTHING"
                ),
                {"uid": user_row["id"]},
            )
        await db.execute(
            text(
                "INSERT INTO user_roles (user_id, role_id) "
                "SELECT :uid, r.id FROM roles r WHERE r.code = :role "
                "AND NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = :uid "
                "AND ur.role_id = r.id AND ur.revoked_at IS NULL)"
            ),
            {"uid": user_row["id"], "role": info["role"]},
        )
        await db.commit()
        logger.info("better_auth_user_provisioned", extra={"role": info["role"]})
    else:
        # Role chosen later in the web app (e.g. onboarding as teacher/parent): grant it too.
        # Only BRIDGEABLE_ROLES can reach here; existing grants are never revoked by the bridge.
        added = await db.execute(
            text(
                "INSERT INTO user_roles (user_id, role_id) "
                "SELECT :uid, r.id FROM roles r WHERE r.code = :role "
                "AND NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = :uid "
                "AND ur.role_id = r.id AND ur.revoked_at IS NULL)"
            ),
            {"uid": user_row["id"], "role": info["role"]},
        )
        if getattr(added, "rowcount", 0):
            await db.commit()

    roles_rows = (
        (
            await db.execute(
                text(
                    "SELECT r.id, r.code, ur.tenant_id FROM user_roles ur JOIN roles r "
                    "ON r.id = ur.role_id WHERE ur.user_id = :uid AND ur.revoked_at IS NULL"
                ),
                {"uid": user_row["id"]},
            )
        )
        .mappings()
        .all()
    )
    # Privileged roles granted inside the API still need the API's own MFA login.
    usable = [r for r in roles_rows if r["code"] in BRIDGEABLE_ROLES]
    role_ids = [r["id"] for r in usable]
    perms: list[str] = []
    if role_ids:
        perms = sorted(
            {
                str(p)
                for p in (
                    await db.execute(
                        text(
                            "SELECT p.code FROM role_permissions rp JOIN permissions p "
                            "ON p.id = rp.permission_id WHERE rp.role_id = ANY(:ids)"
                        ),
                        {"ids": role_ids},
                    )
                ).scalars()
            }
        )
    tenant_id = next((r["tenant_id"] for r in usable if r["tenant_id"] is not None), None)
    return {
        "user_id": user_row["id"],
        "is_minor": bool(user_row["is_minor"]),
        "roles": sorted({str(r["code"]) for r in usable}) or ["student"],
        "perms": perms,
        "tenant_id": tenant_id,
    }


async def resolve_better_auth_identity(session_factory: Any, token: str) -> dict[str, Any] | None:
    """Return identity claims for a valid Better Auth session token, or None."""
    key = _cache_key(token)
    hit = _cache.get(key)
    now = time.monotonic()
    if hit is not None and hit[0] > now:
        return hit[1]
    try:
        async with session_factory() as db:
            info = await _lookup(db, token)
            result: dict[str, Any] | None = None
            if info is not None:
                ident = await _provision(db, info)
                result = {
                    **ident,
                    "email": info["email"],
                    "session_id": uuid.uuid5(_SESSION_NAMESPACE, info["ba_session_id"]),
                }
    except SQLAlchemyError as exc:
        # e.g. Better Auth tables absent in a standalone/test database.
        logger.warning("better_auth_lookup_failed", extra={"error": type(exc).__name__})
        return None
    if len(_cache) >= _CACHE_MAX:
        _cache.clear()
    # Cache misses briefly too, so a bad token cannot hammer the database.
    _cache[key] = (now + (_CACHE_TTL_SECONDS if result else 5.0), result)
    return result
