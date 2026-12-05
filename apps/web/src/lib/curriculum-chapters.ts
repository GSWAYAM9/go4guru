import type { BookNode, CurriculumTreeResponse } from "@go4guru/contracts";
import {
  findCuratedChapter,
  getCurriculumChaptersForGrade,
  type SyllabusChapter,
} from "./dashboard-logic";

/** "Class 12" → 12. Returns null for labels that are not a school class. */
export function parseGradeNumber(label: string | null | undefined): number | null {
  if (!label) return null;
  const match = /(\d{1,2})/.exec(label);
  if (!match) return null;
  const n = Number(match[1]);
  return n >= 1 && n <= 12 ? n : null;
}

/** Onboarding subject names that differ from the published curriculum's subject names. */
const SUBJECT_ALIASES: Record<string, string> = {
  "social studies": "social science",
  maths: "mathematics",
  math: "mathematics",
};

export function normalizeSubjectName(name: string): string {
  const key = name.trim().toLowerCase();
  return SUBJECT_ALIASES[key] ?? key;
}

export function sameSubject(a: string, b: string): boolean {
  return normalizeSubjectName(a) === normalizeSubjectName(b);
}

/** Subject order used everywhere chapters are listed, so lists never look shuffled. */
const SUBJECT_ORDER = [
  "physics",
  "chemistry",
  "mathematics",
  "biology",
  "science",
  "social science",
];

export function compareSubjects(a: string, b: string): number {
  const ia = SUBJECT_ORDER.indexOf(normalizeSubjectName(a));
  const ib = SUBJECT_ORDER.indexOf(normalizeSubjectName(b));
  const ra = ia === -1 ? SUBJECT_ORDER.length : ia;
  const rb = ib === -1 ? SUBJECT_ORDER.length : ib;
  return ra !== rb ? ra - rb : a.localeCompare(b);
}

/** Books in the order a student meets them: class, subject, then Part 1 before Part 2. */
export function sortBooks(books: ReadonlyArray<BookNode>): BookNode[] {
  return [...books].sort((x, y) => {
    const gx = parseGradeNumber(x.grade_label) ?? 0;
    const gy = parseGradeNumber(y.grade_label) ?? 0;
    if (gx !== gy) return gx - gy;
    const s = compareSubjects(x.subject_name, y.subject_name);
    if (s !== 0) return s;
    return x.title.localeCompare(y.title, undefined, { numeric: true });
  });
}

/** Books of one class and (optionally) one subject, in serial order with chapters sorted. */
export function booksFor(
  tree: CurriculumTreeResponse | null,
  gradeNumber: number | null,
  subject: string | null
): BookNode[] {
  if (!tree) return [];
  return sortBooks(
    tree.books.filter(
      (b) =>
        (gradeNumber === null || parseGradeNumber(b.grade_label) === gradeNumber) &&
        (!subject || sameSubject(b.subject_name, subject))
    )
  ).map((b) => ({
    ...b,
    chapters: [...b.chapters].sort((p, q) => p.sequence_no - q.sequence_no),
  }));
}

/** Subjects that have published books for a class, in the standard order. */
export function subjectsWithBooks(
  tree: CurriculumTreeResponse | null,
  gradeNumber: number | null
): string[] {
  const names = new Set<string>();
  for (const b of booksFor(tree, gradeNumber, null)) names.add(b.subject_name);
  return [...names].sort(compareSubjects);
}

function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Reviewed 1-question checks that belong to a specific NCERT chapter.
 * Keyed by "class|subject|chapter title"; the value is the curated chapter title.
 */
