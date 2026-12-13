/**
 * Pure TypeScript Phase 10 Multilingual helpers:
 * - Client-side UI localization catalog with deterministic English fallback & coverage metrics
 * - Truthful 14-language empirical registry baseline (matching backend seed)
 * - 6-modality independent fallback resolver
 * - Mathematical & scientific notation preservation checker
 * - Presentation tone helpers for StatusBadge ("healthy" | "degraded" | "neutral")
 */

import type {
  BilingualMode,
  LanguageCapabilityOut,
  LanguageModalityKey,
  ModalityResolutionOut,
  NotationPreservationOut,
} from "@go4guru/contracts";

export type BadgeTone = "healthy" | "degraded" | "neutral";

export const UI_LOCALIZATION_CATALOG: Record<string, Record<string, string>> = {
  en: {
    "nav.home": "Home",
    "nav.curriculum": "Curriculum",
    "nav.dashboard": "Dashboard",
    "nav.practice": "Practice",
    "nav.quizzes": "Quizzes",
    "nav.assessments": "Assessments",
    "nav.exams": "Exam Prep",
    "nav.tutor": "AI Tutor",
    "nav.classroom": "Live Classroom",
    "nav.homework": "Homework AI",
    "nav.adaptive": "Adaptive Mastery",
    "nav.revision": "Revision & Plan",
    "nav.analytics": "Analytics",
    "nav.notes": "Notes & Saved",
    "nav.languages": "Languages",
    "nav.teacher": "Teacher Hub",
    "nav.mentor": "Mentor Hub",
    "nav.parent": "Parent Portal",
    "nav.institution": "Institution",
    "nav.admin": "Admin Studio",
    "auth.sign_in": "Sign In",
    "auth.register": "Register",
    "auth.sign_out": "Sign Out",
    "languages.title": "Multilingual Learning & Language Capability Hub",
    "languages.subtitle":
      "Configure independent languages for UI, explanations, voice, subtitles, questions, and answers with transparent provider capability tracking.",
    "languages.save_preferences": "Save Language Preferences",
    "footer.disclaimer":
      "Nilaa AI (USA & India) — Independent educational platform; not endorsed by or affiliated with NCERT, CBSE, or NTA.",
  },
};

/** English only (ADR-038). */
export const FALLBACK_LANGUAGE_REGISTRY: LanguageCapabilityOut[] = [
  {
    language_code: "en",
    display_name: "English",
    native_name: "English",
    script_name: "Latin",
    rtl: false,
    capability_status: "production",
    testing_status: "passed",
    availability_status: "available",
    text_quality_tier: "tier_1_native",
    translation_status: "native",
    ui_supported: true,
    explanation_supported: true,
    bilingual_supported: true,
    tts_supported: true,
    stt_supported: true,
    voice_provider: "elevenlabs",
    stt_provider: "elevenlabs_scribe",
    translation_provider: "native_canonical",
    pronunciation_tier: "high",
    subtitle_supported: true,
    question_supported: true,
    answer_supported: true,
    academic_review_status: "approved",
    fallback_language_code: "en",
    quality_score_pct: 98.0,
    last_evaluated_at: null,
    provider_matrix: {
      llm: { provider: "gemini/openai/anthropic", status: "verified", quality: "tier_1" },
      tts: { provider: "elevenlabs", status: "verified_key_required", quality: "high" },
      stt: { provider: "elevenlabs_scribe", status: "verified_key_required", quality: "high" },
      translation: { provider: "native_canonical", status: "verified", quality: "native" },
    },
    known_limitations:
      "Primary canonical STEM language. Live audio synthesis and cloud STT require ELEVENLABS_API_KEY; otherwise timed subtitles and browser speech/text fallback apply.",
  },
];

export function translateUiKey(
  languageCode: string,
  key: string,
  overrides?: Record<string, string>
): string {
  const code = (languageCode || "en").trim().toLowerCase();
  if (overrides && overrides[key]) return overrides[key];
  const localized = UI_LOCALIZATION_CATALOG[code];
  if (localized && localized[key]) return localized[key];
  return UI_LOCALIZATION_CATALOG.en[key] ?? key;
}

