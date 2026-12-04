import { createRequire } from "node:module";
import path from "node:path";
import { PYQ_TRACK_ORDER } from "@/lib/pyq-tracks";
import { hideFigureHosts } from "@/lib/pyq-figures";
import { currentPyqId } from "@/lib/pyq-ids";
import fs from "node:fs";

const nodeRequire = createRequire(import.meta.url);
let DatabaseSync: any = null;
try {
  DatabaseSync = nodeRequire("node:sqlite")?.DatabaseSync;
} catch {
  // Fallback if environment doesn't have node:sqlite
}

export interface PyqQuestion {
  id: string;
  exam_track: string;
  exam_track_label: string;
  category: string;
  grade: string;
  subject: string;
  subject_code?: string;
  chapter: string;
  topic?: string;
  question_type: string;
  marks: number;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  skill?: string;
  question_text: string;
  option_a?: string;
  option_b?: string;
  option_c?: string;
  option_d?: string;
  options: string[];
  correct_answer?: string;
  detailed_solution?: string;
  source_paper?: string;
  exam_year?: string;
  has_variants: boolean;
  variant_count: number;
  variants: Array<{
    variant_id: string;
    variant_number: number;
    variation_key: string;
    variant_question: string;
    variant_answer: string;
  }>;
}

export interface PyqTrackOverview {
  trackKey: string;
  trackLabel: string;
  totalQuestions: number;
  subjects: Array<{ name: string; count: number }>;
  chapters: Array<{ name: string; count: number }>;
  years: Array<{ year: string; count: number }>;
}

export interface PyqOverviewResponse {
  totalQuestions: number;
  totalVariants: number;
  tracks: PyqTrackOverview[];
  allSubjects: string[];
  allYears: string[];
}

export interface PyqQueryParams {
  track?: string;
  subject?: string;
  chapter?: string;
  difficulty?: string;
  questionType?: string;
  year?: string;
  search?: string;
  hasVariantsOnly?: boolean;
  page?: number;
  limit?: number;
}

export interface PyqQueryResponse {
  questions: PyqQuestion[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

let dbInstance: any | null = null;

function getDb(): any | null {
  if (dbInstance) return dbInstance;
  if (!DatabaseSync) return null;

  const candidates = [
    path.join(process.cwd(), "data", "pyq_master.db"),
    path.join(process.cwd(), "apps", "web", "data", "pyq_master.db"),
    path.join(process.cwd(), "..", "apps", "web", "data", "pyq_master.db"),
  ];

  let resolvedPath = "";
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      resolvedPath = p;
      break;
    }
  }

  if (!resolvedPath) {
    console.warn("[pyq-db] Warning: pyq_master.db not found in candidates:", candidates);
    return null;
  }

  try {
    dbInstance = new DatabaseSync(resolvedPath, { readOnly: true });
    return dbInstance;
  } catch (err) {
    console.error("[pyq-db] Failed to open SQLite database:", err);
    return null;
  }
}

// Fields sent to the browser are listed explicitly: internal columns such as
// source_provider (licence provenance) are never returned. Figure URLs are rewritten to
// go4guru's own /api/pyq/figure route (see pyq-figures.ts).
function mapRowToQuestion(r: any): PyqQuestion {
  let options: string[] = [];
  if (r.options_json) {
    try {
      options = JSON.parse(r.options_json);
    } catch {
      options = [];
    }
  } else {
    const list = [r.option_a, r.option_b, r.option_c, r.option_d].filter(Boolean);
    if (list.length > 0) {
      options = list;
    }
  }

  options = options.map((o) => hideFigureHosts(String(o)));

  let variants: any[] = [];
  if (r.variants_json) {
    try {
      variants = JSON.parse(r.variants_json);
    } catch {
      variants = [];
    }
  }
  variants = variants.map((v) => ({
    ...v,
    variant_question: hideFigureHosts(v?.variant_question),
    variant_answer: hideFigureHosts(v?.variant_answer),
  }));

  return {
    id: String(r.id),
    exam_track: String(r.exam_track),
    exam_track_label: String(r.exam_track_label),
    category: String(r.category),
    grade: String(r.grade),
    subject: String(r.subject),
    subject_code: r.subject_code ? String(r.subject_code) : undefined,
    chapter: String(r.chapter),
    topic: r.topic ? String(r.topic) : undefined,
    question_type: String(r.question_type || "MCQ"),
    marks: Number(r.marks || 1),
    difficulty: (r.difficulty as any) || "MEDIUM",
    skill: r.skill ? String(r.skill) : undefined,
    question_text: hideFigureHosts(String(r.question_text || "")),
    option_a: r.option_a ? hideFigureHosts(String(r.option_a)) : undefined,
    option_b: r.option_b ? hideFigureHosts(String(r.option_b)) : undefined,
    option_c: r.option_c ? hideFigureHosts(String(r.option_c)) : undefined,
    option_d: r.option_d ? hideFigureHosts(String(r.option_d)) : undefined,
    options,
    correct_answer: r.correct_answer ? hideFigureHosts(String(r.correct_answer)) : undefined,
    detailed_solution: r.detailed_solution ? hideFigureHosts(String(r.detailed_solution)) : undefined,
    source_paper: r.source_paper ? String(r.source_paper) : undefined,
    exam_year: r.exam_year ? String(r.exam_year) : undefined,
    has_variants: Boolean(r.has_variants),
    variant_count: Number(r.variant_count || 0),
    variants,
  };
}

