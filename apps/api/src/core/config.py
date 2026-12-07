"""Typed application settings loaded from environment variables."""

from __future__ import annotations

import os
from functools import lru_cache
from typing import Any, Literal
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import Field, SecretStr, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Application runtime configuration backed by environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # Core runtime
    app_name: str = Field(default="go4guru-api")
    app_env: Literal["development", "test", "staging", "production"] = Field(default="development")
    app_version: str = Field(default="0.1.0")
    debug: bool = Field(default=False)
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = Field(default="INFO")
    log_format: Literal["json", "console"] = Field(default="json")

    # Network & CORS
    api_host: str = Field(default="127.0.0.1")
    api_port: int = Field(default=8000, ge=1, le=65535)
    cors_allowed_origins: list[str] = Field(
        default_factory=lambda: ["http://localhost:3000", "http://127.0.0.1:3000"]
    )
    trusted_hosts: list[str] = Field(default_factory=lambda: ["localhost", "127.0.0.1"])

    # Database (PostgreSQL 18 + asyncpg)
    database_url: str = Field(
        default="postgresql+asyncpg://postgres:postgres@127.0.0.1:5432/go4guru"
    )
    database_pool_size: int = Field(default=10, ge=1, le=100)
    database_max_overflow: int = Field(default=10, ge=0, le=100)
    database_echo: bool = Field(default=False)
    # Serverless (Vercel): open a fresh connection per request instead of keeping a pool that
    # would be shared across event loops / frozen instances. Defaults to true on Vercel.
    database_null_pool: bool = Field(default=False)
    database_connect_timeout_seconds: float = Field(default=2.0, gt=0.0, le=30.0)

    # Cache, Queue & PubSub (Redis)
    # Empty string disables Redis (rate limits then use the in-process fallback).
    redis_url: str = Field(default="redis://127.0.0.1:6379/0")
    redis_connect_timeout_seconds: float = Field(default=2.0, gt=0.0, le=30.0)

    # Object Storage (S3-compatible / MinIO / Local Private Archive)
    s3_endpoint_url: str | None = Field(default="http://127.0.0.1:9000")
    s3_region: str = Field(default="ap-south-1")
    s3_access_key_id: str = Field(default="")
    s3_secret_access_key: SecretStr = Field(default=SecretStr(""))
    s3_private_bucket: str = Field(default="go4guru-private")
    storage_local_dir: str = Field(default="./.local/storage")
    # auto: private Vercel Blob when on Vercel with a Blob store connected, else storage_local_dir
    storage_backend: Literal["auto", "local", "vercel_blob"] = Field(default="auto")
    max_import_file_bytes: int = Field(default=15 * 1024 * 1024, ge=1024)

    # Security & Auth Baseline
    jwt_secret_key: SecretStr = Field(
        default=SecretStr("dev-only-change-before-deploy-minimum-32-chars")
    )
    jwt_algorithm: Literal["HS256", "RS256"] = Field(default="HS256")
    jwt_access_token_expire_minutes: int = Field(default=15, ge=5, le=120)
    jwt_refresh_token_expire_days: int = Field(default=14, ge=1, le=90)
    refresh_cookie_name: str = Field(default="go4guru_refresh_token")
    cookie_secure: bool = Field(default=False)
    password_argon2_time_cost: int = Field(default=3, ge=2, le=10)
    password_argon2_memory_cost: int = Field(default=65536, ge=16384)
    password_argon2_parallelism: int = Field(default=2, ge=1, le=8)
    auth_rate_limit_max_attempts: int = Field(default=10, ge=3, le=500)
    auth_rate_limit_window_seconds: int = Field(default=60, ge=10, le=3600)

    # Phase 3 AI Providers, Routing, Quotas & Circuit Breaker (Backend Secrets Only)
    gemini_api_key: SecretStr = Field(default=SecretStr(""))
    openai_api_key: SecretStr = Field(default=SecretStr(""))
    anthropic_api_key: SecretStr = Field(default=SecretStr(""))
    ai_primary_provider: Literal["gemini", "openai", "anthropic", "auto"] = Field(default="auto")
    ai_gemini_fast_model: str = Field(default="gemini-2.5-flash")
    ai_gemini_reasoning_model: str = Field(default="gemini-2.5-pro")
    ai_openai_fast_model: str = Field(default="gpt-4o-mini")
    ai_openai_reasoning_model: str = Field(default="gpt-4o")
    ai_anthropic_fast_model: str = Field(default="claude-3-5-haiku-latest")
    ai_anthropic_reasoning_model: str = Field(default="claude-3-7-sonnet-latest")
    ai_request_timeout_seconds: float = Field(default=45.0, ge=2.0, le=120.0)
    ai_daily_turn_limit: int = Field(default=60, ge=1, le=5000)
    ai_rpm_limit: int = Field(default=15, ge=1, le=600)
    ai_max_verifier_retries: int = Field(default=2, ge=0, le=3)

    # Phase 4 Voice Provider (ElevenLabs)
    elevenlabs_api_key: SecretStr = Field(default=SecretStr(""))
    elevenlabs_default_voice_id: str = Field(default="EXAVITQu4vr4xnSDxMaL")
    elevenlabs_model_id: str = Field(default="eleven_multilingual_v2")
    voice_request_timeout_seconds: float = Field(default=20.0, ge=2.0, le=60.0)

    # Student credits & payments (ADR-030). Keys are read from the environment only.
    credits_enforced: bool = Field(default=True)
    razorpay_key_id: str = Field(default="")
    razorpay_key_secret: SecretStr = Field(default=SecretStr(""))
    razorpay_webhook_secret: SecretStr = Field(default=SecretStr(""))
    razorpay_api_base: str = Field(default="https://api.razorpay.com/v1")

    # Phase 6 Homework AI (Upload Security, OCR & Graduated Coaching)
    homework_max_file_bytes: int = Field(default=10 * 1024 * 1024, ge=1024)
    # One submission (all files together) may be up to 10 MB.
    homework_max_total_bytes: int = Field(default=10 * 1024 * 1024, ge=1024)
    # Logical pages per submission (PDF pages + photos + Word pictures + text parts).
    homework_max_pages: int = Field(default=40, ge=1, le=100)
    homework_max_files: int = Field(default=20, ge=1, le=50)
    homework_max_questions: int = Field(default=60, ge=1, le=200)
    # Staged (chunked) uploads keep each request under the hosting platform's body limit.
    homework_upload_chunk_bytes: int = Field(
        default=3 * 1024 * 1024, ge=64 * 1024, le=4 * 1024 * 1024
    )
    homework_upload_session_ttl_minutes: int = Field(default=120, ge=5, le=24 * 60)
    homework_ocr_concurrency: int = Field(default=3, ge=1, le=8)
    homework_eval_batch_size: int = Field(default=6, ge=1, le=10)
    homework_eval_concurrency: int = Field(default=2, ge=1, le=8)
    # On a per-minute quota error (429) a marking batch waits this long and retries once.
    homework_eval_retry_wait_seconds: float = Field(default=8.0, ge=0.0, le=30.0)
    homework_ocr_provider: Literal[
        "auto", "gemini_vision", "openai_vision", "tesseract", "builtin"
    ] = Field(default="auto")
    homework_ocr_min_confidence: float = Field(default=0.65, ge=0.0, le=1.0)

    @model_validator(mode="before")
    @classmethod
    def apply_vercel_defaults(cls, data: Any) -> Any:
        """On Vercel, derive safe production defaults from the platform's own env vars.

        Explicit environment variables always win; only unset values are filled in. JWT_SECRET_KEY
        is never derived: it must be set explicitly (enforced by the production invariants).
        """
        if not os.getenv("VERCEL") or not isinstance(data, dict):
            return data
        env = {k.lower() for k in os.environ}
        given = {str(k).lower() for k in data} | env

        def default(key: str, value: Any) -> None:
            if key not in given:
                data[key] = value

        vercel_env = os.getenv("VERCEL_ENV", "production")
        default("app_env", "production" if vercel_env == "production" else "staging")
        default("cookie_secure", True)
        default("database_null_pool", True)
        default("database_connect_timeout_seconds", 10.0)  # Neon wakes from scale-to-zero
        default("redis_url", "")  # optional on Vercel; rate limits fall back in-process
        # Model names known to work with Google AI Studio keys (override with AI_GEMINI_*).
        default("ai_gemini_fast_model", "gemini-flash-latest")
        # ADR-014: the question examiner runs on the reasoning model, a different model from the
        # writer, so the two do not share the same blind spots. Falls back on 404/overload.
        default("ai_gemini_reasoning_model", "gemini-3.5-flash")
        default("log_format", "json")
        default("storage_local_dir", "/tmp/go4guru-storage")  # noqa: S108 - only writable dir
        hosts = [
            h
            for h in (
                os.getenv("VERCEL_URL"),
                os.getenv("VERCEL_BRANCH_URL"),
                os.getenv("VERCEL_PROJECT_PRODUCTION_URL"),
            )
            if h
        ]
        default("trusted_hosts", hosts or ["localhost"])
        default_web_origins = "https://teacher.nilaaai.com,https://go4guru.vercel.app"
        web = [o.strip() for o in os.getenv("WEB_APP_ORIGINS", default_web_origins).split(",")]
        default("cors_allowed_origins", [o for o in web if o])
        return data

    @field_validator("database_url")
    @classmethod
    def normalize_database_url(cls, url: str) -> str:
        """Accept provider URLs (Neon/Vercel: postgres://...?sslmode=require&channel_binding=...).

        asyncpg understands neither libpq's `sslmode` nor `channel_binding`; translate to `ssl` and
        disable prepared-statement caching behind PgBouncer-style poolers (Neon "-pooler" hosts).
        """
        raw = url.strip()
        for prefix in ("postgres://", "postgresql://"):
            if raw.startswith(prefix):
                raw = "postgresql+asyncpg://" + raw[len(prefix) :]
                break
        if not raw.startswith("postgresql+asyncpg://"):
            return raw
        parts = urlsplit(raw)
        query = dict(parse_qsl(parts.query, keep_blank_values=True))
        sslmode = query.pop("sslmode", None)
        query.pop("channel_binding", None)
        if sslmode and "ssl" not in query and sslmode != "disable":
            query["ssl"] = "require" if sslmode in {"require", "prefer", "allow"} else sslmode
        if "-pooler" in (parts.hostname or ""):
            query.setdefault("prepared_statement_cache_size", "0")
        return urlunsplit(parts._replace(query=urlencode(query)))

    @field_validator("cors_allowed_origins")
    @classmethod
    def reject_wildcard_cors_with_credentials(cls, origins: list[str]) -> list[str]:
        """Disallow wildcard '*' origins because authenticated cookies require explicit origins."""
        if "*" in origins:
            raise ValueError("Wildcard '*' is forbidden in cors_allowed_origins.")
        return origins

    @model_validator(mode="after")
    def validate_non_dev_security_invariants(self) -> Settings:
        """Fail fast if staging/production environments boot with insecure defaults."""
        from src.core.hardening import validate_production_config_invariants

        violations = validate_production_config_invariants(
            app_env=self.app_env,
            debug=self.debug,
            jwt_secret=self.jwt_secret_key.get_secret_value(),
            database_url=self.database_url,
            cookie_secure=self.cookie_secure,
            cors_allowed_origins=self.cors_allowed_origins,
            trusted_hosts=self.trusted_hosts,
        )
        if violations:
            raise ValueError(" ".join(violations))
        return self


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached runtime settings instance."""
    return Settings()
