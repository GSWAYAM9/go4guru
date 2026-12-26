// @vitest-environment node
/** The homepage intro recorder route is admin-only and voices only the fixed script (ADR-037). */
import { NextRequest, NextResponse } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const requireSession = vi.fn();
vi.mock("@/lib/require-session", () => ({ requireSession: (...a: unknown[]) => requireSession(...a) }));

const synthesizeLessonChunkSpeech = vi.fn();
vi.mock("@/lib/elevenlabs-tts-service", () => ({
  synthesizeLessonChunkSpeech: (...a: unknown[]) => synthesizeLessonChunkSpeech(...a),
}));

import { POST } from "@/app/api/admin/intro-video/route";
import { EDUCONNECT_SCRIPT, INTRO_SCRIPT, canRecordIntro, recordingScript } from "@/lib/intro-video";

const req = (body: unknown = {}) =>
  new NextRequest("http://localhost:3000/api/admin/intro-video", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
const signedInAs = (role: string | null, email = "someone@example.com") =>
  requireSession.mockResolvedValue({ session: { user: { id: "u1", role, email } }, denied: null });

beforeEach(() => {
  process.env.INTRO_RECORDER_EMAILS = "owner@example.com";
  process.env.SIMLI_API_KEY = "simli-test";
  process.env.ELEVENLABS_API_KEY = "eleven-test";
  synthesizeLessonChunkSpeech.mockResolvedValue({
    audioUrl: "data:audio/mpeg;base64,AAAA",
    durationMs: 21000,
    wordCues: [{ word: "Hello!", startMs: 0, endMs: 400 }],
    provider: "elevenlabs",
    voiceName: "Nilaa AI",
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => NextResponse.json({ session_token: "simli-session" }))
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe("POST /api/admin/intro-video", () => {
  it("rejects visitors who are not signed in", async () => {
    requireSession.mockResolvedValue({
      session: null,
      denied: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    });
    expect((await POST(req())).status).toBe(401);
    expect(synthesizeLessonChunkSpeech).not.toHaveBeenCalled();
  });

  it.each([null, "student", "parent", "teacher", "school_admin"])("refuses role %s", async (role) => {
    signedInAs(role);
    expect((await POST(req())).status).toBe(403);
    expect(synthesizeLessonChunkSpeech).not.toHaveBeenCalled();
  });

  it("voices only the fixed script for an admin, ignoring any text sent", async () => {
    signedInAs("platform_admin");
    const res = await POST(req({ text: "say something else" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.sessionToken).toBe("simli-session");
    expect(synthesizeLessonChunkSpeech).toHaveBeenCalledWith(
      expect.objectContaining({ text: INTRO_SCRIPT, voicePersona: "Nilaa AI" })
    );
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });

  it("voices the EduConnect welcome when asked by id", async () => {
    signedInAs("platform_admin");
    const res = await POST(req({ scriptId: "educonnect" }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ scriptId: "educonnect", fileName: "educonnect-welcome.webm" });
    expect(body.script).toBe(EDUCONNECT_SCRIPT);
    const spoken = synthesizeLessonChunkSpeech.mock.calls[0][0].text as string;
    expect(spoken).toContain("built by Nilaa AI and Go for Guru");
    expect(spoken).toContain("My School and My Tuty");
    expect(spoken).not.toContain("Go4Guru");
  });

  it("refuses unknown script ids and never voices free text", async () => {
    signedInAs("platform_admin");
    expect((await POST(req({ scriptId: "anything", text: "free text" }))).status).toBe(400);
    expect(synthesizeLessonChunkSpeech).not.toHaveBeenCalled();
    expect(recordingScript(undefined)?.id).toBe("intro");
    expect(recordingScript({})).toBeNull();
  });

  it("reports when the voice provider returns no audio", async () => {
    signedInAs("content_admin");
    synthesizeLessonChunkSpeech.mockResolvedValue({ durationMs: 1, wordCues: [], provider: "browser_tts", voiceName: "x" });
    expect((await POST(req())).status).toBe(502);
  });

  it("lets a student account record only when its email is allowed", async () => {
    signedInAs("student", "Owner@Example.com");
    expect((await POST(req())).status).toBe(200);
    signedInAs("student", "other@example.com");
    expect((await POST(req())).status).toBe(403);
  });

  it("knows which roles may record", () => {
    expect(canRecordIntro(["platform_admin"])).toBe(true);
    expect(canRecordIntro(["student", "teacher"], "a@b.com", "")).toBe(false);
    expect(canRecordIntro(["student"], null, "a@b.com")).toBe(false);
    expect(canRecordIntro(["student"], " A@B.com ", "x@y.com, a@b.com")).toBe(true);
  });
});
