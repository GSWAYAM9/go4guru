// @vitest-environment node
/**
 * Credit metering on the whiteboard AI routes (ADR-030): check before the AI call, charge only
 * after it succeeded, fail closed when the credit service is down.
 */
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/require-session", () => ({
  requireSession: vi.fn(async () => ({
    session: { user: { id: "u1" }, session: { token: "ba-session-token" } },
    denied: null,
  })),
}));

const generateLessonWithGemini = vi.fn();
const resolveDoubtWithGemini = vi.fn();
vi.mock("@/lib/gemini-lesson-service", () => ({
  generateLessonWithGemini: (...args: unknown[]) => generateLessonWithGemini(...args),
  resolveDoubtWithGemini: (...args: unknown[]) => resolveDoubtWithGemini(...args),
}));

const synthesizeLessonChunkSpeech = vi.fn();
vi.mock("@/lib/elevenlabs-tts-service", () => ({
  synthesizeLessonChunkSpeech: (...args: unknown[]) => synthesizeLessonChunkSpeech(...args),
}));

import { POST as generateLesson } from "@/app/api/whiteboard/generate-lesson/route";
import { POST as resolveDoubt } from "@/app/api/whiteboard/resolve-doubt/route";
import { POST as synthesizeSpeech } from "@/app/api/whiteboard/synthesize-speech/route";

type BillingCall = { path: string; body: Record<string, unknown>; auth: string | null };
let billingCalls: BillingCall[] = [];
let checkReply: Record<string, unknown> | "down" = {};

