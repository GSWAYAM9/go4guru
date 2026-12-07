import { randomUUID } from "node:crypto";
import { requireSession } from "@/lib/require-session";
import { chargeCredits, checkCredits } from "@/lib/credits";
import { NextResponse, type NextRequest } from "next/server";
import {
  resolveDoubtWithGemini,
  type DoubtResolutionRequest,
} from "@/lib/gemini-lesson-service";
import { synthesizeLessonChunkSpeech } from "@/lib/elevenlabs-tts-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const gate = await requireSession(request);
  if (gate.denied) return gate.denied;
  try {
    const body = (await request.json()) as DoubtResolutionRequest;
    if (!body || !body.doubtPrompt) {
      return NextResponse.json(
        { error: "Doubt prompt query is required." },
        { status: 400 }
      );
    }

    // A doubt answered aloud during a lesson is a spoken doubt (ADR-030).
    const credits = await checkCredits(gate.session, "voice_doubt");
    if (credits.denied) return credits.denied;

    const resolution = await resolveDoubtWithGemini(body);

    // Also synthesize speech for the teacher's doubt response with timestamp cues in the detected language
    let audioUrl: string | undefined;
    let wordCues: any = undefined;
    let charCues: any = undefined;
    const speechLang = resolution.detectedLanguage || body.teachingLanguage || "English";
    try {
      const speech = await synthesizeLessonChunkSpeech({
        text: resolution.spokenText,
        language: speechLang,
        voicePersona: (body.teacherPersona as any) || "Nilaa AI",
      });
      audioUrl = speech.audioUrl;
      wordCues = speech.wordCues;
      charCues = speech.charCues;
    } catch {
      // Audio synthesis fallback
    }

    await chargeCredits(gate.session, "voice_doubt", `doubt:${randomUUID()}`);

    return NextResponse.json({
      ok: true,
      ...resolution,
      audioUrl,
      wordCues,
      charCues,
    });
  } catch (error) {
    console.error("API error in resolve-doubt:", error);
    return NextResponse.json(
      { error: "Failed to resolve doubt with Gemini." },
      { status: 500 }
    );
  }
}
