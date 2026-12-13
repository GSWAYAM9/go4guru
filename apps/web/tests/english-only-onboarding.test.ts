/** Onboarding saves English as the only learning language and drops Hindi as a subject (ADR-038). */
import { describe, expect, it } from "vitest";
import {
  BOARD_OPTIONS,
  GRADE_GROUPS,
  LANGUAGE_OPTIONS,
  RELATIONSHIP_OPTIONS,
  getSubjectsForGrade,
  validateOnboardingPayload,
  withoutRetiredSubjects,
} from "../src/lib/onboarding-logic";

const base = {
  guardianName: "Asha Rao",
  guardianEmail: "asha@example.com",
  guardianRelationship: RELATIONSHIP_OPTIONS[0],
  guardianConsent: true,
  gradeLabel: "Class 10",
  board: BOARD_OPTIONS[0].id,
  exams: [],
  subjects: ["Mathematics", "Hindi"],
  schoolName: "Kendriya Vidyalaya",
  city: "Bengaluru",
};

describe("English-only onboarding", () => {
  it("offers English as the only language", () => {
    expect(LANGUAGE_OPTIONS.map((l) => l.code)).toEqual(["en"]);
  });

  it("stores English even if another language is sent", () => {
    expect(GRADE_GROUPS.flatMap((g) => [...g.grades])).toContain("Class 10");
    const res = validateOnboardingPayload({ ...base, languages: ["hi", "ta"], primaryLanguage: "ta" });
    expect(res.valid).toBe(true);
    if (!res.valid) return;
    expect(res.data.languages).toEqual(["en"]);
    expect(res.data.primaryLanguage).toBe("en");
    expect(res.data.subjects).toEqual(["Mathematics"]);
  });

  it("no longer lists Hindi as a subject, and removes it from saved profiles", () => {
    for (const grade of ["Class 4", "Class 8", "Class 12"]) {
      expect(getSubjectsForGrade(grade)).not.toContain("Hindi");
    }
    expect(withoutRetiredSubjects(["Science", "hindi"])).toEqual(["Science"]);
  });
});
