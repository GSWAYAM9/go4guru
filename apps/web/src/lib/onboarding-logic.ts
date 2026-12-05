export const VALID_NAME_ERROR =
  "Please enter a valid name (letters only, no numbers or special characters).";

export interface ValidationResult {
  valid: boolean;
  normalized: string;
  message: string | null;
}

export interface OnboardingProfileInput {
  guardianName: string;
  guardianEmail: string;
  guardianRelationship: string;
  guardianConsent: boolean;
  gradeLabel: string;
  board: string;
  exams: string[];
  subjects: string[];
  schoolName: string;
  city: string;
  languages: string[];
  primaryLanguage: string;
}

export interface OnboardingProfileRecord extends OnboardingProfileInput {
  userId: string;
  completedAt: string;
  updatedAt: string;
}

export const GRADE_GROUPS = [
  {
    stage: "Primary",
    grades: ["Class 3", "Class 4", "Class 5"],
  },
  {
    stage: "Middle School",
    grades: ["Class 6", "Class 7", "Class 8"],
  },
  {
    stage: "Secondary",
    grades: ["Class 9", "Class 10"],
  },
  {
    stage: "Senior Secondary",
    grades: ["Class 11", "Class 12"],
  },
] as const;

export const BOARD_OPTIONS = [
  {
    id: "CBSE",
    title: "CBSE",
    subtitle: "NCERT-aligned Indian national curriculum",
  },
  {
    id: "ICSE / ISC",
    title: "ICSE / ISC",
    subtitle: "CISCE framework for Classes 3–12",
  },
  {
    id: "IB / IGCSE",
    title: "IB / IGCSE",
    subtitle: "Cambridge & International Baccalaureate",
  },
  {
    id: "US Common Core / AP",
    title: "US Common Core / AP",
    subtitle: "United States K–12 & Advanced Placement",
  },
  {
    id: "State Board",
    title: "State Board",
    subtitle: "Regional Indian state syllabi",
  },
] as const;

export const EXAM_OPTIONS = [
  {
    id: "JEE Main",
    title: "JEE Main",
    subtitle: "Engineering entrance for NITs, IIITs & CFTIs",
  },
  {
    id: "JEE Advanced",
    title: "JEE Advanced",
    subtitle: "IIT entrance track following JEE Main",
  },
  {
    id: "NEET UG",
    title: "NEET UG",
    subtitle: "National medical & dental entrance",
  },
  {
    id: "SAT / ACT",
    title: "SAT / ACT",
    subtitle: "US & global undergraduate admissions",
  },
  {
    id: "AP & Honors",
    title: "AP & Honors",
    subtitle: "College Board AP STEM & Humanities",
  },
  {
    id: "Olympiads",
    title: "Olympiads",
    subtitle: "IMO, NSO, AMC & International STEM Bowls",
  },
  {
    id: "School Exams Only",
    title: "School Exams Only",
    subtitle: "Focus purely on school classes & board scores",
  },
] as const;

export const RELATIONSHIP_OPTIONS = [
  "Parent",
  "Mother",
  "Father",
  "Legal Guardian",
  "Family Member",
  "Self (18+ Learner)",
] as const;

export const LANGUAGE_OPTIONS = [
  {
    code: "en",
    title: "English",
    subtitle: "Live whiteboard, voice & explanations in English",
  },
  {
    code: "hi",
    title: "हिन्दी · Hindi",
    subtitle: "Speak in Hindi or Hinglish; keep formulas & board in English",
  },
  {
    code: "ta",
    title: "தமிழ் · Tamil",
    subtitle: "Explain concepts in Tamil with English STEM terminology",
  },
  {
    code: "es",
    title: "Español · Spanish",
    subtitle: "Interactive whiteboard and voice tutoring in Spanish",
  },
  {
    code: "fr",
    title: "Français · French",
    subtitle: "Interactive whiteboard and voice tutoring in French",
  },
] as const;

