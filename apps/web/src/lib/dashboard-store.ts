import type { DatabaseSync } from "node:sqlite";
import type { Pool } from "pg";
import { getAuthDatabaseConnection, getAuthDatabaseMode } from "./auth";
import {
  createDefaultPersistedState,
  type PersistedDashboardState,
} from "./dashboard-logic";

declare global {
  var __go4guruDashboardSchemaReady: Promise<void> | undefined;
}

const CREATE_DASHBOARD_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS go4guru_dashboard_state (
    user_id TEXT PRIMARY KEY,
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`;

async function ensureDashboardTable(): Promise<void> {
  if (!globalThis.__go4guruDashboardSchemaReady) {
    globalThis.__go4guruDashboardSchemaReady = (async () => {
      const conn = getAuthDatabaseConnection();
      if (getAuthDatabaseMode() === "postgres") {
        await (conn as Pool).query(CREATE_DASHBOARD_TABLE_SQL);
      } else {
        (conn as DatabaseSync).exec(CREATE_DASHBOARD_TABLE_SQL);
      }
    })().catch((err) => {
      globalThis.__go4guruDashboardSchemaReady = undefined;
      throw err;
    });
  }
  await globalThis.__go4guruDashboardSchemaReady;
}

function sanitizePersistedState(
  raw: Partial<PersistedDashboardState> | null | undefined
): PersistedDashboardState {
  const base = createDefaultPersistedState();
  if (!raw || typeof raw !== "object") return base;

  const activeMode =
    raw.activeMode === "daily" ||
    raw.activeMode === "exam" ||
    raw.activeMode === "skills"
      ? raw.activeMode
      : "daily";

  const completedTaskIds = Array.isArray(raw.completedTaskIds)
    ? raw.completedTaskIds.map(String).slice(0, 100)
    : [];

  const chapterMastery: PersistedDashboardState["chapterMastery"] = {};
  if (raw.chapterMastery && typeof raw.chapterMastery === "object") {
    for (const [k, v] of Object.entries(raw.chapterMastery)) {
      if (
        v === "not_started" ||
        v === "familiar" ||
        v === "proficient" ||
        v === "mastered"
      ) {
        chapterMastery[k] = v;
      }
    }
  }

  const weeklyGoalDrills: Record<string, number> = {};
  if (raw.weeklyGoalDrills && typeof raw.weeklyGoalDrills === "object") {
    for (const [k, v] of Object.entries(raw.weeklyGoalDrills)) {
      const num = Number(v);
      if (Number.isFinite(num) && num >= 0 && num <= 20) {
        weeklyGoalDrills[k] = Math.floor(num);
      }
    }
  }

  const schoolLessons = Array.isArray(raw.schoolLessons)
    ? raw.schoolLessons
        .filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.topic === "string" &&
            item.topic.trim().length > 0
        )
        .slice(0, 12)
        .map((item) => ({
          id: String(item.id).slice(0, 80),
          topic: String(item.topic).trim().slice(0, 100),
          subject: String(item.subject || "General").slice(0, 50),
          loggedAt: String(item.loggedAt || new Date().toISOString()),
        }))
    : [];

  const selectedExams = Array.isArray(raw.selectedExams)
    ? raw.selectedExams
        .map((item) => String(item).trim())
        .filter((item) => item.length > 0 && item.length <= 60)
        .slice(0, 10)
    : [];

  return {
    activeMode,
    examPlannerDismissed: Boolean(raw.examPlannerDismissed),
    completedTaskIds,
    chapterMastery,
    weeklyGoalDrills,
    schoolLessons,
    reviewCardsDoneToday: Math.max(
      0,
      Math.min(100, Number(raw.reviewCardsDoneToday) || 0)
    ),
    streakDays: Math.max(1, Math.min(3650, Number(raw.streakDays) || 1)),
    selectedExams,
  };
}

export async function getDashboardState(
  userId: string
): Promise<PersistedDashboardState> {
  await ensureDashboardTable();
  const conn = getAuthDatabaseConnection();
  if (getAuthDatabaseMode() === "postgres") {
    const res = await (conn as Pool).query<{ state_json: string }>(
      "SELECT state_json FROM go4guru_dashboard_state WHERE user_id = $1 LIMIT 1",
      [userId]
    );
    const raw = res.rows[0]?.state_json;
    if (!raw) return createDefaultPersistedState();
    try {
      return sanitizePersistedState(
        JSON.parse(raw) as Partial<PersistedDashboardState>
      );
    } catch {
      return createDefaultPersistedState();
    }
  }

  const row = (conn as DatabaseSync)
    .prepare(
      "SELECT state_json FROM go4guru_dashboard_state WHERE user_id = ? LIMIT 1"
    )
    .get(userId) as { state_json?: string } | undefined;

  if (!row?.state_json) return createDefaultPersistedState();
  try {
    return sanitizePersistedState(
      JSON.parse(row.state_json) as Partial<PersistedDashboardState>
    );
  } catch {
    return createDefaultPersistedState();
  }
}

export async function saveDashboardState(
  userId: string,
  incoming: Partial<PersistedDashboardState>
): Promise<PersistedDashboardState> {
  await ensureDashboardTable();
  const conn = getAuthDatabaseConnection();
  const clean = sanitizePersistedState(incoming);
  const serialized = JSON.stringify(clean);
  const now = new Date().toISOString();

  if (getAuthDatabaseMode() === "postgres") {
    await (conn as Pool).query(
      `INSERT INTO go4guru_dashboard_state (user_id, state_json, updated_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET
         state_json = EXCLUDED.state_json,
         updated_at = EXCLUDED.updated_at`,
      [userId, serialized, now]
    );
  } else {
    (conn as DatabaseSync)
      .prepare(
        `INSERT INTO go4guru_dashboard_state (user_id, state_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           state_json = excluded.state_json,
           updated_at = excluded.updated_at`
      )
      .run(userId, serialized, now);
  }

  return clean;
}
