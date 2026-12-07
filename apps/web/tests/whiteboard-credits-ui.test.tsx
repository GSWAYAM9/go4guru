/**
 * Credits in the whiteboard classroom (ADR-030): lesson steps are charged under the lesson's
 * id, and a credit refusal stops the lesson with a clear message instead of a free fallback.
 */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WhiteboardLesson } from "@/lib/whiteboard-engine";

const searchParams = new URLSearchParams("topic=Laws%20of%20Motion&autostart=1");
vi.mock("next/navigation", () => ({ useSearchParams: () => searchParams }));
vi.mock("@/lib/auth-context", () => ({ useAuth: () => ({ user: { display_name: "Asha" } }) }));
vi.mock("@/components/whiteboard/ai-avatar-teacher", () => ({
  AIAvatarTeacher: ({ state }: { state: string }) => <div data-testid="avatar-state">{state}</div>,
}));
vi.mock("@/components/whiteboard/whiteboard-stage", () => ({
  WhiteboardStage: ({ playheadMs }: { playheadMs: number }) => (
    <div data-testid="board" data-playhead={playheadMs} />
  ),
}));

import { WhiteboardStudio } from "@/components/whiteboard/whiteboard-studio";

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
    spokenText: `Stage ${n} narration about inertia.`,
    durationMs: 12000,
    noteSummary: `Note ${n}`,
    keyTakeaway: `Takeaway ${n}`,
    actions: [],
  })),
};

type Call = { url: string; body: Record<string, unknown> | null };
let calls: Call[] = [];
let refuse: "none" | "generate" | "speech" = "none";
let speak: ReturnType<typeof vi.fn>;

const REFUSAL = {
  error: "You need 30 credits for this and have 10. Buy a top-up or upgrade your plan on the Credits page.",
  code: "INSUFFICIENT_CREDITS",
  cost: 30,
  balance: 10,
};

beforeEach(() => {
  calls = [];
  refuse = "none";
  HTMLMediaElement.prototype.play = vi.fn(() => Promise.resolve()) as unknown as HTMLMediaElement["play"];
  HTMLMediaElement.prototype.pause = vi.fn() as unknown as HTMLMediaElement["pause"];
  speak = vi.fn();
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: { speaking: false, paused: false, cancel: vi.fn(), pause: vi.fn(), resume: vi.fn(), speak, getVoices: () => [] },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
      calls.push({ url, body });
      const json = (data: unknown, status = 200) =>
        new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
      if (url === "/api/whiteboard") {
        return json({
          authenticated: true,
          user: { name: "Asha" },
          state: { preferences: {}, activeSession: null, recentSessions: [] },
          onboarding: null,
        });
      }
      if (url === "/api/whiteboard/generate-lesson") {
        return refuse === "generate" ? json(REFUSAL, 402) : json({ lesson: LESSON });
      }
      if (url === "/api/whiteboard/synthesize-speech") {
        return refuse === "speech"
          ? json(REFUSAL, 402)
          : json({ audioUrl: "data:audio/mpeg;base64,AAAA", durationMs: 12000, wordCues: [], charCues: [] });
      }
      if (url === "/api/whiteboard/playback") return json({ activeSession: null });
      return json({});
    })
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function bodiesFor(url: string) {
  return calls.filter((c) => c.url === url).map((c) => c.body ?? {});
}

describe("whiteboard credits", () => {
  it("charges every step under the lesson's own id", async () => {
    render(<WhiteboardStudio />);
    await screen.findByRole("button", { name: /⏸ Pause/ });
    await waitFor(() => expect(bodiesFor("/api/whiteboard/synthesize-speech")).toHaveLength(1));
    const [generate] = bodiesFor("/api/whiteboard/generate-lesson");
    const [speech] = bodiesFor("/api/whiteboard/synthesize-speech");
    expect(String(generate.lessonSessionId)).toMatch(/^wb-[a-z0-9-]+$/);
    expect(speech.lessonSessionId).toBe(generate.lessonSessionId);
    expect(speech.stepIndex).toBe(0);
    await waitFor(() =>
      expect(bodiesFor("/api/whiteboard/playback")[0]?.sessionId).toBe(generate.lessonSessionId)
    );
  });

  it("does not start a fallback lesson when the student is out of credits", async () => {
    refuse = "generate";
    render(<WhiteboardStudio />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("You need 30 credits");
    expect(screen.getByRole("link", { name: "Get more credits" }).getAttribute("href")).toBe("/credits");
    expect(screen.queryByRole("button", { name: /⏸ Pause/ })).toBeNull();
    expect(bodiesFor("/api/whiteboard/synthesize-speech")).toHaveLength(0);
  });

  it("stops narration without the free browser voice when a step is refused", async () => {
    refuse = "speech";
    render(<WhiteboardStudio />);
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("You need 30 credits");
    expect(speak).not.toHaveBeenCalled();
    expect(screen.getByTestId("avatar-state").textContent).toBe("idle");
  });
});
