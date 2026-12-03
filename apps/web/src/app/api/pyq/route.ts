import { NextRequest, NextResponse } from "next/server";
import { getPyqFacets, getPyqOverview, queryPyqQuestions } from "@/lib/pyq-db";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    if (searchParams.get("overview") === "true") {
      const overview = getPyqOverview();
      return NextResponse.json(overview);
    }

    const track = searchParams.get("track") || undefined;
    const subject = searchParams.get("subject") || undefined;

    if (searchParams.get("facets") === "true") {
      return NextResponse.json(getPyqFacets({ track, subject }));
    }
    const chapter = searchParams.get("chapter") || undefined;
    const difficulty = searchParams.get("difficulty") || undefined;
    const questionType = searchParams.get("questionType") || undefined;
    const year = searchParams.get("year") || undefined;
    const search = searchParams.get("search") || undefined;
    const hasVariantsOnly = searchParams.get("hasVariantsOnly") === "true";
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "20", 10);

    const result = queryPyqQuestions({
      track,
      subject,
      chapter,
      difficulty,
      questionType,
      year,
      search,
      hasVariantsOnly,
      page,
      limit,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("[api/pyq] Error processing request:", error);
    return NextResponse.json(
      { error: "Internal server error querying PYQ questions", message: error?.message },
      { status: 500 }
    );
  }
}
