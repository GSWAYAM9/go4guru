import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { MathText } from "@/components/math-text";
import {
  getPyqOverview,
  queryPyqQuestions,
  getPyqQuestionById,
} from "@/lib/pyq-db";

describe("Nilaa AI PYQ & NCERT Master Question Bank", () => {
  it("loads global overview with 46,000+ questions across all 12 sections", () => {
    const overview = getPyqOverview();

    expect(overview.totalQuestions).toBeGreaterThanOrEqual(46000);
    expect(overview.totalVariants).toBeGreaterThanOrEqual(1000);
    expect(overview.tracks.length).toBe(12);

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
    expect(jee?.totalQuestions).toBe(10003);

    // Check NEET UG has 10,000 questions
    const neet = overview.tracks.find((t) => t.trackKey === "neet_ug");
    expect(neet?.totalQuestions).toBe(10002);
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
      track: "cbse_10",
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
    expect(isUntaggedChapter("Mixed chapters (Hindi medium)")).toBe(true);
    expect(isUntaggedChapter("Relations and Functions")).toBe(false);
  });
});

describe("NCERT Solutions and CBSE Board PYQ sections", () => {
  it("keeps NCERT solutions for Classes 6-12 apart from Class 10/12 board papers", () => {
    for (const n of [6, 7, 8, 9, 10, 11, 12]) {
      const res = queryPyqQuestions({ track: `class_${n}`, limit: 50 });
      expect(res.total).toBeGreaterThan(0);
      expect(res.questions.every((q) => q.category === "NCERT Solutions")).toBe(true);
    }
    expect(queryPyqQuestions({ track: "class_10", limit: 1 }).total).toBe(1437);
    expect(queryPyqQuestions({ track: "class_12", limit: 1 }).total).toBe(3837);
    for (const [track, total] of [
      ["cbse_10", 5028],
      ["cbse_12", 5029],
    ] as const) {
      const res = queryPyqQuestions({ track, limit: 50 });
      expect(res.total).toBe(total);
      expect(res.questions.every((q) => q.category.startsWith("CBSE Board"))).toBe(true);
    }
  });

  it("labels each section distinctly in the overview", () => {
    const labels = Object.fromEntries(getPyqOverview().tracks.map((t) => [t.trackKey, t.trackLabel]));
    expect(labels.class_10).toBe("Class 10 NCERT Solutions");
    expect(labels.cbse_10).toBe("Class 10 CBSE Board PYQ");
    expect(labels.class_6).toBe("Class 6 NCERT Solutions");
  });
});

describe("JEE Advanced track", () => {
  it("is a separate track of official JEE Advanced / IIT-JEE papers with options parsed", async () => {
    const { getPyqFacets } = await import("@/lib/pyq-db");
    const res = queryPyqQuestions({ track: "jee_advanced", limit: 50 });
    expect(res.total).toBe(3670);
    expect(
      res.questions.every((q) =>
        ["JEE Advanced Official PYQ", "IIT-JEE Official PYQ"].includes(q.category)
      )
    ).toBe(true);
    const mcqs = queryPyqQuestions({ track: "jee_advanced", questionType: "MCQ", limit: 200 })
      .questions;
    const withFour = mcqs.filter((q) => q.options?.length === 4).length;
    expect(withFour / mcqs.length).toBeGreaterThan(0.95);
    const facets = getPyqFacets({ track: "jee_advanced", subject: "Physics" });
    expect(facets.chapters.every((c) => c.subject === "Physics" && c.track === "jee_advanced")).toBe(true);
    expect(facets.years.some((y) => y.year === "2006")).toBe(true);
  });
});

