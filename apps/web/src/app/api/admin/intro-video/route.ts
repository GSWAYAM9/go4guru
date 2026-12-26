import { NextResponse, type NextRequest } from "next/server";
import { requireSession } from "@/lib/require-session";
import { parseUserRoles } from "@/lib/auth-helpers";
import { synthesizeLessonChunkSpeech } from "@/lib/elevenlabs-tts-service";
import { canRecordIntro, recordingScript } from "@/lib/intro-video";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NILAA_DEFAULT_FACE_ID = "14c60d62-6ebf-424d-b626-1f4f91c33b04";
const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Admin-only: returns the voiced intro script and a Simli session token so an admin can
 * record the homepage video in the browser. Students and anonymous visitors get 401/403.
 */
export async function POST(request: NextRequest) {
  const gate = await requireSession(request);
  if (gate.denied) return gate.denied;
  const user = gate.session.user as { role?: string | null; email?: string | null };
  const roles = parseUserRoles(user.role);
  if (!canRecordIntro(roles, user.email)) {
    return NextResponse.json(
      { error: "You are not allowed to record the intro video." },
      { status: 403, headers: NO_STORE }
    );
  }

  const body = (await request.json().catch(() => ({}))) as { scriptId?: unknown };
  const script = recordingScript(body.scriptId);
  if (!script) {
    return NextResponse.json({ error: "Unknown script." }, { status: 400, headers: NO_STORE });
  }

  const simliKey = process.env.SIMLI_API_KEY;
  if (!simliKey || !process.env.ELEVENLABS_API_KEY) {
    return NextResponse.json(
      { error: "Voice or avatar provider is not configured." },
      { status: 503, headers: NO_STORE }
    );
  }

  const speech = await synthesizeLessonChunkSpeech({
    text: script.spoken,
    voicePersona: "Nilaa AI",
    language: "English",
  });
  if (!speech.audioUrl || speech.provider === "browser_tts") {
    return NextResponse.json(
      { error: "The voice provider did not return audio." },
      { status: 502, headers: NO_STORE }
    );
  }

  const faceId = process.env.NEXT_PUBLIC_SIMLI_FACE_ID || NILAA_DEFAULT_FACE_ID;
  const tokenRes = await fetch("https://api.simli.ai/compose/token", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-simli-api-key": simliKey },
    body: JSON.stringify({ faceId, handleSilence: true, maxSessionLength: 900, maxIdleTime: 180 }),
  });
  const token = tokenRes.ok ? ((await tokenRes.json()) as { session_token?: string }) : null;
  if (!token?.session_token) {
    return NextResponse.json(
      { error: `Avatar provider error (${tokenRes.status}).` },
      { status: 502, headers: NO_STORE }
    );
  }

  return NextResponse.json(
    {
      scriptId: script.id,
      script: script.text,
      fileName: script.fileName,
      audioUrl: speech.audioUrl,
      durationMs: speech.durationMs,
      wordCues: speech.wordCues,
      sessionToken: token.session_token,
    },
    { headers: NO_STORE }
  );
}
