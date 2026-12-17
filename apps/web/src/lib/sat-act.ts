/**
 * SAT and ACT as learning tracks (ADR-040): the whiteboard classroom, AI Tutor and Homework AI.
 *
 * Section names follow the current tests: the digital SAT has Reading and Writing plus Math;
 * the ACT has English, Mathematics and Reading, with Science as an optional section.
 */

export type SatActExam = "SAT" | "ACT";

export const SAT_ACT_EXAMS: readonly SatActExam[] = ["SAT", "ACT"];

export const SAT_ACT_SUBJECTS: Record<SatActExam, readonly string[]> = {
  SAT: ["Mathematics", "Reading and Writing"],
  ACT: ["Mathematics", "English", "Reading", "Science"],
};

/** Every subject a SAT or ACT student can pick, without duplicates. */
export const ALL_SAT_ACT_SUBJECTS: readonly string[] = Array.from(
  new Set([...SAT_ACT_SUBJECTS.SAT, ...SAT_ACT_SUBJECTS.ACT])
);

export function asSatActExam(value: string | null | undefined): SatActExam | null {
  const v = (value ?? "").trim().toUpperCase();
  return v === "SAT" || v === "ACT" ? v : null;
}

/** True when a class/exam label or curriculum names the SAT or ACT (e.g. "SAT", "ACT · College Board"). */
export function isSatActTrack(...labels: Array<string | null | undefined>): boolean {
  return labels.some((l) => /\b(SAT|ACT)\b/.test(l ?? ""));
}

export function satActExamFromLabels(
  ...labels: Array<string | null | undefined>
): SatActExam | null {
  for (const l of labels) {
    const m = /\b(SAT|ACT)\b/.exec(l ?? "");
    if (m) return m[1] as SatActExam;
  }
  return null;
}

export interface SatActStarter {
  topic: string;
  subject: string;
  badge: string;
}

export const SAT_ACT_STARTER_TOPICS: Record<SatActExam, readonly SatActStarter[]> = {
  SAT: [
    { topic: "Linear equations and systems", subject: "Mathematics", badge: "SAT Math" },
    { topic: "Quadratic and exponential functions", subject: "Mathematics", badge: "SAT Math" },
    { topic: "Percentages, ratios and rates", subject: "Mathematics", badge: "SAT Math" },
    { topic: "Words in context", subject: "Reading and Writing", badge: "SAT R&W" },
    { topic: "Command of evidence", subject: "Reading and Writing", badge: "SAT R&W" },
    { topic: "Transitions and rhetorical synthesis", subject: "Reading and Writing", badge: "SAT R&W" },
  ],
  ACT: [
    { topic: "Punctuation: commas, semicolons and colons", subject: "English", badge: "ACT English" },
    { topic: "Functions and their graphs", subject: "Mathematics", badge: "ACT Math" },
    { topic: "Right-triangle trigonometry", subject: "Mathematics", badge: "ACT Math" },
    { topic: "Main idea and author's purpose", subject: "Reading", badge: "ACT Reading" },
    { topic: "Reading graphs and data tables", subject: "Science", badge: "ACT Science" },
    { topic: "Evaluating experiments and models", subject: "Science", badge: "ACT Science" },
  ],
};

/** Lesson and tutor guidance for a SAT or ACT learner. Kept free of counts and timings that change. */
export function satActGuideline(exam: SatActExam, subject?: string): string {
  const sections =
    exam === "SAT"
      ? "the digital SAT (Reading and Writing, and Math; a calculator is allowed on all of Math)"
      : "the ACT (English, Mathematics, Reading, and the optional Science section)";
  const subjectNote = subject ? ` Focus on the ${subject} section.` : "";
  return (
    `DIFFICULTY: ${exam} COLLEGE ADMISSION TEST. The student is preparing for ${sections}.${subjectNote} ` +
    "Teach the underlying skill clearly, then show how it appears in test-style questions: typical " +
    "question wording, how to eliminate wrong choices, time-saving strategies and common traps. " +
    "Use American English spelling and standard US notation (e.g. decimal points, inches, dollars) " +
    "where the test does. Never claim to quote or reproduce real College Board or ACT questions; " +
    "every example must be original."
  );
}
