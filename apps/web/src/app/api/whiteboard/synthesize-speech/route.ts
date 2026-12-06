import { requireSession } from "@/lib/require-session";
import { NextResponse, type NextRequest } from "next/server";
import {
  synthesizeLessonChunkSpeech,
  type TTSGenerationRequest,
} from "@/lib/elevenlabs-tts-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const gate = await requireSession(request);
  if (gate.denied) return gate.denied;
  try {
    const body = (await request.json()) as TTSGenerationRequest;
    if (!body || !body.text) {
      return NextResponse.json(
        { error: "Text is required for narration synthesis." },
        { status: 400 }
      );
    }

    const result = await synthesizeLessonChunkSpeech(body);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("API error in synthesize-speech:", error);
    return NextResponse.json(
      { error: "Failed to synthesize speech with ElevenLabs." },
      { status: 500 }
    );
  }
}