const QUICK_CHECK_FOR_CHAPTER: Record<string, string> = {
  "11|physics|motion in a plane": "Kinematics & Projectile Motion",
  "11|physics|laws of motion": "Laws of Motion & Friction",
  "11|physics|work energy and power": "Work, Energy & Power",
  "12|physics|electric charges and fields": "Electrostatics & Gauss's Law",
  "12|physics|ray optics and optical instruments": "Ray Optics & Optical Instruments",
  "11|chemistry|structure of atom": "Atomic Structure & Quantum Numbers",
  "11|chemistry|chemical bonding and molecular structure":
    "Chemical Bonding & Molecular Geometry",
  "11|chemistry|equilibrium": "Chemical Equilibrium & Le Chatelier",
  "12|chemistry|haloalkanes and haloarenes": "Organic Reaction Mechanisms",
  "11|mathematics|limits and derivatives": "Limits, Continuity & Differentiability",
  "12|mathematics|integrals": "Definite & Indefinite Integrals",
  "12|mathematics|determinants": "Matrices, Determinants & Linear Systems",
  "12|mathematics|vector algebra": "Vectors & 3D Analytical Geometry",
  "11|biology|cell cycle and cell division": "Cell Cycle, Mitosis & Meiosis",
  "12|biology|molecular basis of inheritance": "Molecular Basis of Inheritance",
  "11|biology|neural control and coordination": "Human Physiology: Neural Control",
  "10|mathematics|quadratic equations": "Quadratic Equations & Discriminant",
  "10|mathematics|introduction to trigonometry": "Trigonometric Ratios & Identities",
  "10|mathematics|coordinate geometry": "Coordinate Geometry & Distance Formula",
  "10|mathematics|arithmetic progressions": "Arithmetic Progressions",
  "10|mathematics|circles": "Surface Areas, Volumes & Circles",
  "10|science|chemical reactions and equations": "Chemical Reactions & Balancing Equations",
  "10|science|life processes": "Life Processes: Photosynthesis & Respiration",
  "10|science|electricity": "Electricity: Ohm's Law & Circuits",
  "10|science|light reflection and refraction": "Light: Reflection, Refraction & Lenses",
  "10|science|carbon and its compounds": "Carbon & Its Compounds",
};

export function quickCheckFor(gradeNumber: number, subject: string, chapterTitle: string) {
  const key = `${gradeNumber}|${normalizeSubjectName(subject)}|${normalizeTitle(chapterTitle)}`;
  const curatedTitle = QUICK_CHECK_FOR_CHAPTER[key];
  return curatedTitle ? findCuratedChapter(curatedTitle)?.quickQuestion : undefined;
}

/**
 * The student's chapters for the dashboard: every textbook chapter of their class, subject by
 * subject in serial order. Subjects with no published textbook keep the guided chapter set.
 */
export function buildStudentChapters(
  tree: CurriculumTreeResponse | null,
  gradeLabel: string,
  subjects: ReadonlyArray<string>
): SyllabusChapter[] {
  const gradeNumber = parseGradeNumber(gradeLabel);
  const out: SyllabusChapter[] = [];
  for (const subject of subjects) {
    const books = gradeNumber === null ? [] : booksFor(tree, gradeNumber, subject);
    if (books.length === 0) {
      out.push(...getCurriculumChaptersForGrade(gradeLabel, [subject]));
      continue;
    }
    let serial = 0;
    for (const book of books) {
      const partLabel = books.length > 1 ? book.title.match(/Part \d+/i)?.[0] : undefined;
      for (const ch of book.chapters) {
        serial += 1;
        out.push({
          id: `curriculum-${ch.id}`,
          title: ch.title,
          subject,
          unit: partLabel ? `Chapter ${ch.sequence_no} · ${partLabel}` : `Chapter ${ch.sequence_no}`,
          sequenceNo: serial,
          curriculumChapterId: ch.id,
          curriculumSubjectId: book.subject_id,
          bookTitle: book.title,
          quickQuestion: gradeNumber === null ? undefined : quickCheckFor(gradeNumber, subject, ch.title),
        });
      }
    }
  }
  return out;
}

/** Link to the chapter explorer, opened at a class and subject. */
export function curriculumHref(gradeLabel: string | null | undefined, subject?: string | null): string {
  const qs = new URLSearchParams();
  const n = parseGradeNumber(gradeLabel);
  if (n !== null) qs.set("class", String(n));
  if (subject) qs.set("subject", subject);
  const suffix = qs.toString();
  return suffix ? `/curriculum?${suffix}` : "/curriculum";
}
