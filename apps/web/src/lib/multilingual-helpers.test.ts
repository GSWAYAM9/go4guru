import assert from "node:assert/strict";
import test from "node:test";
import {
  FALLBACK_LANGUAGE_REGISTRY,
  computeUiLocalizationCoverage,
  getCapabilityStatusMeta,
  resolveModalityFallbackClient,
  translateUiKey,
  verifyClientNotationPreservation,
} from "./multilingual-helpers";

test("the built-in language registry is English only (ADR-038)", () => {
  assert.deepEqual(
    FALLBACK_LANGUAGE_REGISTRY.map((c) => c.language_code),
    ["en"]
  );
  const en = FALLBACK_LANGUAGE_REGISTRY[0];
  assert.equal(en.tts_supported, true);
  assert.equal(en.stt_supported, true);
});

test("UI strings are English, and any other language falls back to English", () => {
  assert.equal(computeUiLocalizationCoverage("en").coveragePct, 100);
  assert.equal(translateUiKey("hi", "nav.tutor"), translateUiKey("en", "nav.tutor"));
});

test("any requested language resolves to English", () => {
  const res = resolveModalityFallbackClient("ta", "voice", FALLBACK_LANGUAGE_REGISTRY);
  assert.equal(res.effective_language, "en");
  assert.equal(res.fallback_applied, true);
  const en = resolveModalityFallbackClient("en", "voice", FALLBACK_LANGUAGE_REGISTRY);
  assert.equal(en.effective_language, "en");
  assert.equal(en.fallback_applied, false);
});

test("mathematical and scientific notation preservation checker detects intact vs corrupted formulas", () => {
  const src = "Use $v^2 = u^2 + 2as$ with 9.8 m/s^2 and H2SO4 at 6.022 × 10^23 mol^-1.";
  const intact = verifyClientNotationPreservation(
    src,
    "वेग के लिए $v^2 = u^2 + 2as$, 9.8 m/s^2, H2SO4 और 6.022 × 10^23 mol^-1 उपयोग करें।"
  );
  assert.equal(intact.all_preserved, true);
  assert.equal(intact.math_preservation_score, 100);
  assert.equal(intact.science_notation_score, 100);

  const broken = verifyClientNotationPreservation(
    src,
    "वेग के लिए $v^2 = u^2 - 2as$ और H2O उपयोग करें।"
  );
  assert.equal(broken.all_preserved, false);
  assert.equal(broken.math_preserved, false);
  assert.equal(broken.science_preserved, false);
  assert.ok(broken.missing_math.includes("$v^2 = u^2 + 2as$"));
  assert.ok(broken.missing_science.includes("H2SO4"));
});

test("capability status badges use valid StatusBadge tones only", () => {
  assert.equal(getCapabilityStatusMeta("production").tone, "healthy");
  assert.equal(getCapabilityStatusMeta("beta").tone, "degraded");
  assert.equal(getCapabilityStatusMeta("experimental").tone, "degraded");
  assert.equal(getCapabilityStatusMeta("planned").tone, "neutral");
});