export function computeUiLocalizationCoverage(languageCode: string): {
  coveragePct: number;
  translatedKeys: number;
  totalKeys: number;
  rtl: boolean;
} {
  const code = (languageCode || "en").trim().toLowerCase();
  const baseKeys = Object.keys(UI_LOCALIZATION_CATALOG.en);
  const localized = UI_LOCALIZATION_CATALOG[code] ?? {};
  const translatedKeys = baseKeys.filter((k) => Boolean(localized[k]?.trim())).length;
  const cap = FALLBACK_LANGUAGE_REGISTRY.find((c) => c.language_code === code);
  return {
    coveragePct: Math.round((translatedKeys / Math.max(1, baseKeys.length)) * 1000) / 10,
    translatedKeys,
    totalKeys: baseKeys.length,
    rtl: Boolean(cap?.rtl),
  };
}

export function isModalitySupportedOnCapability(
  cap: LanguageCapabilityOut,
  modality: LanguageModalityKey
): boolean {
  switch (modality) {
    case "ui":
      return Boolean(cap.ui_supported);
    case "explanation":
      return cap.explanation_supported !== false;
    case "voice":
      return Boolean(cap.tts_supported);
    case "subtitle":
      return Boolean(cap.subtitle_supported);
    case "question":
      return Boolean(cap.question_supported);
    case "answer":
      return Boolean(cap.answer_supported);
  }
}

export function resolveModalityFallbackClient(
  requestedCode: string,
  modality: LanguageModalityKey,
  registry: LanguageCapabilityOut[]
): ModalityResolutionOut {
  const req = (requestedCode || "en").trim().toLowerCase();
  const byCode = new Map(registry.map((c) => [c.language_code, c]));
  const reqCap = byCode.get(req);
  const enCap = byCode.get("en");

  if (!reqCap) {
    return {
      modality,
      requested_language: req,
      effective_language: "en",
      fallback_applied: true,
      fallback_reason: `Language '${req}' is not registered; falling back to English (en).`,
      capability_status: enCap?.capability_status ?? "production",
      availability_status: enCap?.availability_status ?? "available",
      testing_status: enCap?.testing_status ?? "passed",
      rtl: false,
      provider: null,
    };
  }

  if (isModalitySupportedOnCapability(reqCap, modality)) {
    return {
      modality,
      requested_language: req,
      effective_language: req,
      fallback_applied: false,
      fallback_reason: null,
      capability_status: reqCap.capability_status ?? "beta",
      availability_status: reqCap.availability_status ?? "limited",
      testing_status: reqCap.testing_status ?? "pending",
      rtl: reqCap.rtl,
      provider:
        modality === "voice"
          ? reqCap.voice_provider
          : modality === "answer"
            ? reqCap.stt_provider ?? reqCap.translation_provider ?? null
            : reqCap.translation_provider ?? null,
    };
  }

  const visited = new Set<string>([req]);
  let candidateCode = (reqCap.fallback_language_code || "en").toLowerCase();
  let chosen: LanguageCapabilityOut | undefined;
  while (candidateCode && !visited.has(candidateCode)) {
    visited.add(candidateCode);
    const cand = byCode.get(candidateCode);
    if (cand && isModalitySupportedOnCapability(cand, modality)) {
      chosen = cand;
      break;
    }
    candidateCode = (cand?.fallback_language_code || "en").toLowerCase();
  }
  const effective = chosen ?? enCap ?? reqCap;

  const labels: Record<LanguageModalityKey, string> = {
    ui: "UI localization",
    explanation: "AI explanation",
    voice: "Voice TTS narration",
    subtitle: "Subtitles",
    question: "Question bank translation",
    answer: "Answer input",
  };
  let reason = `${labels[modality]} is not yet verified for ${reqCap.display_name} (${req}); falling back to ${effective.display_name} (${effective.language_code}).`;
  if (modality === "voice" && reqCap.subtitle_supported) {
    reason += ` Synchronized ${reqCap.display_name} subtitles remain active.`;
  }

  return {
    modality,
    requested_language: req,
    effective_language: effective.language_code,
    fallback_applied: true,
    fallback_reason: reason,
    capability_status: effective.capability_status ?? "production",
    availability_status: effective.availability_status ?? "available",
    testing_status: effective.testing_status ?? "passed",
    rtl: effective.rtl,
    provider:
      modality === "voice"
        ? effective.voice_provider
        : effective.translation_provider ?? null,
  };
}