function post(path: string, body: unknown): NextRequest {
  return new NextRequest(`http://localhost:3000${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  process.env.API_ORIGIN = "https://api.example.test";
  delete process.env.CREDITS_METERING;
  billingCalls = [];
  checkReply = { metered: true, allowed: true, cost: 30, balance: 200, reason: null };
  generateLessonWithGemini.mockReset().mockResolvedValue({ id: "L1", segments: [] });
  resolveDoubtWithGemini.mockReset().mockResolvedValue({ spokenText: "Because..." });
  synthesizeLessonChunkSpeech.mockReset().mockResolvedValue({ audioUrl: "data:audio/mpeg;base64,AA" });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const path = new URL(url).pathname;
      const headers = new Headers(init.headers);
      billingCalls.push({
        path,
        body: JSON.parse(String(init.body)),
        auth: headers.get("Authorization"),
      });
      if (path.endsWith("/check")) {
        if (checkReply === "down") return new Response("bad gateway", { status: 502 });
        return Response.json(checkReply);
      }
      return Response.json({ metered: true, charged: 30, shortfall: 0, balance: 170, repeat: false });
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("generate-lesson", () => {
  it("requires a lesson session id", async () => {
    const res = await generateLesson(post("/api/whiteboard/generate-lesson", { topic: "Motion" }));
    expect(res.status).toBe(400);
    expect(generateLessonWithGemini).not.toHaveBeenCalled();
  });

  it("checks, generates, then charges step 0 with the student's own session", async () => {
    const res = await generateLesson(
      post("/api/whiteboard/generate-lesson", { topic: "Motion", lessonSessionId: "wb-abc123-xyz" })
    );
    expect(res.status).toBe(200);
    expect(billingCalls.map((c) => c.path)).toEqual([
      "/api/v1/billing/credits/check",
      "/api/v1/billing/credits/charge",
    ]);
    expect(billingCalls[1].body).toEqual({
      action: "whiteboard_lesson_step",
      ref: "lesson:wb-abc123-xyz:0",
    });
    expect(billingCalls[0].auth).toBe("Bearer ba-session-token");
    // The lesson id is not passed on to the AI provider.
    expect(generateLessonWithGemini.mock.calls[0][0]).not.toHaveProperty("lessonSessionId");
  });

  it("refuses with 402 and never calls Gemini when out of credits", async () => {
    checkReply = { metered: true, allowed: false, cost: 30, balance: 10, reason: "INSUFFICIENT_CREDITS" };
    const res = await generateLesson(
      post("/api/whiteboard/generate-lesson", { topic: "Motion", lessonSessionId: "wb-abc123-xyz" })
    );
    expect(res.status).toBe(402);
    const body = await res.json();
    expect(body.code).toBe("INSUFFICIENT_CREDITS");
    expect(body.error).toContain("You need 30 credits");
    expect(generateLessonWithGemini).not.toHaveBeenCalled();
  });

  it("does not charge when generation fails", async () => {
    generateLessonWithGemini.mockRejectedValueOnce(new Error("Gemini down"));
    const res = await generateLesson(
      post("/api/whiteboard/generate-lesson", { topic: "Motion", lessonSessionId: "wb-abc123-xyz" })
    );
    expect(res.status).toBe(500);
    expect(billingCalls.map((c) => c.path)).toEqual(["/api/v1/billing/credits/check"]);
  });

  it("fails closed with 503 when the credit service is down", async () => {
    checkReply = "down";
    const res = await generateLesson(
      post("/api/whiteboard/generate-lesson", { topic: "Motion", lessonSessionId: "wb-abc123-xyz" })
    );
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe("CREDITS_UNAVAILABLE");
    expect(generateLessonWithGemini).not.toHaveBeenCalled();
  });

  it("fails closed when API_ORIGIN is missing, unless metering is explicitly off", async () => {
    delete process.env.API_ORIGIN;
    const closed = await generateLesson(
      post("/api/whiteboard/generate-lesson", { topic: "Motion", lessonSessionId: "wb-abc123-xyz" })
    );
    expect(closed.status).toBe(503);
    process.env.CREDITS_METERING = "off";
    const open = await generateLesson(
      post("/api/whiteboard/generate-lesson", { topic: "Motion", lessonSessionId: "wb-abc123-xyz" })
    );
    expect(open.status).toBe(200);
  });
});

describe("synthesize-speech", () => {
  const valid = {
    text: "Newton's first law says...",
    language: "English",
    lessonSessionId: "wb-abc123-xyz",
    stepIndex: 2,
  };

  it("only narrates lesson steps and caps the text length", async () => {
    const noStep = await synthesizeSpeech(
      post("/api/whiteboard/synthesize-speech", { text: "Hello", language: "English" })
    );
    expect(noStep.status).toBe(400);
    const tooLong = await synthesizeSpeech(
      post("/api/whiteboard/synthesize-speech", { ...valid, text: "a".repeat(2001) })
    );
    expect(tooLong.status).toBe(413);
    expect(synthesizeLessonChunkSpeech).not.toHaveBeenCalled();
  });

  it("charges the step under its own reference", async () => {
    const res = await synthesizeSpeech(post("/api/whiteboard/synthesize-speech", valid));
    expect(res.status).toBe(200);
    expect(billingCalls[0].body).toEqual({
      action: "whiteboard_lesson_step",
      ref: "lesson:wb-abc123-xyz:2",
    });
    expect(billingCalls[1].body).toEqual({
      action: "whiteboard_lesson_step",
      ref: "lesson:wb-abc123-xyz:2",
    });
  });

  it("refuses the step and skips ElevenLabs when the student cannot pay", async () => {
    checkReply = { metered: true, allowed: false, cost: 30, balance: 0, reason: "INSUFFICIENT_CREDITS" };
    const res = await synthesizeSpeech(post("/api/whiteboard/synthesize-speech", valid));
    expect(res.status).toBe(402);
    expect(synthesizeLessonChunkSpeech).not.toHaveBeenCalled();
  });

  it("maps the daily limit to 429", async () => {
    checkReply = { metered: true, allowed: false, cost: 30, balance: 900, reason: "DAILY_CAP_REACHED" };
    const res = await synthesizeSpeech(post("/api/whiteboard/synthesize-speech", valid));
    expect(res.status).toBe(429);
    expect((await res.json()).code).toBe("DAILY_CAP_REACHED");
  });
});

describe("resolve-doubt", () => {
  it("charges a spoken doubt with a unique reference after answering", async () => {
    const res = await resolveDoubt(post("/api/whiteboard/resolve-doubt", { doubtPrompt: "Why?" }));
    expect(res.status).toBe(200);
    expect(billingCalls[0].body).toEqual({ action: "voice_doubt" });
    expect(billingCalls[1].body.action).toBe("voice_doubt");
    expect(String(billingCalls[1].body.ref)).toMatch(/^doubt:[0-9a-f-]{36}$/);
  });

  it("refuses without calling Gemini when out of credits", async () => {
    checkReply = { metered: true, allowed: false, cost: 8, balance: 2, reason: "INSUFFICIENT_CREDITS" };
    const res = await resolveDoubt(post("/api/whiteboard/resolve-doubt", { doubtPrompt: "Why?" }));
    expect(res.status).toBe(402);
    expect(resolveDoubtWithGemini).not.toHaveBeenCalled();
  });
});
