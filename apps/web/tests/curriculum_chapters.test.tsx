import type { BookNode, CurriculumTreeResponse } from "@go4guru/contracts";
import { render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  booksFor,
  buildStudentChapters,
  curriculumHref,
  parseGradeNumber,
  subjectsWithBooks,
} from "@/lib/curriculum-chapters";
import { getSubjectsForGrade, withoutRetiredSubjects } from "@/lib/onboarding-logic";

const replace = vi.fn();
let searchParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
  usePathname: () => "/curriculum",
  useSearchParams: () => searchParams,
}));

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ token: null, user: null }),
}));

const fetchCurriculumTree = vi.fn();
vi.mock("@/lib/api-client", () => ({
  ApiClientError: class extends Error {},
  fetchCurriculumTree: (...args: unknown[]) => fetchCurriculumTree(...args),
}));

let seq = 0;
function book(grade: number, subject: string, title: string, chapters: string[]): BookNode {
  seq += 1;
  return {
    id: `book-${seq}`,
    grade_id: `g${grade}`,
    grade_label: `Class ${grade}`,
    subject_id: `s-${subject}`,
    subject_name: subject,
    title,
    publisher: "NCERT",
    official_source_url: null,
    edition_year: null,
    // Deliberately out of order: the UI must still list chapters by sequence.
    chapters: chapters
      .map((t, i) => ({
        id: `${title}-ch${i + 1}`,
        sequence_no: i + 1,
        code: `C${i + 1}`,
        title: t,
        summary: null,
        topics: [],
      }))
      .reverse(),
  };
}

function tree(): CurriculumTreeResponse {
  return {
    version: {
      id: "v1",
      board_id: "b1",
      academic_session_id: "s1",
      version_tag: "ncert-2026",
      status: "published",
      published_at: null,
    },
    board: { id: "b1", code: "CBSE", name: "Central Board of Secondary Education" },
    academic_session: { id: "s1", code: "2026-27" },
    books: [
      book(11, "Biology", "NCERT Biology Class 11", ["The Living World", "Biological Classification"]),
      book(12, "Physics", "NCERT Physics Class 12", [
        "Electric Charges and Fields",
        "Electrostatic Potential and Capacitance",
        "Current Electricity",
      ]),
      book(12, "Chemistry", "NCERT Chemistry Class 12", ["Solutions", "Electrochemistry"]),
      book(7, "Mathematics", "NCERT Mathematics Class 7 - Ganita Prakash Part 2", ["Geometric Twins"]),
      book(7, "Mathematics", "NCERT Mathematics Class 7 - Ganita Prakash Part 1", ["Large Numbers"]),
    ],
  } as unknown as CurriculumTreeResponse;
}

describe("curriculum chapter helpers", () => {
  it("parses class labels", () => {
    expect(parseGradeNumber("Class 12")).toBe(12);
    expect(parseGradeNumber("7")).toBe(7);
    expect(parseGradeNumber("Graduate")).toBeNull();
  });

  it("lists one class and subject in book and chapter order", () => {
    const physics = booksFor(tree(), 12, "Physics");
    expect(physics).toHaveLength(1);
    expect(physics[0].chapters.map((c) => c.sequence_no)).toEqual([1, 2, 3]);
    const maths7 = booksFor(tree(), 7, "Mathematics");
    expect(maths7.map((b) => b.title)).toEqual([
      "NCERT Mathematics Class 7 - Ganita Prakash Part 1",
      "NCERT Mathematics Class 7 - Ganita Prakash Part 2",
    ]);
    expect(subjectsWithBooks(tree(), 12)).toEqual(["Physics", "Chemistry"]);
  });

  it("builds dashboard chapters from textbooks and keeps guided chapters for other subjects", () => {
    const chapters = buildStudentChapters(tree(), "Class 12", ["Physics", "English"]);
    const physics = chapters.filter((c) => c.subject === "Physics");
    expect(physics.map((c) => c.title)).toEqual([
      "Electric Charges and Fields",
      "Electrostatic Potential and Capacitance",
      "Current Electricity",
    ]);
    expect(physics.map((c) => c.sequenceNo)).toEqual([1, 2, 3]);
    expect(physics[0].unit).toBe("Chapter 1");
    expect(physics[0].curriculumChapterId).toBe("NCERT Physics Class 12-ch1");
    // A reviewed check exists for chapter 1 only; no invented questions for the rest.
    expect(physics[0].quickQuestion?.prompt).toBeTruthy();
    expect(physics[1].quickQuestion).toBeUndefined();
    expect(chapters.some((c) => c.subject === "English")).toBe(true);
    // Never mixes in chapters from another class.
    expect(chapters.some((c) => c.title === "The Living World")).toBe(false);
  });

  it("labels book parts when a subject has more than one book", () => {
    const chapters = buildStudentChapters(tree(), "Class 7", ["Mathematics"]);
    expect(chapters.map((c) => c.unit)).toEqual(["Chapter 1 · Part 1", "Chapter 1 · Part 2"]);
    expect(chapters.map((c) => c.sequenceNo)).toEqual([1, 2]);
  });

  it("no longer offers Computer Science and drops it from saved subjects", () => {
    expect(getSubjectsForGrade("Class 12")).not.toContain("Computer Science");
    expect(withoutRetiredSubjects(["Physics", "Computer Science", "Chemistry"])).toEqual([
      "Physics",
      "Chemistry",
    ]);
  });

  it("links to the explorer at a class and subject", () => {
    expect(curriculumHref("Class 12", "Physics")).toBe("/curriculum?class=12&subject=Physics");
    expect(curriculumHref(null)).toBe("/curriculum");
  });
});

describe("Curriculum page", () => {
  beforeEach(() => {
    replace.mockReset();
    fetchCurriculumTree.mockReset().mockResolvedValue(tree());
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          onboarding: { gradeLabel: "Class 12", subjects: ["Physics", "Chemistry"] },
        }),
      })
    );
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens at the student's own class and first subject, chapters in order", async () => {
    searchParams = new URLSearchParams();
    const { default: CurriculumPage } = await import("@/app/curriculum/page");
    render(<CurriculumPage />);

    expect(await screen.findByRole("heading", { name: "Class 12 · Physics" })).toBeInTheDocument();
    const list = screen.getByRole("list");
    const titles = within(list)
      .getAllByRole("listitem")
      .map((li) => li.querySelector("p")?.textContent);
    expect(titles).toEqual([
      "Electric Charges and Fields",
      "Electrostatic Potential and Capacitance",
      "Current Electricity",
    ]);
    expect(screen.queryByText("NCERT Biology Class 11")).not.toBeInTheDocument();
  });

  it("follows the class and subject in the link", async () => {
    searchParams = new URLSearchParams("class=12&subject=Chemistry");
    const { default: CurriculumPage } = await import("@/app/curriculum/page");
    render(<CurriculumPage />);
    expect(await screen.findByRole("heading", { name: "Class 12 · Chemistry" })).toBeInTheDocument();
    expect(screen.getByText("Electrochemistry")).toBeInTheDocument();
    expect(screen.queryByText("Current Electricity")).not.toBeInTheDocument();
  });

  it("shows every subject of a class grouped in subject order", async () => {
    searchParams = new URLSearchParams("class=12&subject=all");
    const { default: CurriculumPage } = await import("@/app/curriculum/page");
    render(<CurriculumPage />);
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Class 12 · All subjects" })).toBeInTheDocument()
    );
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(["Physics", "Chemistry"]);
  });
});
