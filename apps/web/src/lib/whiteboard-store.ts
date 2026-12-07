import type { DatabaseSync } from "node:sqlite";
import type { Pool } from "pg";
import { isValidWhiteboardAction } from "@go4guru/whiteboard-schema";
import { getAuthDatabaseConnection, getAuthDatabaseMode } from "./auth";
import {
  createDefaultWhiteboardState,
  DEFAULT_WHITEBOARD_PREFERENCES,
  SPEECH_INPUT_LANGUAGES,
  TEACHING_LANGUAGES,
  VOICE_PERSONAS,
  type LessonNoteEntry,
  type PersistedWhiteboardState,
  type SavedWhiteboardSession,
  type StudentBoardAnnotation,
  type WhiteboardPreferences,
} from "./whiteboard-engine";
import {
  applyPlaybackAction,
  sanitizeLesson,
  type PlaybackRequest,
} from "./whiteboard-playback";

declare global {
  var __go4guruWhiteboardSchemaReady: Promise<void> | undefined;
}

const CREATE_WHITEBOARD_TABLE_SQL = `
  CREATE TABLE IF NOT EXISTS go4guru_whiteboard_state (
    user_id TEXT PRIMARY KEY,
    state_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`;

async function ensureWhiteboardTable(): Promise<void> {
  if (!globalThis.__go4guruWhiteboardSchemaReady) {
    globalThis.__go4guruWhiteboardSchemaReady = (async () => {
      const conn = getAuthDatabaseConnection();
      if (getAuthDatabaseMode() === "postgres") {
        await (conn as Pool).query(CREATE_WHITEBOARD_TABLE_SQL);
      } else {
        (conn as DatabaseSync).exec(CREATE_WHITEBOARD_TABLE_SQL);
      }
    })().catch((err) => {
      globalThis.__go4guruWhiteboardSchemaReady = undefined;
      throw err;
    });
  }
  await globalThis.__go4guruWhiteboardSchemaReady;
}

const VALID_TEACHING_LANGS = new Set(TEACHING_LANGUAGES.map((l) => l.id));
const VALID_VOICES = new Set(VOICE_PERSONAS.map((v) => v.id));
const VALID_SPEECH_LANGS = new Set(SPEECH_INPUT_LANGUAGES.map((s) => s.id));

function sanitizePreferences(
  raw: Partial<WhiteboardPreferences> | null | undefined
): WhiteboardPreferences {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_WHITEBOARD_PREFERENCES };
  }
  const speed = Number(raw.voiceSpeed);
  return {
    captionsEnabled:
      typeof raw.captionsEnabled === "boolean"
        ? raw.captionsEnabled
        : DEFAULT_WHITEBOARD_PREFERENCES.captionsEnabled,
    teachingLanguage:
      raw.teachingLanguage && VALID_TEACHING_LANGS.has(raw.teachingLanguage)
        ? raw.teachingLanguage
        : DEFAULT_WHITEBOARD_PREFERENCES.teachingLanguage,
    voicePersona:
      raw.voicePersona && VALID_VOICES.has(raw.voicePersona)
        ? raw.voicePersona
        : DEFAULT_WHITEBOARD_PREFERENCES.voicePersona,
    voiceSpeed:
      Number.isFinite(speed) && speed >= 0.7 && speed <= 1.5 ? speed : 1,
    speechInputLanguage:
      raw.speechInputLanguage && VALID_SPEECH_LANGS.has(raw.speechInputLanguage)
        ? raw.speechInputLanguage
        : DEFAULT_WHITEBOARD_PREFERENCES.speechInputLanguage,
    voiceMuted: Boolean(raw.voiceMuted),
  };
}

function sanitizeNotes(raw: unknown): LessonNoteEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is LessonNoteEntry =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as LessonNoteEntry).id === "string" &&
        typeof (item as LessonNoteEntry).text === "string"
    )
    .slice(-80)
    .map((item) => ({
      id: String(item.id).slice(0, 80),
      role:
        item.role === "student" || item.role === "homework" ? item.role : "tutor",
      title:
        typeof item.title === "string" ? item.title.slice(0, 120) : undefined,
      text: String(item.text).slice(0, 2000),
      formulaLatex:
        typeof item.formulaLatex === "string"
          ? item.formulaLatex.slice(0, 400)
          : undefined,
      stepNumber:
        typeof item.stepNumber === "number" && Number.isFinite(item.stepNumber)
          ? Math.max(1, Math.min(20, Math.floor(item.stepNumber)))
          : undefined,
      createdAt:
        typeof item.createdAt === "string"
          ? item.createdAt.slice(0, 40)
          : new Date().toISOString(),
    }));
}

