/**
 * Server-side rules for pausing and resuming a whiteboard lesson (ADR-028).
 *
 * The browser reports what it is doing (start, progress, pause, resume, end); the server
 * decides the saved session: it stamps pause times itself, never lets the remaining time go
 * up within a session, and keeps the lesson so a reload resumes the same boards.
 * Pure functions only, so they can be unit-tested without a database.
 */
import { isValidWhiteboardAction } from "@go4guru/whiteboard-schema";
import type {
  SavedWhiteboardSession,
  WhiteboardCheckpoint,
  WhiteboardLesson,
  WhiteboardLessonSegment,
} from "./whiteboard-engine";

export const PLAYBACK_ACTIONS = ["start", "progress", "pause", "resume", "end"] as const;
export type PlaybackAction = (typeof PLAYBACK_ACTIONS)[number];

export const MAX_SESSION_SECONDS = 3600;
const MAX_SEGMENTS = 20;
const MAX_ACTIONS_PER_SEGMENT = 60;
const MAX_SEGMENT_MS = 10 * 60 * 1000;

export interface PlaybackRequest {
  action: PlaybackAction;
  sessionId: string;
  topic: string;
  displayTitle: string;
  subject: string;
  mode: "guided_ai" | "demo_offline";
  segmentIndex: number;
  segmentProgressMs: number;
  remainingSeconds: number;
  lesson: WhiteboardLesson | null;
}

export type ParseResult =
  | { ok: true; value: PlaybackRequest }
  | { ok: false; error: string };

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function int(v: unknown, min: number, max: number, fallback: number): number {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function sanitizeCheckpoint(raw: unknown): WhiteboardCheckpoint | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const c = raw as Partial<WhiteboardCheckpoint>;
  const options = Array.isArray(c.options)
    ? c.options.filter((o): o is string => typeof o === "string").slice(0, 6).map((o) => o.slice(0, 300))
    : [];
  const question = str(c.question, 600);
  if (!question || options.length < 2) return undefined;
  return {
    question,
    options,
    correctIndex: int(c.correctIndex, 0, options.length - 1, 0),
    explanation: str(c.explanation, 1200),
  };
}

function sanitizeSegment(raw: unknown, index: number): WhiteboardLessonSegment | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Partial<WhiteboardLessonSegment>;
  const spokenText = str(s.spokenText, 4000);
  if (!spokenText) return null;
  const actions = Array.isArray(s.actions)
    ? s.actions.filter((a) => isValidWhiteboardAction(a)).slice(0, MAX_ACTIONS_PER_SEGMENT)
    : [];
  const formulaLatex = str(s.formulaLatex, 600);
  const checkpoint = sanitizeCheckpoint(s.checkpoint);
  return {
    id: str(s.id, 80) || `seg-${index + 1}`,
    stepNumber: int(s.stepNumber, 1, MAX_SEGMENTS, index + 1),
    title: str(s.title, 200) || `Stage ${index + 1}`,
    spokenText,
    durationMs: int(s.durationMs, 1000, MAX_SEGMENT_MS, 10000),
    noteSummary: str(s.noteSummary, 1500),
    ...(formulaLatex ? { formulaLatex } : {}),
    keyTakeaway: str(s.keyTakeaway, 600),
    actions: actions as WhiteboardLessonSegment["actions"],
    ...(checkpoint ? { checkpoint } : {}),
  };
}

/** Validates a lesson the browser sends back so it can be stored and replayed safely. */
export function sanitizeLesson(raw: unknown): WhiteboardLesson | null {
  if (!raw || typeof raw !== "object") return null;
  const l = raw as Partial<WhiteboardLesson>;
  const topic = str(l.topic, 120);
  if (!topic || !Array.isArray(l.segments)) return null;
  const segments = l.segments
    .slice(0, MAX_SEGMENTS)
    .map((seg, i) => sanitizeSegment(seg, i))
    .filter((seg): seg is WhiteboardLessonSegment => seg !== null);
  if (segments.length === 0) return null;
  return {
    id: str(l.id, 80) || `lesson-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`,
    topic,
    displayTitle: str(l.displayTitle, 140) || topic,
    subject: str(l.subject, 60) || "STEM Studio",
    gradeLabel: str(l.gradeLabel, 80),
    estimatedMinutes: int(l.estimatedMinutes, 1, 120, 30),
    mode: l.mode === "demo_offline" ? "demo_offline" : "guided_ai",
    segments,
  };
}