export function verifyClientNotationPreservation(
  sourceText: string,
  targetText: string
): NotationPreservationOut {
  const mathRegex = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g;
  const sciRegex = /\b\d+(?:\.\d+)?\s*(?:[×x*]\s*10\^\{?[+-]?\d+\}?|[eE][+-]?\d+)\b/g;
  const siRegex =
    /\b\d+(?:\.\d+)?\s*(?:m\/s\^2|m\/s²|m\/s|km\/h|kJ\/mol|mol\^?-?1|Hz|Pa|Ω|μF|kV|mol)\b/g;
  const chemRegex = /\b(?:[A-Z][a-z]?\d*){2,}\b/g;

  const mathExpressions = Array.from(new Set(sourceText.match(mathRegex) ?? []));
  const withoutMath = sourceText.replace(mathRegex, " ");
  const scientificNotations = Array.from(new Set(withoutMath.match(sciRegex) ?? []));
  const siUnitValues = Array.from(new Set(withoutMath.match(siRegex) ?? []));
  const chemicalFormulas = Array.from(
    new Set(
      (withoutMath.match(chemRegex) ?? []).filter(
        (tok) =>
          /\d/.test(tok) ||
          ["NaCl", "HCl", "NaOH", "KOH", "CuO", "MgO"].includes(tok)
      )
    )
  );

  const compactTarget = targetText.replace(/\s+/g, "");
  const hasToken = (tok: string) =>
    targetText.includes(tok) || compactTarget.includes(tok.replace(/\s+/g, ""));

  const missingMath = mathExpressions.filter((m) => !hasToken(m));
  const sciAll = [...scientificNotations, ...siUnitValues, ...chemicalFormulas];
  const missingScience = sciAll.filter((s) => !hasToken(s));

  const mathScore =
    mathExpressions.length === 0
      ? 100
      : Math.round(((mathExpressions.length - missingMath.length) / mathExpressions.length) * 10000) /
        100;
  const sciScore =
    sciAll.length === 0
      ? 100
      : Math.round(((sciAll.length - missingScience.length) / sciAll.length) * 10000) /
        100;

  return {
    math_preserved: missingMath.length === 0,
    science_preserved: missingScience.length === 0,
    all_preserved: missingMath.length === 0 && missingScience.length === 0,
    math_preservation_score: mathScore,
    science_notation_score: sciScore,
    math_expressions: mathExpressions,
    scientific_notations: scientificNotations,
    si_unit_values: siUnitValues,
    chemical_formulas: chemicalFormulas,
    missing_math: missingMath,
    missing_science: missingScience,
  };
}

export function getCapabilityStatusMeta(status: string | undefined): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case "production":
      return { label: "Production", tone: "healthy" };
    case "beta":
      return { label: "Beta", tone: "degraded" };
    case "experimental":
      return { label: "Experimental", tone: "degraded" };
    case "planned":
      return { label: "Planned", tone: "neutral" };
    default:
      return { label: status || "Unverified", tone: "neutral" };
  }
}

export function getTestingStatusMeta(status: string | undefined): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case "passed":
      return { label: "QA Passed", tone: "healthy" };
    case "partial":
      return { label: "Partial QA", tone: "degraded" };
    case "failed":
      return { label: "QA Failed", tone: "degraded" };
    default:
      return { label: "Pending QA", tone: "neutral" };
  }
}

export function formatBilingualModeLabel(mode: BilingualMode | string): string {
  switch (mode) {
    case "monolingual":
      return "Monolingual (Target Script Only)";
    case "side_by_side":
      return "Side-by-Side (Target + English Reference)";
    default:
      return "Bilingual STEM (Localized Prose + English Terms)";
  }
}