function sanitizeAnnotations(raw: unknown): StudentBoardAnnotation[] {
  if (!Array.isArray(raw)) return [];
  const allowedKinds = new Set([
    "pen",
    "highlighter",
    "line",
    "arrow",
    "rect",
    "circle",
    "note",
  ]);
  return raw
    .filter(
      (item): item is StudentBoardAnnotation =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as StudentBoardAnnotation).id === "string" &&
        allowedKinds.has((item as StudentBoardAnnotation).kind)
    )
    .slice(-120)
    .map((item) => ({
      id: String(item.id).slice(0, 80),
      kind: item.kind,
      color: typeof item.color === "string" ? item.color.slice(0, 32) : "#1D4ED8",
      strokeWidth: Math.max(1, Math.min(24, Number(item.strokeWidth) || 3)),
      points: Array.isArray(item.points)
        ? item.points
            .filter(
              (p) =>
                p &&
                typeof p.x === "number" &&
                typeof p.y === "number" &&
                Number.isFinite(p.x) &&
                Number.isFinite(p.y)
            )
            .slice(0, 300)
            .map((p) => ({
              x: Math.round(p.x * 10) / 10,
              y: Math.round(p.y * 10) / 10,
            }))
        : [],
      text: typeof item.text === "string" ? item.text.slice(0, 240) : undefined,
      createdAt:
        typeof item.createdAt === "string"
          ? item.createdAt.slice(0, 40)
          : new Date().toISOString(),
    }));
}

function sanitizeActiveSession(raw: unknown): SavedWhiteboardSession | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<SavedWhiteboardSession>;
  if (typeof obj.topic !== "string" || !obj.topic.trim()) return null;

  const customActions = Array.isArray(obj.customActions)
    ? obj.customActions.filter((a) => isValidWhiteboardAction(a)).slice(-40)
    : [];

  return {
    id:
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id.slice(0, 80)
        : `wb-${Date.now()}`,
    topic: obj.topic.trim().slice(0, 120),
    displayTitle:
      typeof obj.displayTitle === "string" && obj.displayTitle.trim()
        ? obj.displayTitle.trim().slice(0, 140)
        : `Understanding ${obj.topic.trim().slice(0, 100)}`,
    subject:
      typeof obj.subject === "string" && obj.subject.trim()
        ? obj.subject.trim().slice(0, 60)
        : "STEM Studio",
    mode: obj.mode === "demo_offline" ? "demo_offline" : "guided_ai",
    currentSegmentIndex: Math.max(
      0,
      Math.min(20, Math.floor(Number(obj.currentSegmentIndex) || 0))
    ),
    remainingSeconds: Math.max(
      0,
      Math.min(3600, Math.floor(Number(obj.remainingSeconds) || 1800))
    ),
    notes: sanitizeNotes(obj.notes),
    customActions,
    studentAnnotations: sanitizeAnnotations(obj.studentAnnotations),
    updatedAt:
      typeof obj.updatedAt === "string"
        ? obj.updatedAt.slice(0, 40)
        : new Date().toISOString(),
    segmentProgressMs: Math.max(0, Math.min(600000, Math.floor(Number(obj.segmentProgressMs) || 0))),
    lesson: sanitizeLesson(obj.lesson),
    isPaused: obj.isPaused === true,
    pausedAt:
      obj.isPaused === true && typeof obj.pausedAt === "string" && !Number.isNaN(Date.parse(obj.pausedAt))
        ? obj.pausedAt.slice(0, 40)
        : null,
    pauseCount: Math.max(0, Math.min(10000, Math.floor(Number(obj.pauseCount) || 0))),
    totalPausedSeconds: Math.max(0, Math.min(604800, Math.floor(Number(obj.totalPausedSeconds) || 0))),
  };
}