/** Validates the JSON body of POST /api/whiteboard/playback. */
export function parsePlaybackRequest(raw: unknown): ParseResult {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Invalid request body." };
  const b = raw as Record<string, unknown>;
  const action = b.action;
  if (typeof action !== "string" || !(PLAYBACK_ACTIONS as readonly string[]).includes(action)) {
    return { ok: false, error: `action must be one of: ${PLAYBACK_ACTIONS.join(", ")}.` };
  }
  const sessionId = str(b.sessionId, 80);
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(sessionId)) {
    return { ok: false, error: "sessionId must be 4–80 letters, digits, '-' or '_'." };
  }
  const lesson = sanitizeLesson(b.lesson);
  if (action === "start" && !lesson) {
    return { ok: false, error: "A valid lesson is required to start a session." };
  }
  const segmentCount = lesson?.segments.length ?? MAX_SEGMENTS;
  return {
    ok: true,
    value: {
      action: action as PlaybackAction,
      sessionId,
      topic: str(b.topic, 120) || lesson?.topic || "",
      displayTitle: str(b.displayTitle, 140) || lesson?.displayTitle || "",
      subject: str(b.subject, 60) || lesson?.subject || "STEM Studio",
      mode: b.mode === "demo_offline" ? "demo_offline" : "guided_ai",
      segmentIndex: int(b.segmentIndex, 0, segmentCount - 1, 0),
      segmentProgressMs: int(b.segmentProgressMs, 0, MAX_SEGMENT_MS, 0),
      remainingSeconds: int(b.remainingSeconds, 0, MAX_SESSION_SECONDS, MAX_SESSION_SECONDS),
      lesson,
    },
  };
}

export class PlaybackConflictError extends Error {}

/**
 * Applies one playback action to the saved session and returns the new session
 * (null after "end"). Throws PlaybackConflictError when the action does not fit the
 * saved session, e.g. pausing a session that was never started.
 */
export function applyPlaybackAction(
  prev: SavedWhiteboardSession | null,
  req: PlaybackRequest,
  now: Date
): SavedWhiteboardSession | null {
  const nowIso = now.toISOString();

  if (req.action === "end") {
    return prev && prev.id !== req.sessionId ? prev : null;
  }

  if (req.action === "start") {
    const lesson = req.lesson as WhiteboardLesson;
    return {
      id: req.sessionId,
      topic: req.topic || lesson.topic,
      displayTitle: req.displayTitle || lesson.displayTitle,
      subject: req.subject,
      mode: req.mode,
      currentSegmentIndex: Math.min(req.segmentIndex, lesson.segments.length - 1),
      segmentProgressMs: req.segmentProgressMs,
      remainingSeconds: req.remainingSeconds,
      notes: [],
      customActions: [],
      studentAnnotations: [],
      lesson,
      isPaused: false,
      pausedAt: null,
      pauseCount: 0,
      totalPausedSeconds: 0,
      updatedAt: nowIso,
    };
  }

  if (!prev || prev.id !== req.sessionId) {
    throw new PlaybackConflictError("No active lesson with this sessionId. Start the lesson first.");
  }

  const segmentCount = prev.lesson?.segments.length ?? MAX_SEGMENTS;
  const next: SavedWhiteboardSession = {
    ...prev,
    currentSegmentIndex: Math.min(req.segmentIndex, segmentCount - 1),
    segmentProgressMs: req.segmentProgressMs,
    // The countdown only runs down within a session; the browser cannot add time back.
    remainingSeconds: Math.min(prev.remainingSeconds, req.remainingSeconds),
    updatedAt: nowIso,
  };

  if (req.action === "pause" && !prev.isPaused) {
    next.isPaused = true;
    next.pausedAt = nowIso;
    next.pauseCount = (prev.pauseCount ?? 0) + 1;
  }

  if (req.action === "resume" && prev.isPaused) {
    const pausedSince = prev.pausedAt ? Date.parse(prev.pausedAt) : NaN;
    const pausedFor = Number.isFinite(pausedSince)
      ? Math.max(0, Math.round((now.getTime() - pausedSince) / 1000))
      : 0;
    next.isPaused = false;
    next.pausedAt = null;
    next.totalPausedSeconds = Math.min(
      7 * 24 * 3600,
      (prev.totalPausedSeconds ?? 0) + pausedFor
    );
  }

  return next;
}