export function getPyqOverview(): PyqOverviewResponse {
  const db = getDb();
  if (!db) {
    return {
      totalQuestions: 0,
      totalVariants: 0,
      tracks: [],
      allSubjects: [],
      allYears: [],
    };
  }

  try {
    const totRow: any = db.prepare("SELECT COUNT(*) AS total FROM questions").get();
    const varRow: any = db.prepare("SELECT COUNT(*) AS total FROM question_variants").get();

    const summaryRows: any[] = db.prepare("SELECT * FROM pyq_summary ORDER BY track_key").all();
    const tracks: PyqTrackOverview[] = summaryRows.map((sr) => ({
      trackKey: sr.track_key,
      trackLabel: sr.track_label,
      totalQuestions: sr.total_questions,
      subjects: JSON.parse(sr.subjects_json || "[]"),
      chapters: JSON.parse(sr.chapters_json || "[]"),
      years: JSON.parse(sr.years_json || "[]"),
    }));

    const subjectRows: any[] = db.prepare("SELECT DISTINCT subject FROM questions WHERE subject != '' ORDER BY subject").all();
    const yearRows: any[] = db.prepare("SELECT DISTINCT exam_year FROM questions WHERE exam_year != '' ORDER BY exam_year DESC").all();

    return {
      totalQuestions: totRow?.total || 0,
      totalVariants: varRow?.total || 0,
      tracks,
      allSubjects: subjectRows.map((r) => r.subject),
      allYears: yearRows.map((r) => r.exam_year),
    };
  } catch (err) {
    console.error("[pyq-db] Error getting overview:", err);
    return {
      totalQuestions: 0,
      totalVariants: 0,
      tracks: [],
      allSubjects: [],
      allYears: [],
    };
  }
}

