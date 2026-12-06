import { requireSession } from "@/lib/require-session";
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
    const body = (await request.json()) as LessonGenerationRequest;
    if (!body || !body.topic) {
      return NextResponse.json(
        { error: "A valid topic is required." },
        { status: 400 }
      );
    }

    const lesson = await generateLessonWithGemini(body);
    return NextResponse.json({ ok: true, lesson });
  } catch (error) {
    console.error("API error in generate-lesson:", error);
    return NextResponse.json(
      { error: "Failed to generate lesson content with Gemini." },
      { status: 500 }
    );
  }
}
