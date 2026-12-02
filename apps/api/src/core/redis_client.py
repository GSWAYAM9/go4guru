"""Redis async client wrapper and readiness check."""

from __future__ import annotations

from redis.asyncio import Redis

from src.core.config import Settings, get_settings


class RedisManager:
    """Lifecycle wrapper for async Redis connectivity."""

    def __init__(self, settings: Settings | None = None) -> None:
        self.settings = settings or get_settings()
        self.enabled = bool(self.settings.redis_url.strip())
        self.client: Redis | None = (
            Redis.from_url(
                self.settings.redis_url,
                socket_connect_timeout=self.settings.redis_connect_timeout_seconds,
                socket_timeout=self.settings.redis_connect_timeout_seconds,
                decode_responses=True,
            )
            if self.enabled
            else None
        )

    async def check_connectivity(self) -> tuple[bool, str | None]:
        """Verify Redis connectivity with PING; never mask connection failures."""
        if self.client is None:
            return True, None  # intentionally not configured (see redis_url)
        try:
            ok = bool(await self.client.ping())
            return ok, None if ok else "PingReturnedFalse"
        except Exception as exc:
            return False, exc.__class__.__name__

    async def close(self) -> None:
        """Close the Redis connection pool on shutdown."""
        if self.client is not None:
            await self.client.aclose()
