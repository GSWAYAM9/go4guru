import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { MathText } from "@/components/math-text";
import {
  getPyqOverview,
  queryPyqQuestions,
  getPyqQuestionById,
} from "@/lib/pyq-db";

describe("Go4Guru PYQ & NCERT Master Question Bank", () => {
  it("loads global overview with 37,000+ authentic questions across all 9 tracks", () => {
    const overview = getPyqOverview();

    expect(overview.totalQuestions).toBeGreaterThanOrEqual(37000);
    expect(overview.totalVariants).toBeGreaterThanOrEqual(1000);
    expect(overview.tracks.length).toBeGreaterThanOrEqual(9);

    const trackKeys = overview.tracks.map((t) => t.trackKey);
    expect(trackKeys).toContain("jee_main");
    expect(trackKeys).toContain("neet_ug");
    expect(trackKeys).toContain("class_10");
    expect(trackKeys).toContain("class_12");
    expect(trackKeys).toContain("class_6");
    expect(trackKeys).toContain("class_7");
    expect(trackKeys).toContain("class_8");
    expect(trackKeys).toContain("class_9");
    expect(trackKeys).toContain("class_11");

    // Check JEE Main has 10,000 questions
    const jee = overview.tracks.find((t) => t.trackKey === "jee_main");
    expect(jee?.totalQuestions).toBe(10000);

    // Check NEET UG has 10,000 questions
    const neet = overview.tracks.find((t) => t.trackKey === "neet_ug");
    expect(neet?.totalQuestions).toBe(10000);
  });

  it("filters JEE Main questions by Mathematics subject and chapter", () => {
    const res = queryPyqQuestions({
      track: "jee_main",
      subject: "Mathematics",
      chapter: "Quadratic Equations",
      limit: 10,
    });

    expect(res.total).toBeGreaterThan(0);
    expect(res.questions.length).toBeGreaterThan(0);
    expect(res.questions[0].exam_track).toBe("jee_main");
    expect(res.questions[0].subject).toBe("Mathematics");
    expect(res.questions[0].chapter).toBe("Quadratic Equations");
    expect(res.questions[0].question_text).toBeTruthy();
  });

  it("filters NEET UG questions by Biology and validates option choices", () => {
    const res = queryPyqQuestions({
      track: "neet_ug",
      subject: "Biology",
      limit: 5,
    });

    expect(res.total).toBeGreaterThan(0);
    expect(res.questions.length).toBeGreaterThan(0);
    expect(res.questions[0].exam_track).toBe("neet_ug");
    expect(res.questions[0].subject).toBe("Biology");
    expect(res.questions[0].options.length).toBeGreaterThan(0);
  });

  it("retrieves Class 10 CBSE parent archetype questions with 20 similar variations", () => {
    const res = queryPyqQuestions({
      track: "class_10",
      hasVariantsOnly: true,
      limit: 5,
    });

    expect(res.total).toBeGreaterThan(0);
    const parentQ = res.questions[0];
    expect(parentQ.has_variants).toBe(true);
    expect(parentQ.variant_count).toBeGreaterThanOrEqual(20);
    expect(parentQ.variants.length).toBeGreaterThanOrEqual(20);

    // Validate a specific variant has variation key and question
    const firstVar = parentQ.variants[0];
    expect(firstVar.variant_id).toBeTruthy();
    expect(firstVar.variant_question).toBeTruthy();
    expect(firstVar.variant_answer).toBeTruthy();
  });

  it("fetches single question by ID with solution and provenance", () => {
    // Get sample question id
    const res = queryPyqQuestions({ track: "class_10", limit: 1 });
    expect(res.questions.length).toBe(1);

    const qid = res.questions[0].id;
    const detail = getPyqQuestionById(qid);

    expect(detail).not.toBeNull();
    expect(detail?.id).toBe(qid);
    expect(detail?.question_text).toBe(res.questions[0].question_text);
    expect(detail?.detailed_solution).toBeTruthy();
  });

  it("performs full-text search across question text and concepts", () => {
    const res = queryPyqQuestions({
      search: "Stomata",
      limit: 5,
    });

    expect(res.total).toBeGreaterThan(0);
    expect(res.questions.some((q) => q.question_text.toLowerCase().includes("stomata") || q.chapter.toLowerCase().includes("stomata") || q.topic?.toLowerCase().includes("stomata"))).toBe(true);
  });

  it("renders LaTeX math formulas and symbols cleanly using MathText", () => {
    const { container } = render(
      <MathText text="Find the roots of $ax^2 + bx + c = 0$ where $x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$." />
    );

    // KaTeX spans should be present
    expect(container.querySelector(".katex")).not.toBeNull();
    expect(container.textContent).toContain("Find the roots of");
  });
});

describe("PYQ filter facets", () => {
  it("offers only the selected subject's chapters, with untagged buckets last", async () => {
    const { getPyqFacets } = await import("@/lib/pyq-db");
    const maths = getPyqFacets({ track: "jee_main", subject: "Mathematics" });
    expect(maths.chapters.length).toBeGreaterThan(0);
    expect(maths.chapters.every((c) => c.subject === "Mathematics" && c.track === "jee_main")).toBe(true);
    expect(maths.chapters.some((c) => c.name === "Some Basic Concepts Of Chemistry")).toBe(false);
    const firstUntagged = maths.chapters.findIndex((c) => c.untagged);
    if (firstUntagged >= 0) {
      expect(maths.chapters.slice(firstUntagged).every((c) => c.untagged)).toBe(true);
    }
    // Chapter counts add up to the subject's question count for the track.
    const total = queryPyqQuestions({ track: "jee_main", subject: "Mathematics", limit: 1 }).total;
    expect(maths.chapters.reduce((n, c) => n + c.count, 0)).toBe(total);
    // Subjects stay listed for the whole track so the user can switch.
    expect(maths.subjects.map((s) => s.name)).toEqual(expect.arrayContaining(["Physics", "Chemistry"]));
    expect(maths.questionTypes.length).toBeGreaterThan(0);
  });

  it("flags import buckets that are not real chapters", async () => {
    const { isUntaggedChapter } = await import("@/lib/pyq-db");
    expect(isUntaggedChapter("Curriculum Focus")).toBe(true);
    expect(isUntaggedChapter("Chemistry Core")).toBe(true);
    expect(isUntaggedChapter("Relations and Functions")).toBe(false);
  });
});
