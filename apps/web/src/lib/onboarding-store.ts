import type { DatabaseSync } from "node:sqlite";
import type { Pool } from "pg";
import { getAuthDatabaseConnection, getAuthDatabaseMode } from "./auth";
import {
  type OnboardingProfileInput,
  type OnboardingProfileRecord,
  withoutRetiredSubjects,
} from "./onboarding-logic";

declare global {
  var __go4guruOnboardingSchemaReady: Promise<void> | undefined;
}

const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS go4guru_onboarding_profile (
  user_id TEXT PRIMARY KEY,
  guardian_name TEXT NOT NULL,
  guardian_email TEXT NOT NULL,
  guardian_relationship TEXT NOT NULL,
  guardian_consent INTEGER NOT NULL,
  grade_label TEXT NOT NULL,
  board TEXT NOT NULL,
  exams_json TEXT NOT NULL,
  subjects_json TEXT NOT NULL,
  school_name TEXT NOT NULL,
  city TEXT NOT NULL,
  languages_json TEXT NOT NULL,
  primary_language TEXT NOT NULL,
  completed_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
`;

async function ensureOnboardingTable(): Promise<void> {
  if (!globalThis.__go4guruOnboardingSchemaReady) {
    globalThis.__go4guruOnboardingSchemaReady = (async () => {
      const conn = getAuthDatabaseConnection();
      if (getAuthDatabaseMode() === "postgres") {
        await (conn as Pool).query(CREATE_TABLE_SQL);
      } else {
        (conn as DatabaseSync).exec(CREATE_TABLE_SQL);
      }
    })();
  }
  await globalThis.__go4guruOnboardingSchemaReady;
}

interface RawRow {
  user_id: string;
  guardian_name: string;
  guardian_email: string;
  guardian_relationship: string;
  guardian_consent: number | boolean;
  grade_label: string;
  board: string;
  exams_json: string;
  subjects_json: string;
  school_name: string;
  city: string;
  languages_json: string;
  primary_language: string;
  completed_at: string;
  updated_at: string;
}

function safeParseStringArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function mapRow(row: RawRow): OnboardingProfileRecord {
  return {
    userId: row.user_id,
    guardianName: row.guardian_name,
    guardianEmail: row.guardian_email,
    guardianRelationship: row.guardian_relationship,
    guardianConsent: Boolean(row.guardian_consent),
    gradeLabel: row.grade_label,
    board: row.board,
    exams: safeParseStringArray(row.exams_json),
    subjects: withoutRetiredSubjects(safeParseStringArray(row.subjects_json)),
    schoolName: row.school_name,
    city: row.city,
    languages: safeParseStringArray(row.languages_json),
    primaryLanguage: row.primary_language,
    completedAt: row.completed_at,
    updatedAt: row.updated_at,
  };
}

export async function getOnboardingProfile(
  userId: string
): Promise<OnboardingProfileRecord | null> {
  await ensureOnboardingTable();
  const conn = getAuthDatabaseConnection();

  if (getAuthDatabaseMode() === "postgres") {
    const res = await (conn as Pool).query<RawRow>(
      `SELECT * FROM go4guru_onboarding_profile WHERE user_id = $1 LIMIT 1`,
      [userId]
    );
    const row = res.rows[0];
    return row ? mapRow(row) : null;
  }

  const stmt = (conn as DatabaseSync).prepare(
    `SELECT * FROM go4guru_onboarding_profile WHERE user_id = ? LIMIT 1`
  );
  const row = stmt.get(userId) as RawRow | undefined;
  return row ? mapRow(row) : null;
}

export async function saveOnboardingProfile(
  userId: string,
  input: OnboardingProfileInput
): Promise<OnboardingProfileRecord> {
  await ensureOnboardingTable();
  const conn = getAuthDatabaseConnection();
  const now = new Date().toISOString();
  const existing = await getOnboardingProfile(userId);
  const completedAt = existing?.completedAt ?? now;

  const examsJson = JSON.stringify(input.exams);
  const subjectsJson = JSON.stringify(input.subjects);
  const languagesJson = JSON.stringify(input.languages);
  const consentInt = input.guardianConsent ? 1 : 0;

  if (getAuthDatabaseMode() === "postgres") {
    await (conn as Pool).query(
      `INSERT INTO go4guru_onboarding_profile (
        user_id, guardian_name, guardian_email, guardian_relationship,
        guardian_consent, grade_label, board, exams_json, subjects_json,
        school_name, city, languages_json, primary_language, completed_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      ON CONFLICT (user_id) DO UPDATE SET
        guardian_name = EXCLUDED.guardian_name,
        guardian_email = EXCLUDED.guardian_email,
        guardian_relationship = EXCLUDED.guardian_relationship,
        guardian_consent = EXCLUDED.guardian_consent,
        grade_label = EXCLUDED.grade_label,
        board = EXCLUDED.board,
        exams_json = EXCLUDED.exams_json,
        subjects_json = EXCLUDED.subjects_json,
        school_name = EXCLUDED.school_name,
        city = EXCLUDED.city,
        languages_json = EXCLUDED.languages_json,
        primary_language = EXCLUDED.primary_language,
        updated_at = EXCLUDED.updated_at`,
      [
        userId,
        input.guardianName,
        input.guardianEmail,
        input.guardianRelationship,
        consentInt,
        input.gradeLabel,
        input.board,
        examsJson,
        subjectsJson,
        input.schoolName,
        input.city,
        languagesJson,
        input.primaryLanguage,
        completedAt,
        now,
      ]
    );
  } else {
    const stmt = (conn as DatabaseSync).prepare(
      `INSERT INTO go4guru_onboarding_profile (
        user_id, guardian_name, guardian_email, guardian_relationship,
        guardian_consent, grade_label, board, exams_json, subjects_json,
        school_name, city, languages_json, primary_language, completed_at, updated_at
      ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET
        guardian_name = excluded.guardian_name,
        guardian_email = excluded.guardian_email,
        guardian_relationship = excluded.guardian_relationship,
        guardian_consent = excluded.guardian_consent,
        grade_label = excluded.grade_label,
        board = excluded.board,
        exams_json = excluded.exams_json,
        subjects_json = excluded.subjects_json,
        school_name = excluded.school_name,
        city = excluded.city,
        languages_json = excluded.languages_json,
        primary_language = excluded.primary_language,
        updated_at = excluded.updated_at`
    );
    stmt.run(
      userId,
      input.guardianName,
      input.guardianEmail,
      input.guardianRelationship,
      consentInt,
      input.gradeLabel,
      input.board,
      examsJson,
      subjectsJson,
      input.schoolName,
      input.city,
      languagesJson,
      input.primaryLanguage,
      completedAt,
      now
    );
  }

  return {
    ...input,
    userId,
    completedAt,
    updatedAt: now,
  };
}
