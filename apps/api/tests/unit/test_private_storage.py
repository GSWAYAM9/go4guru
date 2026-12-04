"""Private object storage backends (ADR-015)."""

from __future__ import annotations

from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from src.core.config import Settings
from src.core.storage import (
    LocalPrivateStorage,
    VercelBlobPrivateStorage,
    get_private_storage,
    validate_storage_key,
)
from vercel import blob


def _settings(tmp_path: Path, backend: str = "auto") -> Settings:
    return Settings(storage_local_dir=str(tmp_path / "store"), storage_backend=backend)


@pytest.fixture(autouse=True)
def _clean_env(monkeypatch: pytest.MonkeyPatch) -> None:
    for var in ("VERCEL", "BLOB_STORE_ID", "BLOB_READ_WRITE_TOKEN", "VERCEL_BLOB_READ_WRITE_TOKEN"):
        monkeypatch.delenv(var, raising=False)


def test_backend_selection(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    # Settings are built before VERCEL is set: production settings need real secrets.
    auto, local, forced_blob = (
        _settings(tmp_path),
        _settings(tmp_path, "local"),
        _settings(tmp_path, "vercel_blob"),
    )
    # Local development and tests: local directory.
    assert isinstance(get_private_storage(auto), LocalPrivateStorage)
    # On Vercel without a connected Blob store: still local (logged as not durable).
    monkeypatch.setenv("VERCEL", "1")
    assert isinstance(get_private_storage(auto), LocalPrivateStorage)
    # On Vercel with a Blob store connected: private Vercel Blob.
    monkeypatch.setenv("BLOB_STORE_ID", "store_abc123")
    assert isinstance(get_private_storage(auto), VercelBlobPrivateStorage)
    # Explicit overrides win.
    assert isinstance(get_private_storage(local), LocalPrivateStorage)
    monkeypatch.delenv("VERCEL")
    assert isinstance(get_private_storage(forced_blob), VercelBlobPrivateStorage)


@pytest.mark.parametrize("key", ["", "/abs/x.png", "a/../b.png", "a b.png", "a\\b.png"])
def test_unsafe_keys_rejected(key: str) -> None:
    with pytest.raises(ValueError):
        validate_storage_key(key)


async def test_local_backend_is_immutable(tmp_path: Path) -> None:
    store = LocalPrivateStorage(tmp_path)
    await store.put_immutable("homework/u1/p1.png", b"first", "image/png")
    await store.put_immutable("homework/u1/p1.png", b"second", "image/png")
    assert await store.read("homework/u1/p1.png") == b"first"
    with pytest.raises(FileNotFoundError):
        await store.read("homework/u1/missing.png")


async def test_vercel_blob_backend_private_put_and_read(monkeypatch: pytest.MonkeyPatch) -> None:
    stored: dict[str, bytes] = {}
    calls: list[dict[str, Any]] = []

    async def fake_put(pathname: str, body: bytes, **kwargs: Any) -> Any:
        calls.append({"pathname": pathname, **kwargs})
        if pathname in stored:
            raise blob.BlobError(
                "This blob already exists, use allowOverwrite: true", status_code=400
            )
        stored[pathname] = bytes(body)
        return SimpleNamespace(pathname=pathname, url=f"https://example.invalid/{pathname}")

    async def fake_get(pathname: str, *, access: str) -> Any:
        assert access == "private"
        if pathname not in stored:
            raise blob.BlobNotFoundError("not found", status_code=404, code="blob_not_found")
        return SimpleNamespace(body=stored[pathname])

    monkeypatch.setattr(blob, "put_blob", fake_put)
    monkeypatch.setattr(blob, "get_blob", fake_get)

    store = VercelBlobPrivateStorage()
    key = "homework/u1/s1/p1-abc.png"
    assert await store.put_immutable(key, b"page-bytes", "image/png") == key
    # Re-upload of the same immutable key is a no-op, not an error.
    await store.put_immutable(key, b"other", "image/png")

    assert calls[0]["access"] == "private"
    assert calls[0]["allow_overwrite"] is False
    assert calls[0]["add_random_suffix"] is False
    assert calls[0]["pathname"] == f"private/{key}"
    assert await store.read(key) == b"page-bytes"
    with pytest.raises(FileNotFoundError):
        await store.read("homework/u1/s1/missing.png")
    with pytest.raises(ValueError):
        await store.put_immutable("../escape.png", b"x", "image/png")


async def test_vercel_blob_backend_surfaces_real_errors(monkeypatch: pytest.MonkeyPatch) -> None:
    async def failing_put(pathname: str, body: bytes, **kwargs: Any) -> Any:
        raise blob.BlobAccessError("forbidden", status_code=403, code="forbidden")

    monkeypatch.setattr(blob, "put_blob", failing_put)
    with pytest.raises(blob.BlobAccessError):
        await VercelBlobPrivateStorage().put_immutable("homework/x.png", b"x", "image/png")


async def test_vercel_headers_middleware_exposes_request_headers_to_sdk() -> None:
    from src.core.middleware import VercelRequestHeadersMiddleware
    from vercel.headers import get_headers

    seen: dict[str, Any] = {}

    async def inner(scope: Any, receive: Any, send: Any) -> None:
        seen["headers"] = dict(get_headers() or {})

    mw = VercelRequestHeadersMiddleware(inner)
    scope = {"type": "http", "headers": [(b"x-vercel-oidc-token", b"tok"), (b"host", b"api")]}
    await mw(scope, None, None)
    assert seen["headers"]["x-vercel-oidc-token"] == "tok"
    # The context does not leak past the request.
    assert get_headers() is None