describe("diagram placeholders", () => {
  it("are split into images so they are not shown as raw text", async () => {
    const { splitDiagrams } = await import("@/components/pyq/PyqRichText");
    const segs = splitDiagrams(
      "Find x.\n [Diagram: Paper Q2 English (https://cdn.example.org/a/file.png)] \nThen y."
    );
    expect(segs.map((s) => s.kind)).toEqual(["text", "image", "text"]);
    expect(segs[1]).toMatchObject({ kind: "image", src: "https://cdn.example.org/a/file.png" });
    expect(splitDiagrams("no figure")).toEqual([{ kind: "text", value: "no figure" }]);
    // Only https links become images.
    expect(splitDiagrams("[Diagram: x (javascript:alert(1))]")[0].kind).toBe("text");
  });
  it("never shows publisher branding (ALLEN, Vedantu, examside) to students", () => {
    const brand = /\b(?:ALLEN|Vedantu)\b|vedantu|examside|examgoal|Print Module|ADPL/i;
    const scientificTerm = /Allen(?:'|’|\\u2019)s (?:rule|law)/gi;
    const tracks = getPyqOverview().tracks.map((t) => t.trackKey);
    let checked = 0;
    for (const track of tracks) {
      for (let page = 1; page <= 3; page++) {
        const res = queryPyqQuestions({ track, page, limit: 100 });
        for (const q of res.questions) {
          const json = JSON.stringify(q).replace(scientificTerm, "");
          expect(json, `${q.id} leaks a publisher name`).not.toMatch(brand);
          expect(q).not.toHaveProperty("source_provider");
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(3000);
    // Searching for a publisher finds nothing.
    expect(queryPyqQuestions({ search: "Vedantu", limit: 1 }).total).toBe(0);
  });

  it("opens questions saved under pre-rename ids", async () => {
    const { currentPyqId } = await import("@/lib/pyq-ids");
    expect(currentPyqId("cbse-allen-g6-034143")).toBe("cbse-ncert-g6-034143");
    expect(currentPyqId("ncert-vedantu-10-bd902cea")).toBe("ncert-10-bd902cea");
    expect(currentPyqId("cbse-c8pdf-041031")).toBe("cbse-c8pdf-041031");
    expect(getPyqQuestionById("ncert-vedantu-10-bd902cea")?.id).toBe("ncert-10-bd902cea");
  });

  it("removes publisher marketing rows that were not real questions", () => {
    expect(queryPyqQuestions({ search: "Prepared by ALLEN", limit: 1 }).total).toBe(0);
    expect(queryPyqQuestions({ search: "Chapter-wise Class 12 Physics NCERT Solutions", limit: 1 }).total).toBe(0);
  });

  it("keeps solution-website page content (adverts, FAQs, menus) out of answers", () => {
    for (const phrase of [
      "Free PDF Download",
      "FAQs on NCERT Solutions",
      "Privacy policy Terms and conditions",
      "Other Chapters:-",
      "Key Features of NCERT Solutions",
    ]) {
      expect(queryPyqQuestions({ search: phrase, limit: 1 }).total, phrase).toBe(0);
    }
    // Rows whose only "answer" was a site menu are gone; answers hidden in the question are kept.
    expect(getPyqQuestionById("cbse-ncert-g7-034678")).toBeNull();
    const rescued = getPyqQuestionById("cbse-ncert-g7-034725");
    expect(rescued?.question_text).not.toMatch(/\bAns\./);
    expect(rescued?.correct_answer).toMatch(/greenhouses/);
  });

  it("serves figures from go4guru's own figure route", async () => {
    const { hideFigureHosts, figureUpstreamUrl } = await import("@/lib/pyq-figures");
    expect(hideFigureHosts("[Diagram: Q1 (https://app-content.cdn.examgoal.net/image/abc/file.png)]")).toBe(
      "[Diagram: Q1 (/api/pyq/figure/a/image/abc/file.png)]"
    );
    expect(hideFigureHosts("https://cdn.mathpix.com/x.png")).toBe("https://cdn.mathpix.com/x.png");
    expect(figureUpstreamUrl("a", ["image", "abc", "file.png"])).toBe(
      "https://app-content.cdn.examgoal.net/image/abc/file.png"
    );
    // Unknown hosts and path tricks are refused.
    expect(figureUpstreamUrl("zz", ["file.png"])).toBeNull();
    expect(figureUpstreamUrl("a", ["..", "etc", "passwd"])).toBeNull();
    expect(figureUpstreamUrl("a", ["image?x=1"])).toBeNull();
    expect(figureUpstreamUrl("a", [])).toBeNull();

    const { splitDiagrams } = await import("@/components/pyq/PyqRichText");
    const segs = splitDiagrams("See [Diagram: Q1 (/api/pyq/figure/a/image/abc/file.png)] above");
    expect(segs[1]).toMatchObject({ kind: "image", src: "/api/pyq/figure/a/image/abc/file.png" });

    const withFigure = queryPyqQuestions({ track: "jee_main", search: "Diagram:", limit: 5 });
    expect(withFigure.total).toBeGreaterThan(0);
    for (const q of withFigure.questions) {
      expect(q.question_text + (q.detailed_solution ?? "")).toContain("/api/pyq/figure/");
    }
  });
});