export function queryPyqQuestions(params: PyqQueryParams): PyqQueryResponse {
  const db = getDb();
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(1, params.limit || 20));
  const offset = (page - 1) * limit;

  if (!db) {
    return {
      questions: [],
      total: 0,
      page,
      limit,
      totalPages: 0,
    };
  }

  const conditions: string[] = [];
  const args: any[] = [];

  if (params.track && params.track !== "all") {
    conditions.push("exam_track = ?");
    args.push(params.track);
  }

  if (params.subject && params.subject !== "all") {
    conditions.push("subject = ?");
    args.push(params.subject);
  }

  if (params.chapter && params.chapter !== "all") {
    conditions.push("LOWER(TRIM(chapter)) = LOWER(TRIM(?))");
    args.push(params.chapter);
  }

  if (params.difficulty && params.difficulty !== "all") {
    conditions.push("difficulty = ?");
    args.push(params.difficulty.toUpperCase());
  }

  if (params.questionType && params.questionType !== "all") {
    conditions.push("question_type = ?");
    args.push(params.questionType);
  }

  if (params.year && params.year !== "all") {
    conditions.push("exam_year = ?");
    args.push(params.year);
  }

  if (params.hasVariantsOnly) {
    conditions.push("has_variants = 1");
  }

  if (params.search && params.search.trim()) {
    conditions.push("(question_text LIKE ? OR chapter LIKE ? OR topic LIKE ? OR source_paper LIKE ?)");
    const pattern = `%${params.search.trim()}%`;
    args.push(pattern, pattern, pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  try {
    const countSql = `SELECT COUNT(*) AS total FROM questions ${whereClause}`;
    const countRow: any = db.prepare(countSql).get(...args);
    const total = countRow?.total || 0;

    const dataSql = `SELECT * FROM questions ${whereClause} ORDER BY rowid ASC LIMIT ? OFFSET ?`;
    const rows: any[] = db.prepare(dataSql).all(...args, limit, offset);

    const questions = rows.map(mapRowToQuestion);
    const totalPages = Math.ceil(total / limit);

    return {
      questions,
      total,
      page,
      limit,
      totalPages,
    };
  } catch (err) {
    console.error("[pyq-db] Error querying questions:", err);
    return {
      questions: [],
      total: 0,
      page,
      limit,
      totalPages: 0,
    };
  }
}

export function getPyqQuestionById(id: string): PyqQuestion | null {
  const db = getDb();
  if (!db || !id) return null;
  id = currentPyqId(id);

  try {
    const row: any = db.prepare("SELECT * FROM questions WHERE id = ?").get(id);
    if (!row) return null;
    const q = mapRowToQuestion(row);

    // If variants exist in question_variants table, load them
    if (q.has_variants && q.variants.length === 0) {
      const vRows: any[] = db.prepare("SELECT * FROM question_variants WHERE parent_question_id = ? ORDER BY variant_number ASC").all(id);
      q.variants = vRows.map((vr) => ({
        variant_id: vr.variant_id,
        variant_number: vr.variant_number,
        variation_key: vr.variation_key,
        variant_question: hideFigureHosts(vr.variant_question),
        variant_answer: hideFigureHosts(vr.variant_answer),
      }));
    }

    return q;
  } catch (err) {
    console.error("[pyq-db] Error getting question by id:", err);
    return null;
  }
}

const TRACK_ORDER = PYQ_TRACK_ORDER;

function trackRank(track: string): number {
  const i = TRACK_ORDER.indexOf(track);
  return i < 0 ? TRACK_ORDER.length : i;
}

/** Chapter labels the import used for questions it could not place in a real chapter. */
const UNTAGGED_CHAPTER = /^(curriculum focus|official curriculum chapter|core medical curriculum|aiims core curriculum|(physics|chemistry|mathematics|biology) core|mixed chapters.*)$/i;

export function isUntaggedChapter(name: string): boolean {
  return !name.trim() || UNTAGGED_CHAPTER.test(name.trim());
}

type FacetRow = Record<string, string | number | null>;

export interface PyqFacetChapter {
  track: string;
  trackLabel: string;
  subject: string;
  name: string;
  count: number;
  untagged: boolean;
}

export interface PyqFacetsResponse {
  subjects: Array<{ name: string; count: number }>;
  chapters: PyqFacetChapter[];
  years: Array<{ year: string; count: number }>;
  questionTypes: Array<{ name: string; count: number }>;
}

/**
 * Filter options for the current track and subject, so the chapter list only offers
 * chapters that exist for the chosen subject (and the counts match what the list returns).
 */
export function getPyqFacets(params: { track?: string; subject?: string }): PyqFacetsResponse {
  const empty: PyqFacetsResponse = { subjects: [], chapters: [], years: [], questionTypes: [] };
  const db = getDb();
  if (!db) return empty;

  const trackWhere: string[] = [];
  const trackArgs: string[] = [];
  if (params.track && params.track !== "all") {
    trackWhere.push("exam_track = ?");
    trackArgs.push(params.track);
  }
  const scopedWhere = [...trackWhere];
  const scopedArgs = [...trackArgs];
  if (params.subject && params.subject !== "all") {
    scopedWhere.push("subject = ?");
    scopedArgs.push(params.subject);
  }
  const where = (parts: string[]) => (parts.length ? `WHERE ${parts.join(" AND ")}` : "");

  try {
    const subjects: FacetRow[] = db
      .prepare(
        `SELECT subject AS name, COUNT(*) AS count FROM questions ${where([...trackWhere, "subject != ''"])}
         GROUP BY subject ORDER BY count DESC`
      )
      .all(...trackArgs);
    const chapters: FacetRow[] = db
      .prepare(
        `SELECT exam_track AS track, MIN(exam_track_label) AS trackLabel, subject,
                MIN(chapter) AS name, COUNT(*) AS count
         FROM questions ${where(scopedWhere)}
         GROUP BY exam_track, subject, LOWER(TRIM(chapter))`
      )
      .all(...scopedArgs);
    const years: FacetRow[] = db
      .prepare(
        `SELECT exam_year AS year, COUNT(*) AS count FROM questions ${where([...scopedWhere, "exam_year != ''"])}
         GROUP BY exam_year ORDER BY exam_year DESC`
      )
      .all(...scopedArgs);
    const questionTypes: FacetRow[] = db
      .prepare(
        `SELECT question_type AS name, COUNT(*) AS count FROM questions ${where(scopedWhere)}
         GROUP BY question_type ORDER BY count DESC`
      )
      .all(...scopedArgs);

    return {
      subjects: subjects.map((s) => ({ name: String(s.name), count: Number(s.count) })),
      chapters: chapters
        .map((c) => ({
          track: String(c.track),
          trackLabel: String(c.trackLabel),
          subject: String(c.subject),
          name: String(c.name),
          count: Number(c.count),
          untagged: isUntaggedChapter(String(c.name)),
        }))
        .sort(
          (a, b) =>
            trackRank(a.track) - trackRank(b.track) ||
            a.subject.localeCompare(b.subject) ||
            Number(a.untagged) - Number(b.untagged) ||
            a.name.localeCompare(b.name, "en", { sensitivity: "base" })
        ),
      years: years.map((y) => ({ year: String(y.year), count: Number(y.count) })),
      questionTypes: questionTypes
        .filter((t) => t.name)
        .map((t) => ({ name: String(t.name), count: Number(t.count) })),
    };
  } catch (err) {
    console.error("[pyq-db] Error getting facets:", err);
    return empty;
  }
}