/**
 * Validates that a human name contains letters and internal spaces only
 * (supports Latin & Devanagari letters; rejects numbers and special characters).
 */
export function validateLettersOnlyName(raw: string): ValidationResult {
  const normalized = raw.trim().replace(/\s+/g, " ");
  if (!normalized || normalized.length < 2 || normalized.length > 80) {
    return {
      valid: false,
      normalized,
      message: VALID_NAME_ERROR,
    };
  }
  const lettersOnlyPattern =
    /^[A-Za-z\u00C0-\u024F\u0900-\u097F]+(?:\s+[A-Za-z\u00C0-\u024F\u0900-\u097F]+)*$/;
  if (!lettersOnlyPattern.test(normalized)) {
    return {
      valid: false,
      normalized,
      message: VALID_NAME_ERROR,
    };
  }
  return {
    valid: true,
    normalized,
    message: null,
  };
}

export function validateEmailAddress(raw: string): ValidationResult {
  const normalized = raw.trim().toLowerCase();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!emailPattern.test(normalized)) {
    return {
      valid: false,
      normalized,
      message: "Please enter a valid email address.",
    };
  }
  return { valid: true, normalized, message: null };
}

export function validateSchoolName(raw: string): ValidationResult {
  const normalized = raw.trim().replace(/\s+/g, " ");
  if (normalized.length < 2 || normalized.length > 120) {
    return {
      valid: false,
      normalized,
      message: 'Please enter your school name or "Homeschool".',
    };
  }
  return { valid: true, normalized, message: null };
}

export function validateCityName(raw: string): ValidationResult {
  const normalized = raw.trim().replace(/\s+/g, " ");
  const cityPattern =
    /^[A-Za-z\u00C0-\u024F\u0900-\u097F]+(?:[\s,-]+[A-Za-z\u00C0-\u024F\u0900-\u097F]+)*$/;
  if (normalized.length < 2 || normalized.length > 80 || !cityPattern.test(normalized)) {
    return {
      valid: false,
      normalized,
      message: "Please enter a valid city name (letters only).",
    };
  }
  return { valid: true, normalized, message: null };
}

/** Subjects no longer offered; dropped from saved profiles when they are read or saved. */
export const RETIRED_SUBJECTS: ReadonlyArray<string> = ["Computer Science"];

export function withoutRetiredSubjects(subjects: ReadonlyArray<string>): string[] {
  return subjects.filter(
    (s) => !RETIRED_SUBJECTS.some((r) => r.toLowerCase() === s.trim().toLowerCase())
  );
}

export function getSubjectsForGrade(gradeLabel: string): string[] {
  if (gradeLabel === "Class 11" || gradeLabel === "Class 12") {
    return [
      "Physics",
      "Chemistry",
      "Mathematics",
      "Biology",
      "English",
      "Economics",
    ];
  }
  if (
    gradeLabel === "Class 3" ||
    gradeLabel === "Class 4" ||
    gradeLabel === "Class 5"
  ) {
    return [
      "Mathematics",
      "Science",
      "English",
      "Social Studies",
      "Hindi",
      "Logic & Puzzles",
    ];
  }
  return [
    "Mathematics",
    "Science",
    "English",
    "Social Science",
    "Hindi",
    "Coding & Robotics",
  ];
}

export function toggleLanguageSelection(
  current: ReadonlyArray<string>,
  code: string
): string[] {
  if (current.includes(code)) {
    if (current.length === 1) {
      return [...current];
    }
    return current.filter((item) => item !== code);
  }
  return [...current, code];
}

export function promotePrimaryLanguage(
  current: ReadonlyArray<string>,
  code: string
): string[] {
  const rest = current.filter((item) => item !== code);
  return [code, ...rest];
}

