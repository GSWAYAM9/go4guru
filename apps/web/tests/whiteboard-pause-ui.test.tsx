/**
 * Pause and resume in the whiteboard classroom (ADR-028): the button, keyboard shortcut,
 * frozen narration/board/timer, server sync, and resuming a paused lesson after a reload.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { WhiteboardLesson } from "@/lib/whiteboard-engine";

let searchParams = new URLSearchParams("topic=Laws%20of%20Motion&autostart=1");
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
let savedState: Record<string, unknown> = {};
let playSpy: ReturnType<typeof vi.fn>;
let pauseSpy: ReturnType<typeof vi.fn>;

function playbackCalls() {
  return calls.filter((c) => c.url === "/api/whiteboard/playback").map((c) => c.body?.action);
}

beforeEach(() => {
  calls = [];
  savedState = {
    preferences: {},
    activeSession: null,
    recentSessions: [],
  };

  // jsdom has no media playback: model play/pause with a paused flag.
  const paused = new WeakMap<HTMLMediaElement, boolean>();
  Object.defineProperty(HTMLMediaElement.prototype, "paused", {
    configurable: true,
    get() {
      return paused.get(this) ?? true;
    },
  });
  playSpy = vi.fn(function (this: HTMLMediaElement) {
    paused.set(this, false);
    return Promise.resolve();
  });
  pauseSpy = vi.fn(function (this: HTMLMediaElement) {
    paused.set(this, true);
  });
  HTMLMediaElement.prototype.play = playSpy as unknown as HTMLMediaElement["play"];
  HTMLMediaElement.prototype.pause = pauseSpy as unknown as HTMLMediaElement["pause"];
  Object.defineProperty(window, "speechSynthesis", {
    configurable: true,
    value: { speaking: false, paused: false, cancel: vi.fn(), pause: vi.fn(), resume: vi.fn(), speak: vi.fn(), getVoices: () => [] },
  });

  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
      calls.push({ url, body });
      const json = (data: unknown) =>
        new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } });
      if (url === "/api/whiteboard") {
        return json({ authenticated: true, user: { name: "Asha" }, state: savedState, onboarding: null });
      }
      if (url === "/api/whiteboard/generate-lesson") return json({ lesson: LESSON });
      if (url === "/api/whiteboard/synthesize-speech") {
        return json({ audioUrl: "data:audio/mpeg;base64,AAAA", durationMs: 12000, wordCues: [], charCues: [] });
      }
      if (url === "/api/whiteboard/playback") {
        return json({
          activeSession: {
            id: body?.sessionId,
            topic: "Laws of Motion",
            displayTitle: "Laws of Motion — Master Class",
            subject: "Physics",
            mode: "guided_ai",
            currentSegmentIndex: body?.segmentIndex ?? 0,
            remainingSeconds: body?.remainingSeconds ?? 1800,
            notes: [],
            customActions: [],
            studentAnnotations: [],
            isPaused: body?.action === "pause",
            updatedAt: new Date().toISOString(),
          },
        });
      }
      return json({});
    })
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  searchParams = new URLSearchParams("topic=Laws%20of%20Motion&autostart=1");
});

async function startLesson() {
  render(<WhiteboardStudio />);
  const pause = await screen.findByRole("button", { name: /⏸ Pause/ });
  await waitFor(() => expect(playSpy).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(playbackCalls()[0]).toBe("start"));
  return pause;
}

describe("whiteboard pause and resume", () => {
  it("pauses narration, the board and the timer, then resumes from the same point", async () => {
    const pauseButton = await startLesson();
    expect(screen.getByTestId("avatar-state").textContent).toBe("speaking");

    fireEvent.click(pauseButton);

    expect(await screen.findByText("Lesson paused")).toBeInTheDocument();
    expect(pauseSpy).toHaveBeenCalled();
    expect(screen.getByTestId("avatar-state").textContent).toBe("paused");
    // The board drawing stays where it was instead of jumping to the finished board.
    expect(screen.getByTestId("board").getAttribute("data-playhead")).toBe("0");
    expect(screen.getByRole("button", { name: /▶ Resume$/ })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(playbackCalls()).toContain("pause"));
    const pauseBody = calls.find((c) => c.body?.action === "pause")?.body;
    expect(pauseBody).toMatchObject({ segmentIndex: 0, remainingSeconds: expect.any(Number) });
    expect(pauseBody?.lesson).toBeUndefined();

    // The timer is frozen while paused.
    const timerText = () => screen.getAllByText(/\d\d:\d\d/)[0].textContent;
    const frozen = timerText();
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1200));
    });
    expect(timerText()).toBe(frozen);

    fireEvent.click(screen.getByRole("button", { name: /▶ Resume lesson/ }));

    await waitFor(() => expect(screen.queryByText("Lesson paused")).not.toBeInTheDocument());
    expect(playSpy).toHaveBeenCalledTimes(2); // continues the same audio, no new synthesis
    expect(calls.filter((c) => c.url === "/api/whiteboard/synthesize-speech")).toHaveLength(1);
    expect(screen.getByTestId("avatar-state").textContent).toBe("speaking");
    await waitFor(() => expect(playbackCalls()).toContain("resume"));
  });

  it("toggles with Space and K, but not while typing a doubt", async () => {
    await startLesson();

    fireEvent.keyDown(window, { key: " " });
    expect(await screen.findByText("Lesson paused")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "k" });
    await waitFor(() => expect(screen.queryByText("Lesson paused")).not.toBeInTheDocument());

    const input = screen.getByPlaceholderText(/doubt/i);
    input.focus();
    fireEvent.keyDown(input, { key: " " });
    expect(screen.queryByText("Lesson paused")).not.toBeInTheDocument();
  });

  it("moving to another board while paused leaves the pause and narrates that board", async () => {
    await startLesson();
    fireEvent.click(screen.getByRole("button", { name: /⏸ Pause/ }));
    expect(await screen.findByText("Lesson paused")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Skip/ }));

    await waitFor(() => expect(screen.queryByText("Lesson paused")).not.toBeInTheDocument());
    await waitFor(() =>
      expect(calls.filter((c) => c.url === "/api/whiteboard/synthesize-speech")).toHaveLength(2)
    );
    await waitFor(() => expect(playbackCalls()).toContain("progress"));
  });

  it("re-opens a lesson saved while paused at the same board, still paused", async () => {
    searchParams = new URLSearchParams("");
    savedState = {
      preferences: {},
      recentSessions: [],
      activeSession: {
        id: "wb-saved-1",
        topic: "Laws of Motion",
        displayTitle: "Laws of Motion — Master Class",
        subject: "Physics",
        mode: "guided_ai",
        currentSegmentIndex: 1,
        segmentProgressMs: 5000,
        remainingSeconds: 1234,
        notes: [],
        customActions: [],
        studentAnnotations: [],
        lesson: LESSON,
        isPaused: true,
        pausedAt: "2026-12-07T10:00:00.000Z",
        pauseCount: 1,
        totalPausedSeconds: 0,
        updatedAt: "2026-12-07T10:00:00.000Z",
      },
    };
    render(<WhiteboardStudio />);

    expect(await screen.findByText(/⏸ Paused at Step 2/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));

    expect(await screen.findByText("Lesson paused")).toBeInTheDocument();
    expect(screen.getByText(/Board 2 of 3 · 20:34 left/)).toBeInTheDocument();
    expect(calls.some((c) => c.url === "/api/whiteboard/generate-lesson")).toBe(false);
    expect(playSpy).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /▶ Resume lesson/ }));

    await waitFor(() => expect(playSpy).toHaveBeenCalledTimes(1));
    const synth = calls.find((c) => c.url === "/api/whiteboard/synthesize-speech");
    expect(synth?.body?.text).toBe("Stage 2 narration about inertia.");
    await waitFor(() => expect(playbackCalls()).toContain("resume"));
    expect(calls.find((c) => c.body?.action === "resume")?.body?.sessionId).toBe("wb-saved-1");
  });
});
