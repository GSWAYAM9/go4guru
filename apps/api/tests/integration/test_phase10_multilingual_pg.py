"""PostgreSQL integration tests for the English-only language policy (ADR-038).

Verifies on a migrated database that:
- the Language Capability Registry lists English only, and only admins can patch it
- language preferences, bilingual preview, translations, evaluations, STT and the profile
  update all refuse other languages with 422 LANGUAGE_NOT_SUPPORTED / validation errors
- English preferences resolve without any fallback, and notation preview still works
"""

from __future__ import annotations

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_english_only_language_policy(
    api_client: AsyncClient,
    student_headers: dict[str, str],
    reviewer_headers: dict[str, str],
    admin_headers: dict[str, str],
) -> None:
    # 1. Registry exposes English only.
    caps_resp = await api_client.get("/api/v1/languages/capabilities")
    assert caps_resp.status_code == 200
    caps = caps_resp.json()
    assert [c["language_code"] for c in caps] == ["en"]
    assert caps[0]["tts_supported"] is True and caps[0]["stt_supported"] is True

    voice_caps = await api_client.get("/api/v1/voice/capabilities")
    assert voice_caps.status_code == 200
    assert voice_caps.json()["verified_tts_languages"] == ["en"]
    assert voice_caps.json()["verified_stt_languages"] == ["en"]

    # Students cannot patch the registry; admins cannot re-enable another language.
    forbid_patch = await api_client.patch(
        "/api/v1/languages/capabilities/en", headers=student_headers, json={"tts_supported": False}
    )
    assert forbid_patch.status_code == 403
    admin_hi = await api_client.patch(
        "/api/v1/languages/capabilities/hi", headers=admin_headers, json={"tts_supported": True}
    )
    assert admin_hi.status_code == 422
    assert admin_hi.json()["error"]["code"] == "LANGUAGE_NOT_SUPPORTED"

    # 2. Preferences: other languages are refused; English resolves with no fallback.
    for field, code in (("ui_language", "hi"), ("preferred_voice_language", "ta")):
        bad = await api_client.put(
            "/api/v1/languages/preferences", headers=student_headers, json={field: code}
        )
        assert bad.status_code == 422, field
        assert bad.json()["error"]["code"] == "LANGUAGE_NOT_SUPPORTED"

    pref_resp = await api_client.put(
        "/api/v1/languages/preferences",
        headers=student_headers,
        json={
            "ui_language": "en",
            "preferred_explanation_language": "en",
            "preferred_voice_language": "EN",
            "preferred_subtitle_language": "en",
            "preferred_question_language": "en",
            "preferred_answer_language": "en",
        },
    )
    assert pref_resp.status_code == 200
    prefs = pref_resp.json()
    assert prefs["preferred_voice_language"] == "en"
    assert all(r["effective_language"] == "en" for r in prefs["resolutions"].values())
    assert not any(r["fallback_applied"] for r in prefs["resolutions"].values())

    # The profile update endpoint enforces the same rule.
    profile_hi = await api_client.patch(
        "/api/v1/users/me/profile", headers=student_headers, json={"ui_language": "hi"}
    )
    assert profile_hi.status_code == 422

    # 3. Bilingual preview: English keeps notation intact; other languages are refused.
    prev_resp = await api_client.post(
        "/api/v1/languages/bilingual-preview",
        json={
            "source_text": "Velocity obeys $v^2 = u^2 + 2as$ with acceleration 9.8 m/s^2 and H2SO4.",
            "explanation_language": "en",
            "subtitle_language": "en",
            "voice_language": "en",
        },
    )
    assert prev_resp.status_code == 200
    assert prev_resp.json()["notation_report"]["all_preserved"] is True
    prev_hi = await api_client.post(
        "/api/v1/languages/bilingual-preview",
        json={"source_text": "Velocity", "explanation_language": "hi"},
    )
    assert prev_hi.status_code == 422

    # 4. Translations, evaluations and the UI bundle refuse other languages.
    tr_hi = await api_client.post(
        "/api/v1/languages/translations",
        headers=reviewer_headers,
        json={
            "resource_type": "formula_note",
            "resource_key": "kinematics.v_sq",
            "source_language_code": "en",
            "target_language_code": "hi",
            "source_text": "Use $v^2 = u^2 + 2as$.",
            "translated_text": "समीकरण $v^2 = u^2 + 2as$ उपयोग करें।",
        },
    )
    assert tr_hi.status_code == 422
    eval_ta = await api_client.post(
        "/api/v1/languages/evaluations/run",
        headers=admin_headers,
        json={"language_code": "ta", "modality": "bilingual"},
    )
    assert eval_ta.status_code == 422
    bundle_hi = await api_client.get("/api/v1/languages/ui-bundle/hi")
    assert bundle_hi.status_code == 422
    bundle_en = await api_client.get("/api/v1/languages/ui-bundle/en")
    assert bundle_en.status_code == 200
    assert bundle_en.json()["coverage_pct"] == 100.0

    # 5. Speech-to-text only accepts English.
    stt_ta = await api_client.post(
        "/api/v1/voice/stt", headers=student_headers, json={"language_code": "ta"}
    )
    assert stt_ta.status_code == 422
    assert stt_ta.json()["error"]["code"] == "LANGUAGE_NOT_SUPPORTED"
