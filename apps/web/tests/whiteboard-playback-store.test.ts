// @vitest-environment node
/**
 * Pause/resume against the real whiteboard store (SQLite), so the saved lesson and pause state
 * survive a reload and other saved state is kept (ADR-028).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { WhiteboardLesson } from "@/lib/whiteboard-engine";
import { parsePlaybackRequest } from "@/lib/whiteboard-playback";

// Vitest 2 cannot resolve the newer built-in "node:sqlite"; load the real module via require.
vi.mock("node:sqlite", async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.url)("node:sqlite");
});

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "g4g-wb-"));
process.env.BETTER_AUTH_SQLITE_PATH = path.join(dir, "auth.sqlite");
delete process.env.DATABASE_URL;

const LESSON: WhiteboardLesson = {
  id: "lesson-1",
  topic: "Laws of Motion",
  displayTitle: "Laws of Motion",
  subject: "Physics",
  gradeLabel: "Class 10",
  estimatedMinutes: 30,
  mode: "guided_ai",
  segments: [1, 2].map((n) => ({
    id: `s${n}`,
    stepNumber: n,
    title: `Stage ${n}`,
    spokenText: `Narration ${n}.`,
    durationMs: 9000,
    noteSummary: "",
    keyTakeaway: "",
    actions: [],
  })),
};

function request(action: string, extra: Record<string, unknown> = {}) {
  const parsed = parsePlaybackRequest({
    action,
    sessionId: "wb-store-1",
    segmentIndex: 1,
    segmentProgressMs: 2500,
    remainingSeconds: 1600,
    ...extra,
  });
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
}

let store: typeof import("@/lib/whiteboard-store");
beforeAll(async () => {
  store = await import("@/lib/whiteboard-store");
});
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("whiteboard store playback", () => {
  it("persists a paused lesson with its boards and keeps preferences", async () => {
    await store.saveWhiteboardState("u1", {
      preferences: { teachingLanguage: "Hindi" } as never,
      activeSession: null,
      recentSessions: [],
    });

    await store.updateWhiteboardPlayback("u1", request("start", { segmentIndex: 0, lesson: LESSON }), new Date("2026-12-07T10:00:00Z"));
    await store.updateWhiteboardPlayback("u1", request("pause"), new Date("2026-12-07T10:05:00Z"));

    // A fresh read, as after a page reload.
    const reloaded = await store.getWhiteboardState("u1");
    // Saved before the English-only change: an old Hindi preference now loads as English.
    expect(reloaded.preferences.teachingLanguage).toBe("English");
    expect(reloaded.activeSession).toMatchObject({
      id: "wb-store-1",
      isPaused: true,
      pausedAt: "2026-12-07T10:05:00.000Z",
      currentSegmentIndex: 1,
      segmentProgressMs: 2500,
      remainingSeconds: 1600,
    });
    expect(reloaded.activeSession?.lesson?.segments.map((s) => s.spokenText)).toEqual([
      "Narration 1.",
      "Narration 2.",
    ]);

    await store.updateWhiteboardPlayback("u1", request("resume"), new Date("2026-12-07T10:07:30Z"));
    const resumed = await store.getWhiteboardState("u1");
    expect(resumed.activeSession).toMatchObject({ isPaused: false, pausedAt: null, totalPausedSeconds: 150 });

    await store.updateWhiteboardPlayback("u1", request("end"), new Date("2026-12-07T10:20:00Z"));
    expect((await store.getWhiteboardState("u1")).activeSession).toBeNull();
    expect((await store.getWhiteboardState("u2")).activeSession).toBeNull();
  });
});
