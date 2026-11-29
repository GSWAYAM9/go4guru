import assert from "node:assert/strict";
import test from "node:test";
import {
  getRecommendedLabMode,
  getSubjectsForGrade,
  promotePrimaryLanguage,
  toggleLanguageSelection,
  VALID_NAME_ERROR,
  validateCityName,
  validateLettersOnlyName,
  validateOnboardingPayload,
} from "./onboarding-logic";

test("validateLettersOnlyName accepts letters and spaces and rejects numbers or special characters", () => {
  const ok1 = validateLettersOnlyName("  Swayam   Gupta ");
  assert.equal(ok1.valid, true);
  assert.equal(ok1.normalized, "Swayam Gupta");

  const ok2 = validateLettersOnlyName("Aarav Sharma");
  assert.equal(ok2.valid, true);

  const okHindi = validateLettersOnlyName("स्वयं गुप्ता");
  assert.equal(okHindi.valid, true);

  for (const invalid of [
    "",
    "A",
    "Swayam123",
    "John_Doe",
    "Riya@Gupta",
    "Dr. Meera",
    "Alex-Roy",
    "987654",
    "Test!",
  ]) {
    const res = validateLettersOnlyName(invalid);
    assert.equal(res.valid, false, `Expected "${invalid}" to be rejected`);
    assert.equal(res.message, VALID_NAME_ERROR);
  }
});

test("validateCityName accepts real cities and rejects numeric/special garbage", () => {
  assert.equal(validateCityName("New Delhi").valid, true);
  assert.equal(validateCityName("Bengaluru").valid, true);
  assert.equal(validateCityName("Mumbai123").valid, false);
  assert.equal(validateCityName("@Austin!").valid, false);
});

test("getSubjectsForGrade adapts subject choices for Senior Secondary vs Middle School", () => {
  const senior = getSubjectsForGrade("Class 11");
  assert.ok(senior.includes("Physics"));
  assert.ok(senior.includes("Chemistry"));

  const middle = getSubjectsForGrade("Class 7");
  assert.ok(middle.includes("Mathematics"));
  assert.ok(middle.includes("Science"));
});

test("toggleLanguageSelection and promotePrimaryLanguage keep at least one primary language", () => {
  assert.deepEqual(toggleLanguageSelection(["en"], "en"), ["en"]);
  assert.deepEqual(toggleLanguageSelection(["en"], "hi"), ["en", "hi"]);
  assert.deepEqual(toggleLanguageSelection(["en", "hi"], "en"), ["hi"]);
  assert.deepEqual(promotePrimaryLanguage(["en", "hi", "es"], "hi"), [
    "hi",
    "en",
    "es",
  ]);
});

test("getRecommendedLabMode selects geometry for math-only or primary grades and projectile otherwise", () => {
  assert.equal(getRecommendedLabMode("Class 4", ["Science"]), "geometry");
  assert.equal(getRecommendedLabMode("Class 10", ["Mathematics"]), "geometry");
  assert.equal(
    getRecommendedLabMode("Class 11", ["Physics", "Mathematics"]),
    "projectile"
  );
});

test("validateOnboardingPayload validates full payload and rejects invalid guardian names with exact message", () => {
  const invalidRes = validateOnboardingPayload({
    guardianName: "Swayam 99",
    guardianEmail: "parent@example.com",
    guardianRelationship: "Parent",
    guardianConsent: true,
    gradeLabel: "Class 10",
    board: "CBSE",
    exams: ["JEE Main"],
    subjects: ["Mathematics", "Science"],
    schoolName: "Delhi Public School",
    city: "Bengaluru",
    languages: ["en", "hi"],
    primaryLanguage: "en",
  });
  assert.equal(invalidRes.valid, false);
  if (!invalidRes.valid) {
    assert.equal(invalidRes.field, "guardianName");
    assert.equal(invalidRes.message, VALID_NAME_ERROR);
  }

  const validRes = validateOnboardingPayload({
    guardianName: "Swayam Gupta",
    guardianEmail: "parent@example.com",
    guardianRelationship: "Parent",
    guardianConsent: true,
    gradeLabel: "Class 10",
    board: "CBSE",
    exams: ["JEE Main"],
    subjects: ["Mathematics", "Science"],
    schoolName: "Delhi Public School",
    city: "Bengaluru",
    languages: ["en", "hi"],
    primaryLanguage: "en",
  });
  assert.equal(validRes.valid, true);
});
