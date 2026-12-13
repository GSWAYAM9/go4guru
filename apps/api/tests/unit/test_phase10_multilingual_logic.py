"""Unit tests for the language registry after the English-only change (ADR-038).

Runs directly with:
`PYTHONPATH=apps/api python3 -m unittest -v apps/api/tests/unit/test_phase10_multilingual_logic.py`
"""

from __future__ import annotations

import unittest

from src.modules.classroom.multilingual_logic import (
    CANONICAL_LANGUAGE_SEEDS,
    SUPPORTED_LANGUAGE_CODES,
    default_capability_map,
    extract_protected_notations,
    get_ui_localization_bundle,
    is_supported_language,
    protect_notations_with_tokens,
    resolve_all_six_preferences,
    resolve_language_for_modality,
    restore_protected_notations,
    verify_notation_preservation,
)


class TestEnglishOnlyRegistry(unittest.TestCase):
    def test_registry_holds_english_only(self) -> None:
        caps = default_capability_map()
        self.assertEqual(SUPPORTED_LANGUAGE_CODES, ("en",))
        self.assertEqual(set(caps), {"en"})
        self.assertEqual([row["language_code"] for row in CANONICAL_LANGUAGE_SEEDS], ["en"])
        en = caps["en"]
        self.assertTrue(en.tts_supported and en.stt_supported and en.ui_supported)
        self.assertFalse(en.rtl)

    def test_is_supported_language(self) -> None:
        self.assertTrue(is_supported_language("en"))
        self.assertTrue(is_supported_language(" EN "))
        for code in ("hi", "ta", "mr", "", None):
            self.assertFalse(is_supported_language(code), code)

    def test_other_languages_resolve_to_english(self) -> None:
        caps = default_capability_map()
        for modality in ("explanation", "voice", "subtitle", "question", "answer", "ui"):
            res = resolve_language_for_modality("hi", modality, caps)
            self.assertEqual(res.effective_language, "en", modality)
            self.assertTrue(res.fallback_applied, modality)
        resolved = resolve_all_six_preferences(
            ui_language="en",
            explanation_language="en",
            voice_language="en",
            subtitle_language="en",
            question_language="en",
            answer_language="en",
            capabilities_by_code=caps,
        )
        self.assertTrue(all(r.effective_language == "en" for r in resolved.values()))
        self.assertTrue(all(not r.fallback_applied for r in resolved.values()))

    def test_ui_bundle_is_english(self) -> None:
        en_bundle = get_ui_localization_bundle("en")
        self.assertEqual(en_bundle["coverage_pct"], 100.0)
        self.assertEqual(en_bundle["fallback_keys"], [])
        hi_bundle = get_ui_localization_bundle("hi")
        self.assertEqual(hi_bundle["effective_language"], "en")
        self.assertEqual(hi_bundle["coverage_pct"], 0.0)


class TestNotationPreservationGuard(unittest.TestCase):
    def test_extracts_and_verifies_latex_si_units_and_chemistry(self) -> None:
        src = (
            "Apply $v^2 = u^2 + 2as$ with $g = 9.8 m/s^2$, Avogadro constant 6.022 × 10^23 mol^-1, "
            "and reaction 2NaOH + H2SO4 -> Na2SO4 + 2H2O."
        )
        extracted = extract_protected_notations(src)
        self.assertIn("$v^2 = u^2 + 2as$", extracted.math_expressions)
        self.assertIn("$g = 9.8 m/s^2$", extracted.math_expressions)
        self.assertIn("6.022 × 10^23", extracted.scientific_notations)
        self.assertIn("H2SO4", extracted.chemical_formulas)
        self.assertIn("Na2SO4", extracted.chemical_formulas)
        self.assertIn("->", extracted.reaction_arrows)

        translated_good = (
            "नियत त्वरण में $v^2 = u^2 + 2as$ और $g = 9.8 m/s^2$ तथा 6.022 × 10^23 mol^-1 "
            "के साथ अभिक्रिया 2NaOH + H2SO4 -> Na2SO4 + 2H2O लागू करें।"
        )
        report_ok = verify_notation_preservation(src, translated_good)
        self.assertTrue(report_ok.all_preserved)
        self.assertEqual(report_ok.math_preservation_score, 100.0)
        self.assertEqual(report_ok.science_notation_score, 100.0)

    def test_detects_corrupted_formula_and_mutated_chemical_formula(self) -> None:
        src = "Velocity obeys $v = u + at$ for H2SO4 at 9.8 m/s^2."
        corrupted = "वेग $v = u - at$ का पालन करता है और H2O 9.8 पर होता है।"
        report = verify_notation_preservation(src, corrupted)
        self.assertFalse(report.math_preserved)
        self.assertFalse(report.science_preserved)
        self.assertFalse(report.all_preserved)
        self.assertIn("$v = u + at$", report.missing_math)
        self.assertIn("H2SO4", report.missing_science)

    def test_token_protection_round_trip(self) -> None:
        src = "Use $$F = ma$$ with 9.8 m/s^2 and 3.0e8 m/s."
        protected, token_map = protect_notations_with_tokens(src)
        self.assertNotIn("$$F = ma$$", protected)
        self.assertGreaterEqual(len(token_map), 2)
        restored = restore_protected_notations(protected, token_map)
        self.assertEqual(restored, src)


if __name__ == "__main__":
    unittest.main()
