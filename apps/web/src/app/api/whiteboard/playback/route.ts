import { NextResponse, type NextRequest } from "next/server";
import { requireSession } from "@/lib/require-session";
import { parsePlaybackRequest, PlaybackConflictError } from "@/lib/whiteboard-playback";
import { updateWhiteboardPlayback } from "@/lib/whiteboard-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };

function hasSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * POST /api/whiteboard/playback — record that the student started, paused, resumed or ended
 * a whiteboard lesson, or how far they have got (ADR-028).
 *
 * Body: { action, sessionId, segmentIndex, segmentProgressMs, remainingSeconds, lesson? }.
 * Responses: 200 { activeSession }, 400 invalid body, 401 not signed in, 403 cross-origin,
 * 409 the action does not match the saved session.
 */
export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403, headers: NO_STORE });
  }
  const gate = await requireSession(request);
  if (gate.denied) return gate.denied;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400, headers: NO_STORE });
  }

  const parsed = parsePlaybackRequest(raw);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400, headers: NO_STORE });
  }

  try {
    const activeSession = await updateWhiteboardPlayback(gate.session.user.id, parsed.value);
    return NextResponse.json({ activeSession }, { headers: NO_STORE });
  } catch (err) {
    if (err instanceof PlaybackConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409, headers: NO_STORE });
    }
    console.error("[api/whiteboard/playback] failed to save playback state:", err);
    return NextResponse.json(
      { error: "Could not save lesson playback state." },
      { status: 500, headers: NO_STORE }
    );
  }
}