export function getRecommendedLabMode(
  gradeLabel: string,
  subjects: ReadonlyArray<string>
): "projectile" | "geometry" {
  const hasMathOnly =
    subjects.includes("Mathematics") &&
    !subjects.includes("Physics") &&
    !subjects.includes("Science");
  if (hasMathOnly) return "geometry";
  if (gradeLabel === "Class 3" || gradeLabel === "Class 4" || gradeLabel === "Class 5") {
    return "geometry";
  }
  return "projectile";
}

export function validateOnboardingPayload(
  raw: Partial<OnboardingProfileInput>
): { valid: true; data: OnboardingProfileInput } | { valid: false; field: string; message: string } {
  const nameCheck = validateLettersOnlyName(String(raw.guardianName ?? ""));
  if (!nameCheck.valid) {
    return {
      valid: false,
      field: "guardianName",
      message: nameCheck.message ?? VALID_NAME_ERROR,
    };
  }

  const emailCheck = validateEmailAddress(String(raw.guardianEmail ?? ""));
  if (!emailCheck.valid) {
    return {
      valid: false,
      field: "guardianEmail",
      message: emailCheck.message ?? "Please enter a valid email address.",
    };
  }

  const relationship = String(raw.guardianRelationship ?? "").trim();
  if (!relationship) {
    return {
      valid: false,
      field: "guardianRelationship",
      message: "Please choose your relationship to the learner.",
    };
  }

  if (!raw.guardianConsent) {
    return {
      valid: false,
      field: "guardianConsent",
      message: "Guardian consent confirmation is required to continue.",
    };
  }

  const allGrades: string[] = GRADE_GROUPS.flatMap((g) => [...g.grades]);
  const gradeLabel = String(raw.gradeLabel ?? "").trim();
  if (!allGrades.includes(gradeLabel)) {
    return {
      valid: false,
      field: "gradeLabel",
      message: "Please select a class between Class 3 and Class 12.",
    };
  }

  const board = String(raw.board ?? "").trim();
  const validBoards = new Set<string>(BOARD_OPTIONS.map((b) => b.id));
  if (!validBoards.has(board)) {
    return {
      valid: false,
      field: "board",
      message: "Please select your school board or curriculum.",
    };
  }

  const exams = Array.isArray(raw.exams)
    ? raw.exams.map((item) => String(item).trim()).filter(Boolean)
    : [];

  const subjects = withoutRetiredSubjects(
    Array.isArray(raw.subjects)
      ? raw.subjects.map((item) => String(item).trim()).filter(Boolean)
      : []
  );
  if (subjects.length === 0) {
    return {
      valid: false,
      field: "subjects",
      message: "Please pick at least one subject.",
    };
  }

  const schoolCheck = validateSchoolName(String(raw.schoolName ?? ""));
  if (!schoolCheck.valid) {
    return {
      valid: false,
      field: "schoolName",
      message: schoolCheck.message ?? "Please enter your school name.",
    };
  }

  const cityCheck = validateCityName(String(raw.city ?? ""));
  if (!cityCheck.valid) {
    return {
      valid: false,
      field: "city",
      message: cityCheck.message ?? "Please enter a valid city name.",
    };
  }

  const validLangCodes = new Set<string>(LANGUAGE_OPTIONS.map((l) => l.code));
  const languages = Array.isArray(raw.languages)
    ? raw.languages
        .map((item) => String(item).trim())
        .filter((code) => validLangCodes.has(code))
    : [];
  if (languages.length === 0) {
    return {
      valid: false,
      field: "languages",
      message: "Please pick at least one learning language.",
    };
  }

  const primaryLanguage =
    raw.primaryLanguage && languages.includes(raw.primaryLanguage)
      ? raw.primaryLanguage
      : languages[0];

  return {
    valid: true,
    data: {
      guardianName: nameCheck.normalized,
      guardianEmail: emailCheck.normalized,
      guardianRelationship: relationship,
      guardianConsent: true,
      gradeLabel,
      board,
      exams,
      subjects,
      schoolName: schoolCheck.normalized,
      city: cityCheck.normalized,
      languages,
      primaryLanguage,
    },
  };
}
