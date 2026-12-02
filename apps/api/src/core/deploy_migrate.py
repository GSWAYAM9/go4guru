"""Apply Alembic migrations at deploy time (Vercel build step, ADR-013).

Run as: python -m src.core.deploy_migrate

A PostgreSQL advisory lock serialises concurrent builds (e.g. a preview and a production deploy
sharing one database) so two upgrades never race. Migrations are expand-only (AGENTS.md §5), so
an older deployment keeps working against the upgraded schema.
"""

from __future__ import annotations

import asyncio
import sys
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import text
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.pool import NullPool

from src.core.config import get_settings

API_ROOT = Path(__file__).resolve().parents[2]
_LOCK_KEY = 4_204_202_612  # arbitrary, stable advisory-lock id for go4guru migrations


def _alembic_config(url: str) -> Config:
    cfg = Config(str(API_ROOT / "alembic.ini"))
    cfg.set_main_option("script_location", str(API_ROOT / "alembic"))
    # ConfigParser interpolation: escape '%' in URL-encoded passwords.
    cfg.set_main_option("sqlalchemy.url", url.replace("%", "%%"))
    return cfg


async def _run(url: str) -> None:
    engine = create_async_engine(url, poolclass=NullPool, connect_args={"timeout": 30})
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT pg_advisory_lock(:k)"), {"k": _LOCK_KEY})
            try:
                # env.py runs its own event loop, so upgrade in a worker thread.
                await asyncio.to_thread(command.upgrade, _alembic_config(url), "head")
            finally:
                await conn.execute(text("SELECT pg_advisory_unlock(:k)"), {"k": _LOCK_KEY})
                await conn.commit()
    finally:
        await engine.dispose()


def main() -> int:
    settings = get_settings()
    url = settings.database_url
    if "127.0.0.1" in url or "localhost" in url:
        print(
            "deploy_migrate: DATABASE_URL is not set to a hosted database; refusing to deploy "
            "against the local default. Connect the Neon database to this Vercel project.",
            file=sys.stderr,
        )
        return 1
    asyncio.run(_run(url))
    print("deploy_migrate: database schema is at head")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
