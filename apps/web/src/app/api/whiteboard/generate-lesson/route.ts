import { requireSession } from "@/lib/require-session";
import {
  chargeCredits,
  checkCredits,
  isValidLessonSessionId,
  lessonStepRef,
} from "@/lib/credits";
import { NextResponse, type NextRequest } from "next/server";
import {
  generateLessonWithGemini,
  type LessonGenerationRequest,
} from "@/lib/gemini-lesson-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Lesson generation (+ verification and one repair pass for JEE/NEET) runs within an ~80s budget.
export const maxDuration = 90;

export async function POST(request: NextRequest) {
  const gate = await requireSession(request);
  if (gate.denied) return gate.denied;
  try {
    const body = (await request.json()) as LessonGenerationRequest & {
      lessonSessionId?: unknown;
    };
    if (!body || !body.topic) {
      return NextResponse.json(
        { error: "A valid topic is required." },
        { status: 400 }
      );
    }
    if (!isValidLessonSessionId(body.lessonSessionId)) {
      return NextResponse.json(
        { error: "A lesson session id is required." },
        { status: 400 }
      );
    }

    // Writing the lesson pays for its first step (ADR-030); later steps are charged as
    // their narration is played.
    const ref = lessonStepRef(body.lessonSessionId, 0);
    const credits = await checkCredits(gate.session, "whiteboard_lesson_step", ref);
    if (credits.denied) return credits.denied;

    const { lessonSessionId: _ignored, ...lessonRequest } = body;
    void _ignored;
    const lesson = await generateLessonWithGemini(lessonRequest);
    await chargeCredits(gate.session, "whiteboard_lesson_step", ref);
    return NextResponse.json({ ok: true, lesson });
  } catch (error) {
    console.error("API error in generate-lesson:", error);
    return NextResponse.json(
      { error: "Failed to generate lesson content with Gemini." },
      { status: 500 }
    );
  }
}
