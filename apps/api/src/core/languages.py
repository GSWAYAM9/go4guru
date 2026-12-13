"""Platform language policy: Nilaa AI teaches in English only (ADR-038).

Request schemas use ``EnglishLanguageCode`` (or ``OptionalEnglishLanguageCode``) so any other
language is rejected with a 422 before it reaches a service or an AI/voice provider.
"""

from __future__ import annotations

from typing import Annotated

from pydantic import AfterValidator

SUPPORTED_LANGUAGE_CODES: tuple[str, ...] = ("en",)


def ensure_english(value: str | None) -> str | None:
    if value is None:
        return None
    norm = value.strip().lower()
    if norm not in SUPPORTED_LANGUAGE_CODES:
        raise ValueError("Nilaa AI teaches in English only; use 'en'.")
    return norm


EnglishLanguageCode = Annotated[str, AfterValidator(ensure_english)]
OptionalEnglishLanguageCode = Annotated[str | None, AfterValidator(ensure_english)]
