/** Server-side pause/resume rules for whiteboard lessons (ADR-028). */
import { describe, expect, it } from "vitest";
import type { WhiteboardLesson } from "@/lib/whiteboard-engine";
import {
  applyPlaybackAction,
  parsePlaybackRequest,
  PlaybackConflictError,
  sanitizeLesson,
  type PlaybackRequest,
} from "@/lib/whiteboard-playback";
import { simliResumeChunkIndex } from "@/lib/simli-audio-bridge";

const LESSON: WhiteboardLesson = {
  id: "lesson-motion",
  topic: "Laws of Motion",
  displayTitle: "Laws of Motion — Master Class",
  subject: "Physics",
  gradeLabel: "Class 10",
  estimatedMinutes: 30,
  mode: "guided_ai",
  segments: [1, 2, 3].map((n) => ({
    id: `seg-${n}`,
    stepNumber: n,
    title: `Stage ${n}`,
    spokenText: `Stage ${n} narration.`,
    durationMs: 12000,
    noteSummary: `Note ${n}`,
    keyTakeaway: `Takeaway ${n}`,
    actions: [],
  })),
};

function req(action: PlaybackRequest["action"], extra: Partial<PlaybackRequest> = {}): PlaybackRequest {
  const parsed = parsePlaybackRequest({
    action,
    sessionId: "wb-test-1",
    segmentIndex: 1,
    segmentProgressMs: 4200,
    remainingSeconds: 1500,
    lesson: action === "start" ? LESSON : undefined,
    ...extra,
  });
  if (!parsed.ok) throw new Error(parsed.error);
  return parsed.value;
}

const T0 = new Date("2026-12-07T10:00:00.000Z");
const at = (seconds: number) => new Date(T0.getTime() + seconds * 1000);

describe("parsePlaybackRequest", () => {
  it("rejects unknown actions, bad session ids and a start without a lesson", () => {
    expect(parsePlaybackRequest({ action: "rewind", sessionId: "wb-test-1" }).ok).toBe(false);
    expect(parsePlaybackRequest({ action: "pause", sessionId: "../x" }).ok).toBe(false);
    expect(parsePlaybackRequest({ action: "start", sessionId: "wb-test-1" }).ok).toBe(false);
    expect(parsePlaybackRequest(null).ok).toBe(false);
  });

  it("clamps numbers to safe ranges", () => {
    const parsed = parsePlaybackRequest({
      action: "start",
      sessionId: "wb-test-1",
      lesson: LESSON,
      segmentIndex: 99,
      segmentProgressMs: -5,
      remainingSeconds: 999999,
    });
    expect(parsed.ok && parsed.value.segmentIndex).toBe(2);
    expect(parsed.ok && parsed.value.segmentProgressMs).toBe(0);
    expect(parsed.ok && parsed.value.remainingSeconds).toBe(3600);
  });
});

describe("applyPlaybackAction", () => {
  it("pauses with a server timestamp and resumes, adding up paused time", () => {
    const started = applyPlaybackAction(null, req("start", { segmentIndex: 0, remainingSeconds: 1800 }), T0);
    expect(started?.isPaused).toBe(false);
    expect(started?.lesson?.segments).toHaveLength(3);

    const paused = applyPlaybackAction(started, req("pause"), at(60));
    expect(paused).toMatchObject({
      isPaused: true,
      pausedAt: at(60).toISOString(),
      pauseCount: 1,
      currentSegmentIndex: 1,
      segmentProgressMs: 4200,
      remainingSeconds: 1500,
    });

    // Pausing again changes nothing but progress: the original pause time is kept.
    const pausedAgain = applyPlaybackAction(paused, req("pause"), at(90));
    expect(pausedAgain?.pausedAt).toBe(at(60).toISOString());
    expect(pausedAgain?.pauseCount).toBe(1);

    const resumed = applyPlaybackAction(pausedAgain, req("resume"), at(60 + 125));
    expect(resumed).toMatchObject({ isPaused: false, pausedAt: null, totalPausedSeconds: 125 });

    const second = applyPlaybackAction(
      applyPlaybackAction(resumed, req("pause"), at(300)),
      req("resume"),
      at(310)
    );
    expect(second).toMatchObject({ pauseCount: 2, totalPausedSeconds: 135, isPaused: false });
  });

  it("never lets the browser add time back to the countdown", () => {
    const started = applyPlaybackAction(null, req("start", { remainingSeconds: 1200 }), T0);
    const next = applyPlaybackAction(started, req("progress", { remainingSeconds: 1800 }), at(10));
    expect(next?.remainingSeconds).toBe(1200);
  });

  it("refuses to pause a lesson that was never started, and end clears the session", () => {
    expect(() => applyPlaybackAction(null, req("pause"), T0)).toThrow(PlaybackConflictError);
    const started = applyPlaybackAction(null, req("start"), T0);
    expect(() =>
      applyPlaybackAction(started, req("pause", { sessionId: "wb-other-2" }), T0)
    ).toThrow(PlaybackConflictError);
    expect(applyPlaybackAction(started, req("end"), at(5))).toBeNull();
  });
});

describe("sanitizeLesson", () => {
  it("drops invalid board actions and empty segments", () => {
    const dirty = {
      ...LESSON,
      segments: [
        { ...LESSON.segments[0], actions: [{ type: "RUN_SCRIPT", code: "alert(1)" }] },
        { ...LESSON.segments[1], spokenText: "" },
      ],
    };
    const clean = sanitizeLesson(dirty);
    expect(clean?.segments).toHaveLength(1);
    expect(clean?.segments[0].actions).toEqual([]);
    expect(sanitizeLesson({ topic: "x", segments: [] })).toBeNull();
  });
});

describe("simliResumeChunkIndex", () => {
  it("maps the paused position to the next 0.1875-second chunk", () => {
    expect(simliResumeChunkIndex(0)).toBe(0);
    expect(simliResumeChunkIndex(0.18)).toBe(0);
    expect(simliResumeChunkIndex(1)).toBe(5);
    expect(simliResumeChunkIndex(Number.NaN)).toBe(0);
  });
});
