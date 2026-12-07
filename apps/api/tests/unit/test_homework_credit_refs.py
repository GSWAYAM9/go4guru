"""Homework credit references (ADR-030): reading + first marking = one photo doubt; each later
marking run (Re-check, corrected text, retry) is its own charge."""

from __future__ import annotations

from typing import Any
from uuid import uuid4

import pytest
from src.modules.homework import router as homework_router


@pytest.mark.parametrize(
    ("previous", "kind", "expected_suffix"),
    [
        (0, "recheck", ""),
        (1, "recheck", ":recheck:1"),
        (3, "retry", ":retry:3"),
        (2, "corrected", ":corrected:2"),
    ],
)
async def test_marking_ref(
    monkeypatch: pytest.MonkeyPatch, previous: int, kind: str, expected_suffix: str
) -> None:
    async def fake_count(db: Any, submission_id: Any) -> int:
        return previous

    monkeypatch.setattr(homework_router.service, "count_evaluations", fake_count)
    sid = uuid4()
    ref = await homework_router._marking_ref(None, sid, kind)  # type: ignore[arg-type]
    assert ref == f"homework:{sid}{expected_suffix}"
    assert homework_router._homework_ref(sid) == f"homework:{sid}"