function sanitizePersistedWhiteboardState(
  raw: Partial<PersistedWhiteboardState> | null | undefined
): PersistedWhiteboardState {
  if (!raw || typeof raw !== "object") {
    return createDefaultWhiteboardState();
  }

  const recentSessions = Array.isArray(raw.recentSessions)
    ? raw.recentSessions
        .filter(
          (item) =>
            item &&
            typeof item.id === "string" &&
            typeof item.topic === "string" &&
            item.topic.trim().length > 0
        )
        .slice(0, 10)
        .map((item) => ({
          id: String(item.id).slice(0, 80),
          topic: String(item.topic).trim().slice(0, 120),
          displayTitle: String(item.displayTitle || item.topic).slice(0, 140),
          subject: String(item.subject || "STEM Studio").slice(0, 60),
          updatedAt: String(item.updatedAt || new Date().toISOString()).slice(0, 40),
          completedSegments: Math.max(0, Math.min(20, Number(item.completedSegments) || 1)),
          totalSegments: Math.max(1, Math.min(20, Number(item.totalSegments) || 2)),
        }))
    : [];

  return {
    preferences: sanitizePreferences(raw.preferences),
    activeSession: sanitizeActiveSession(raw.activeSession),
    recentSessions,
  };
}

export async function getWhiteboardState(
  userId: string
): Promise<PersistedWhiteboardState> {
  await ensureWhiteboardTable();
  const conn = getAuthDatabaseConnection();

  if (getAuthDatabaseMode() === "postgres") {
    const res = await (conn as Pool).query<{ state_json: string }>(
      "SELECT state_json FROM go4guru_whiteboard_state WHERE user_id = $1 LIMIT 1",
      [userId]
    );
    const raw = res.rows[0]?.state_json;
    if (!raw) return createDefaultWhiteboardState();
    try {
      return sanitizePersistedWhiteboardState(
        JSON.parse(raw) as Partial<PersistedWhiteboardState>
      );
    } catch {
      return createDefaultWhiteboardState();
    }
  }

  const row = (conn as DatabaseSync)
    .prepare(
      "SELECT state_json FROM go4guru_whiteboard_state WHERE user_id = ? LIMIT 1"
    )
    .get(userId) as { state_json?: string } | undefined;

  if (!row?.state_json) return createDefaultWhiteboardState();
  try {
    return sanitizePersistedWhiteboardState(
      JSON.parse(row.state_json) as Partial<PersistedWhiteboardState>
    );
  } catch {
    return createDefaultWhiteboardState();
  }
}

export async function saveWhiteboardState(
  userId: string,
  incoming: Partial<PersistedWhiteboardState>
): Promise<PersistedWhiteboardState> {
  await ensureWhiteboardTable();
  const conn = getAuthDatabaseConnection();
  const clean = sanitizePersistedWhiteboardState(incoming);
  const serialized = JSON.stringify(clean);
  const now = new Date().toISOString();

  if (getAuthDatabaseMode() === "postgres") {
    await (conn as Pool).query(
      `INSERT INTO go4guru_whiteboard_state (user_id, state_json, updated_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET
         state_json = EXCLUDED.state_json,
         updated_at = EXCLUDED.updated_at`,
      [userId, serialized, now]
    );
  } else {
    (conn as DatabaseSync)
      .prepare(
        `INSERT INTO go4guru_whiteboard_state (user_id, state_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET
           state_json = excluded.state_json,
           updated_at = excluded.updated_at`
      )
      .run(userId, serialized, now);
  }

  return clean;
}

/**
 * Applies a pause/resume/progress action to the user's saved lesson on the server and
 * stores the result (ADR-028). Other saved state (preferences, recent sessions) is kept.
 */
export async function updateWhiteboardPlayback(
  userId: string,
  request: PlaybackRequest,
  now: Date = new Date()
): Promise<SavedWhiteboardSession | null> {
  const state = await getWhiteboardState(userId);
  const activeSession = applyPlaybackAction(state.activeSession, request, now);
  const saved = await saveWhiteboardState(userId, { ...state, activeSession });
  return saved.activeSession;
}
