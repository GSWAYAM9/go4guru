"""Gemini provider: key in header (never URL), retry on overload, fallback model."""

from __future__ import annotations

import asyncio
import json

import httpx
import pytest
from pydantic import SecretStr
from src.core.config import Settings
from src.modules.ai.provider import GeminiProvider, ProviderCallError, ProviderInvocationRequest

KEY = "test-secret-key-123"


def _ok() -> httpx.Response:
    body = {"candidates": [{"content": {"parts": [{"text": json.dumps({"ok": True})}]}}]}
    return httpx.Response(200, json=body)


def _provider(handler) -> tuple[GeminiProvider, list[httpx.Request]]:
    seen: list[httpx.Request] = []

    def wrapped(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        return handler(request, len(seen))

    client = httpx.AsyncClient(transport=httpx.MockTransport(wrapped))
    settings = Settings(gemini_api_key=SecretStr(KEY), ai_gemini_fast_model="gemini-flash-latest")
    return GeminiProvider(settings, http_client=client), seen


REQ = ProviderInvocationRequest(
    system_instruction="s",
    user_prompt="u",
    complexity="light",
    response_json_schema={"type": "object"},
)


@pytest.fixture(autouse=True)
def no_sleep(monkeypatch: pytest.MonkeyPatch) -> None:
    async def fast(_: float) -> None:
        return None

    monkeypatch.setattr(asyncio, "sleep", fast)


async def test_key_is_sent_as_header_not_in_url() -> None:
    provider, seen = _provider(lambda r, n: _ok())
    res = await provider.generate(REQ)
    assert res.parsed_json == {"ok": True}
    assert KEY not in str(seen[0].url)
    assert seen[0].headers["x-goog-api-key"] == KEY


async def test_retries_overload_then_falls_back_to_lite_model() -> None:
    # 3 x 503 on the main model, then success on the lighter fallback model.
    provider, seen = _provider(lambda r, n: httpx.Response(503) if n <= 3 else _ok())
    res = await provider.generate(REQ)
    assert res.model_id == "gemini-flash-lite-latest"
    assert [str(r.url).rsplit("/", 1)[-1] for r in seen] == [
        "gemini-flash-latest:generateContent"
    ] * 3 + ["gemini-flash-lite-latest:generateContent"]
    assert all(KEY not in str(r.url) for r in seen)


async def test_non_retryable_error_fails_fast() -> None:
    provider, seen = _provider(lambda r, n: httpx.Response(400, json={"error": "bad"}))
    with pytest.raises(ProviderCallError) as err:
        await provider.generate(REQ)
    assert len(seen) == 1 and err.value.status_code == 400
    assert KEY not in str(err.value)


async def test_model_override_and_truncation_note() -> None:
    def handler(r: httpx.Request, n: int) -> httpx.Response:
        body = {
            "candidates": [
                {
                    "finishReason": "MAX_TOKENS",
                    "content": {
                        "parts": [{"text": "thinking...", "thought": True}, {"text": '{"a": '}]
                    },
                }
            ]
        }
        return httpx.Response(200, json=body)

    provider, seen = _provider(handler)
    req = ProviderInvocationRequest(
        system_instruction="s",
        user_prompt="u",
        response_json_schema={"type": "object"},
        model_override="gemini-flash-lite-latest",
    )
    res = await provider.generate(req)
    assert str(seen[0].url).endswith("gemini-flash-lite-latest:generateContent")
    assert res.raw_text == '{"a": '  # thought parts are not part of the answer
    assert res.parsed_json is None and res.error_note == "finish=MAX_TOKENS"


async def test_timeout_moves_on_to_the_lighter_model() -> None:
    # The main model is too slow; the turn still gets an answer from the lite model.
    def handler(request: httpx.Request, n: int) -> httpx.Response:
        if "flash-lite" not in str(request.url):
            raise httpx.ReadTimeout("slow", request=request)
        return _ok()

    provider, seen = _provider(handler)
    res = await provider.generate(REQ)
    assert res.parsed_json == {"ok": True}
    assert res.model_id == "gemini-flash-lite-latest"
    assert len(seen) == 2  # one timed-out call, then the lite model; no retries on a timeout


async def test_timeout_on_every_model_raises_provider_error() -> None:
    def handler(request: httpx.Request, n: int) -> httpx.Response:
        raise httpx.ReadTimeout("slow", request=request)

    provider, _ = _provider(handler)
    with pytest.raises(ProviderCallError, match="Timed out"):
        await provider.generate(REQ)
