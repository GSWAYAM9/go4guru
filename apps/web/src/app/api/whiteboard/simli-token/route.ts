import { requireSession } from "@/lib/require-session";
import { checkCredits } from "@/lib/credits";
import { NextResponse, type NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NILAA_DEFAULT_FACE_ID = "14c60d62-6ebf-424d-b626-1f4f91c33b04";

export async function POST(request: NextRequest) {
  const gate = await requireSession(request);
  if (gate.denied) return gate.denied;
  try {
    // Avatar minutes are paid for by lesson steps; a student with no credits left gets
    // the voice-only teacher instead of opening paid avatar sessions (ADR-030).
    const credits = await checkCredits(gate.session, "chat_message");
    if (credits.denied) return credits.denied;

    const apiKey = process.env.SIMLI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "SIMLI_API_KEY is not configured in server environment." },
        { status: 500 }
      );
    }

    let faceId = process.env.NEXT_PUBLIC_SIMLI_FACE_ID || NILAA_DEFAULT_FACE_ID;
    try {
      const body = await request.json().catch(() => ({}));
      if (body && typeof body.faceId === "string" && body.faceId.trim().length > 0) {
        faceId = body.faceId.trim();
      }
    } catch {
      // Ignore body parse errors if body is empty
    }

    const response = await fetch("https://api.simli.ai/compose/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-simli-api-key": apiKey,
      },
      body: JSON.stringify({
        faceId,
        handleSilence: true,
        maxSessionLength: 3600,
        maxIdleTime: 600,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Simli token generation failed:", response.status, errorText);
      return NextResponse.json(
        {
          error: `Simli API error (${response.status}): ${errorText || "Failed to create session token"}`,
        },
        { status: response.status }
      );
    }

    const data = (await response.json()) as { session_token: string; warnings?: string[] };

    if (!data.session_token) {
      return NextResponse.json(
        { error: "Simli API returned empty session token." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      session_token: data.session_token,
      faceId,
      warnings: data.warnings ?? [],
    });
  } catch (error) {
    console.error("Unhandled error creating Simli session token:", error);
    return NextResponse.json(
      { error: "Internal server error creating Simli session token." },
      { status: 500 }
    );
  }
}
