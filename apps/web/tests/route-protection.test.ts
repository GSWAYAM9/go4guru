/**
 * Login is required for every page except the public list, and for every data or paid-AI
 * API route (ADR-027). These tests fail if a page or route is reachable without a session.
 */
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getSession = vi.fn();
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: (...args: unknown[]) => getSession(...args) } },
  ensureAuthSchemaReady: async () => undefined,
}));

import { isProtectedPath } from "@/lib/auth-helpers";
import { middleware } from "@/middleware";

function req(url: string, init?: { method?: string; body?: string; cookie?: string }) {
  const headers = new Headers({ "content-type": "application/json" });
  if (init?.cookie) headers.set("cookie", init.cookie);
  return new NextRequest(new URL(url, "https://go4guru.test"), {
    method: init?.method ?? "GET",
    body: init?.body,
    headers,
  });
}

describe("page protection (deny by default)", () => {
  it("keeps only the home and sign-in pages public", () => {
    for (const p of [
      "/",
      "/login",
      "/register",
      "/signup",
      "/forgot-password",
      "/reset-password",
      "/verify-email",
      "/auth/oauth-complete",
    ]) {
      expect(isProtectedPath(p), p).toBe(false);
    }
    for (const p of [
      "/pyq",
      "/pyq/cbse-1",
      "/curriculum",
      "/whiteboard",
      "/languages",
      "/practice",
      "/dashboard",
      "/a-page-added-later",
    ]) {
      expect(isProtectedPath(p), p).toBe(true);
    }
  });

  it("redirects a signed-out visitor from the question bank to login and back", () => {
    const res = middleware(req("/pyq?exam=jee"));
    expect(res.status).toBe(307);
    const to = new URL(res.headers.get("location") ?? "");
    expect(to.pathname).toBe("/login");
    expect(to.searchParams.get("next")).toBe("/pyq?exam=jee");
  });

  it("lets a signed-in visitor through and leaves public pages alone", () => {
    const signedIn = middleware(req("/pyq", { cookie: "better-auth.session_token=abc" }));
    expect(signedIn.headers.get("location")).toBeNull();
    expect(middleware(req("/")).headers.get("location")).toBeNull();
    expect(middleware(req("/login")).headers.get("location")).toBeNull();
  });
});

describe("API routes refuse requests without a session", () => {
  beforeEach(() => getSession.mockResolvedValue(null));
  afterEach(() => vi.clearAllMocks());

  const jsonBody = JSON.stringify({ text: "x", topic: "x", imageBase64: "data:image/jpeg;base64,AA==" });
  const routes: Array<[string, () => Promise<Response>]> = [
    ["GET /api/pyq", async () => (await import("@/app/api/pyq/route")).GET(req("/api/pyq"))],
    [
      "GET /api/pyq/[id]",
      async () =>
        (await import("@/app/api/pyq/[id]/route")).GET(req("/api/pyq/x"), {
          params: Promise.resolve({ id: "x" }),
        } as never),
    ],
    [
      "GET /api/pyq/figure",
      async () =>
        (await import("@/app/api/pyq/figure/[key]/[...path]/route")).GET(req("/api/pyq/figure/a/b.png"), {
          params: Promise.resolve({ key: "a", path: ["b.png"] }),
        }),
    ],
    [
      "POST /api/whiteboard/generate-lesson",
      async () =>
        (await import("@/app/api/whiteboard/generate-lesson/route")).POST(
          req("/api/whiteboard/generate-lesson", { method: "POST", body: jsonBody })
        ),
    ],
    [
      "POST /api/whiteboard/resolve-doubt",
      async () =>
        (await import("@/app/api/whiteboard/resolve-doubt/route")).POST(
          req("/api/whiteboard/resolve-doubt", { method: "POST", body: jsonBody })
        ),
    ],
    [
      "POST /api/whiteboard/simli-token",
      async () =>
        (await import("@/app/api/whiteboard/simli-token/route")).POST(
          req("/api/whiteboard/simli-token", { method: "POST", body: "{}" })
        ),
    ],
    [
      "POST /api/whiteboard/synthesize-speech",
      async () =>
        (await import("@/app/api/whiteboard/synthesize-speech/route")).POST(
          req("/api/whiteboard/synthesize-speech", { method: "POST", body: jsonBody })
        ),
    ],
    [
      "POST /api/whiteboard/transcribe-audio",
      async () =>
        (await import("@/app/api/whiteboard/transcribe-audio/route")).POST(
          req("/api/whiteboard/transcribe-audio", { method: "POST", body: jsonBody })
        ),
    ],
    [
      "POST /api/whiteboard/playback",
      async () =>
        (await import("@/app/api/whiteboard/playback/route")).POST(
          req("/api/whiteboard/playback", {
            method: "POST",
            body: JSON.stringify({ action: "pause", sessionId: "wb-x-1234" }),
          })
        ),
    ],
    [
      "POST /api/whiteboard/save-avatar",
      async () =>
        (await import("@/app/api/whiteboard/save-avatar/route")).POST(
          req("/api/whiteboard/save-avatar", { method: "POST", body: jsonBody })
        ),
    ],
  ];

  for (const [name, call] of routes) {
    it(`${name} returns 401`, async () => {
      const res = await call();
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toBe("no-store");
    });
  }

  it("save-avatar is switched off in production even when signed in", async () => {
    vi.stubEnv("NODE_ENV", "production");
    getSession.mockResolvedValue({ user: { id: "u1" } });
    const { POST } = await import("@/app/api/whiteboard/save-avatar/route");
    const res = await POST(req("/api/whiteboard/save-avatar", { method: "POST", body: jsonBody }));
    expect(res.status).toBe(404);
    vi.unstubAllEnvs();
  });
});

describe("requireSession fails closed", () => {
  it("denies when the session store throws", async () => {
    getSession.mockRejectedValueOnce(new Error("database unreachable"));
    const { requireSession } = await import("@/lib/require-session");
    const gate = await requireSession(req("/api/pyq"));
    expect(gate.denied?.status).toBe(401);
  });
});
