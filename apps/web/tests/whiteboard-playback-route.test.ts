/** POST /api/whiteboard/playback (ADR-028). */
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SavedWhiteboardSession } from "@/lib/whiteboard-engine";
import { applyPlaybackAction, type PlaybackRequest } from "@/lib/whiteboard-playback";

let signedInUser: string | null = "student-1";
vi.mock("@/lib/require-session", async () => {
  const { NextResponse } = await import("next/server");
  return {
    requireSession: async () =>
      signedInUser
        ? { session: { user: { id: signedInUser } }, denied: null }
        : {
            session: null,
            denied: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
          },
  };
});

// In-memory stand-in for the database-backed store, using the real playback rules.
const saved = new Map<string, SavedWhiteboardSession | null>();
vi.mock("@/lib/whiteboard-store", () => ({
  updateWhiteboardPlayback: async (userId: string, request: PlaybackRequest) => {
    const next = applyPlaybackAction(saved.get(userId) ?? null, request, new Date());
    saved.set(userId, next);
    return next;
  },
}));

import { POST } from "@/app/api/whiteboard/playback/route";

const LESSON = {
  id: "lesson-1",
  topic: "Laws of Motion",
  displayTitle: "Laws of Motion",
  subject: "Physics",
  gradeLabel: "Class 10",
  estimatedMinutes: 30,
  mode: "guided_ai",
  segments: [
    { id: "s1", stepNumber: 1, title: "Stage 1", spokenText: "One.", durationMs: 9000, noteSummary: "", keyTakeaway: "", actions: [] },
    { id: "s2", stepNumber: 2, title: "Stage 2", spokenText: "Two.", durationMs: 9000, noteSummary: "", keyTakeaway: "", actions: [] },
  ],
};

function call(body: unknown, origin?: string) {
  const headers = new Headers({ "content-type": "application/json", host: "go4guru.test" });
  if (origin) headers.set("origin", origin);
  return POST(
    new NextRequest("https://go4guru.test/api/whiteboard/playback", {
      method: "POST",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

const base = { sessionId: "wb-route-1", segmentIndex: 1, segmentProgressMs: 3000, remainingSeconds: 1700 };

describe("POST /api/whiteboard/playback", () => {
  beforeEach(() => {
    signedInUser = "student-1";
    saved.clear();
  });

  it("requires a signed-in user", async () => {
    signedInUser = null;
    expect((await call({ ...base, action: "pause" })).status).toBe(401);
  });

  it("rejects cross-site requests and invalid bodies", async () => {
    expect((await call({ ...base, action: "pause" }, "https://evil.example")).status).toBe(403);
    expect((await call("{not json")).status).toBe(400);
    const bad = await call({ ...base, action: "rewind" });
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toMatch(/action must be one of/);
  });

  it("returns 409 when pausing a lesson that was never started", async () => {
    expect((await call({ ...base, action: "pause" })).status).toBe(409);
  });

  it("starts, pauses and resumes a lesson, keeping the student's place", async () => {
    const start = await call({ ...base, action: "start", segmentIndex: 0, lesson: LESSON });
    expect(start.status).toBe(200);
    expect(start.headers.get("cache-control")).toBe("no-store");

    const pause = await call({ ...base, action: "pause" });
    const paused = (await pause.json()).activeSession;
    expect(paused).toMatchObject({ isPaused: true, pauseCount: 1, currentSegmentIndex: 1, segmentProgressMs: 3000 });
    expect(typeof paused.pausedAt).toBe("string");

    const resume = await call({ ...base, action: "resume" });
    expect((await resume.json()).activeSession).toMatchObject({ isPaused: false, pausedAt: null });

    // Each user only ever touches their own saved lesson.
    signedInUser = "student-2";
    expect((await call({ ...base, action: "pause" })).status).toBe(409);
  });
});
