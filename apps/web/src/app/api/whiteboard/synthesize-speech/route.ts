import { requireSession } from "@/lib/require-session";
import {
  chargeCredits,
  checkCredits,
  isValidLessonSessionId,
  lessonStepRef,
} from "@/lib/credits";
import { NextResponse, type NextRequest } from "next/server";
import {
  synthesizeLessonChunkSpeech,
  type TTSGenerationRequest,
} from "@/lib/elevenlabs-tts-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Lesson narration is 70–130 words per step; this cap leaves room for other languages.
const MAX_NARRATION_CHARS = 2000;
const MAX_STEP_INDEX = 20;

export async function POST(request: NextRequest) {
  const gate = await requireSession(request);
  if (gate.denied) return gate.denied;
  try {
    const body = (await request.json()) as TTSGenerationRequest & {
      lessonSessionId?: unknown;
      stepIndex?: unknown;
    };
    if (!body || !body.text) {
      return NextResponse.json(
        { error: "Text is required for narration synthesis." },
        { status: 400 }
      );
    }
    const stepIndex = Number(body.stepIndex);
    if (
      !isValidLessonSessionId(body.lessonSessionId) ||
      !Number.isInteger(stepIndex) ||
      stepIndex < 0 ||
      stepIndex > MAX_STEP_INDEX
    ) {
      return NextResponse.json(
        { error: "Narration must belong to a lesson step." },
        { status: 400 }
      );
    }
    if (body.text.length > MAX_NARRATION_CHARS) {
      return NextResponse.json({ error: "Narration text is too long." }, { status: 413 });
    }

    // Each lesson step is charged once (ADR-030); replaying a step's narration is free up to
    // the repeat limit.
    const ref = lessonStepRef(body.lessonSessionId, stepIndex);
    const credits = await checkCredits(gate.session, "whiteboard_lesson_step", ref);
    if (credits.denied) return credits.denied;

    const { lessonSessionId: _id, stepIndex: _step, ...ttsRequest } = body;
    void _id;
    void _step;
    const result = await synthesizeLessonChunkSpeech(ttsRequest);
    await chargeCredits(gate.session, "whiteboard_lesson_step", ref);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("API error in synthesize-speech:", error);
    return NextResponse.json(
      { error: "Failed to synthesize speech with ElevenLabs." },
      { status: 500 }
    );
  }
}
