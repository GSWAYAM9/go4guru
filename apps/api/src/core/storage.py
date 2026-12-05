"""Private object storage with immutable-key semantics (ADR-015).

Two backends share one async interface:

* ``LocalPrivateStorage`` - a directory outside the web root. Used in development, tests and
  self-hosted deployments. On Vercel the only writable directory is ``/tmp``, which does not
  survive between function instances, so it is not durable there.
* ``VercelBlobPrivateStorage`` - a *private* Vercel Blob store. Objects are never public; they
  are read back only through authenticated API routes that check ownership first.

``get_private_storage(settings)`` picks the backend (``storage_backend`` = auto | local |
vercel_blob). ``auto`` uses Vercel Blob when running on Vercel with a Blob store connected
(``BLOB_STORE_ID`` or ``BLOB_READ_WRITE_TOKEN`` present) and the local directory otherwise.
"""

from __future__ import annotations

import asyncio
import logging
import os
import re
from pathlib import Path
from typing import TYPE_CHECKING, Protocol

if TYPE_CHECKING:
    from src.core.config import Settings

logger = logging.getLogger(__name__)

_SAFE_KEY_RE = re.compile(r"^[A-Za-z0-9._/-]+$")


def validate_storage_key(storage_key: str) -> str:
    """Reject empty, absolute, traversal or unusual-character keys (both backends)."""
    if (
        not storage_key
        or ".." in storage_key
        or storage_key.startswith("/")
        or not _SAFE_KEY_RE.match(storage_key)
    ):
        raise ValueError("Invalid object storage key.")
    return storage_key


class PrivateStorage(Protocol):
    backend_name: str

    async def put_immutable(self, storage_key: str, data: bytes, content_type: str) -> str:
        """Store bytes under ``storage_key``; an existing key is never overwritten."""
        ...

    async def read(self, storage_key: str) -> bytes:
        """Return the stored bytes; raise ``FileNotFoundError`` when the key is missing."""
        ...

    async def delete(self, storage_keys: list[str]) -> None:
        """Best-effort removal of temporary objects (e.g. upload chunks); never raises."""
        ...


class LocalPrivateStorage:
    """Stores immutable uploaded originals outside webroot with path-traversal protection."""

    backend_name = "local"

    def __init__(self, base_dir: str | Path) -> None:
        self.root = Path(base_dir).resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def _resolve_key(self, storage_key: str) -> Path:
        validate_storage_key(storage_key)
        target = (self.root / storage_key).resolve()
        if not target.is_relative_to(self.root):
            raise ValueError("Storage path escape detected.")
        return target

    def put_immutable_bytes(self, storage_key: str, data: bytes) -> str:
        """Persist raw bytes immutably; never overwrite an existing immutable key."""
        target = self._resolve_key(storage_key)
        target.parent.mkdir(parents=True, exist_ok=True)
        if not target.exists():
            target.write_bytes(data)
        return storage_key

    def read_bytes(self, storage_key: str) -> bytes:
        """Read archived bytes safely."""
        target = self._resolve_key(storage_key)
        return target.read_bytes()

    async def put_immutable(self, storage_key: str, data: bytes, content_type: str) -> str:
        return await asyncio.to_thread(self.put_immutable_bytes, storage_key, data)

    async def read(self, storage_key: str) -> bytes:
        return await asyncio.to_thread(self.read_bytes, storage_key)

    async def delete(self, storage_keys: list[str]) -> None:
        for key in storage_keys:
            try:
                self._resolve_key(key).unlink(missing_ok=True)
            except (OSError, ValueError):
                continue


class VercelBlobPrivateStorage:
    """Private Vercel Blob store. Credentials come from the environment Vercel injects when a
    Blob store is connected to the project (OIDC + ``BLOB_STORE_ID``, or
    ``BLOB_READ_WRITE_TOKEN``); nothing is configured or logged by this code."""

    backend_name = "vercel_blob"

    def __init__(self, prefix: str = "private") -> None:
        self.prefix = prefix.strip("/")

    def _pathname(self, storage_key: str) -> str:
        validate_storage_key(storage_key)
        return f"{self.prefix}/{storage_key}" if self.prefix else storage_key

    async def put_immutable(self, storage_key: str, data: bytes, content_type: str) -> str:
        from vercel import blob

        pathname = self._pathname(storage_key)
        try:
            await blob.put_blob(
                pathname,
                data,
                access="private",
                content_type=content_type,
                content_length=len(data),
                add_random_suffix=False,
                allow_overwrite=False,
            )
        except blob.BlobPreconditionFailedError:
            # The key already exists. Keys embed the content SHA-256, so the stored object is
            # the same content: immutable semantics, nothing to do.
            pass
        except blob.BlobError as exc:
            if "already exists" not in str(exc).lower():
                raise
        return storage_key

    async def read(self, storage_key: str) -> bytes:
        from vercel import blob

        try:
            result = await blob.get_blob(self._pathname(storage_key), access="private")
        except blob.BlobNotFoundError as exc:
            raise FileNotFoundError(storage_key) from exc
        return bytes(result.body)

    async def delete(self, storage_keys: list[str]) -> None:
        from vercel import blob

        if not storage_keys:
            return
        try:
            await blob.delete_blob([self._pathname(k) for k in storage_keys])
        except Exception:
            logger.warning("Could not delete %d temporary blob(s)", len(storage_keys))


def blob_store_connected() -> bool:
    return bool(
        os.environ.get("BLOB_STORE_ID", "").strip()
        or os.environ.get("BLOB_READ_WRITE_TOKEN", "").strip()
        or os.environ.get("VERCEL_BLOB_READ_WRITE_TOKEN", "").strip()
    )


_warned_ephemeral = False


def get_private_storage(settings: Settings) -> PrivateStorage:
    """Backend chosen by ``settings.storage_backend`` (see module docstring)."""
    global _warned_ephemeral
    backend = settings.storage_backend
    on_vercel = bool(os.environ.get("VERCEL"))
    if backend == "vercel_blob" or (backend == "auto" and on_vercel and blob_store_connected()):
        return VercelBlobPrivateStorage()
    if on_vercel and not _warned_ephemeral:
        _warned_ephemeral = True
        logger.warning(
            "Private storage is using %s on Vercel, which is not durable. Connect a private "
            "Vercel Blob store to the API project to keep uploaded files.",
            settings.storage_local_dir,
        )
    return LocalPrivateStorage(settings.storage_local_dir)
