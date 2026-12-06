import { requireSession } from "@/lib/require-session";
import { NextRequest, NextResponse } from "next/server";
import { getPyqQuestionById } from "@/lib/pyq-db";

// Signed-in data: never statically cached or shared between visitors (ADR-027).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const gate = await requireSession(request);
  if (gate.denied) return gate.denied;
  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json({ error: "Question ID is required" }, { status: 400 });
    }

    const question = getPyqQuestionById(id);
    if (!question) {
      return NextResponse.json({ error: "Question not found" }, { status: 404 });
    }

    return NextResponse.json(question);
  } catch (error: unknown) {
    console.error("[api/pyq/[id]] Error retrieving question:", error);
    return NextResponse.json(
      { error: "Internal server error retrieving question" },
      { status: 500 }
    );
  }
}
