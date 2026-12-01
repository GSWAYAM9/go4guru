import { NextResponse, type NextRequest } from "next/server";
import {
  generateLessonWithGemini,
  type LessonGenerationRequest,
} from "@/lib/gemini-lesson-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Lesson generation retries several models within a ~52s budget; allow the function to finish.
export const maxDuration = 60;

export async function POST(request: NextRequest) {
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
