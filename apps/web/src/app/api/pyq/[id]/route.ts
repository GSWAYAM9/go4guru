import { NextRequest, NextResponse } from "next/server";
import { getPyqQuestionById } from "@/lib/pyq-db";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
  } catch (error: any) {
    console.error("[api/pyq/[id]] Error retrieving question:", error);
    return NextResponse.json(
      { error: "Internal server error retrieving question", message: error?.message },
      { status: 500 }
    );
  }
}
