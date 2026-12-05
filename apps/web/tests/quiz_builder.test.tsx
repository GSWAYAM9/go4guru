import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// A stable router object, like Next.js gives (a new one each render would reload the page data).
const router = { push: vi.fn(), replace: vi.fn() };
vi.mock("next/navigation", () => ({
  useRouter: () => router,
}));
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ token: "t", initializing: false }),
}));

const generateQuiz = vi.fn();
const listQuizzes = vi.fn().mockResolvedValue([]);
const deleteQuiz = vi.fn();
const fetchPracticeTopics = vi.fn();
const chapter = (
  id: string,
  grade: number,
  subject: string,
  seq: number,
  title: string,
  published: number
) => ({
  chapter_id: id,
  title,
  subject,
  grade,
  published,
  subject_id: `s-${subject}`,
  grade_id: `g-${grade}`,
  sequence_no: seq,
  book_title: `NCERT ${subject} Class ${grade}`,
});

vi.mock("@/lib/api-client", () => ({
  ApiClientError: class extends Error {},
  listQuizzes: (...a: unknown[]) => listQuizzes(...a),
  deleteQuiz: (...a: unknown[]) => deleteQuiz(...a),
  startQuizAttempt: vi.fn(),
  generateQuiz: (...a: unknown[]) => generateQuiz(...a),
  fetchPracticeTopics: (...a: unknown[]) => fetchPracticeTopics(...a),
  fetchPracticeChapters: vi.fn().mockResolvedValue([
    chapter("p12-2", 12, "Physics", 2, "Electrostatic Potential and Capacitance", 0),
    chapter("p12-1", 12, "Physics", 1, "Electric Charges and Fields", 8),
    chapter("c12-1", 12, "Chemistry", 1, "Solutions", 4),
    chapter("p11-1", 11, "Physics", 1, "Units and Measurements", 6),
  ]),
}));

describe("Quiz builder class and topic pickers", () => {
  beforeEach(() => {
    generateQuiz.mockReset().mockResolvedValue({
      id: "q1",
      quiz_type: "topic",
      title: "x",
      status: "PUBLISHED",
      question_count: 5,
      duration_seconds: 600,
      shuffle_questions: true,
      is_ai_generated: false,
      created_at: "2026-12-05T00:00:00Z",
    });
    fetchPracticeTopics.mockReset().mockResolvedValue([
      { topic_id: "t1", title: "Coulomb's Law", sequence_no: 1, published: 5 },
      { topic_id: "t2", title: "Electric Flux", sequence_no: 2, published: 0 },
    ]);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ onboarding: { gradeLabel: "Class 12" } }),
      })
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("starts at the student's class and builds a topic quiz", async () => {
    const { default: QuizzesPage } = await import("@/app/quizzes/page");
    render(<QuizzesPage />);

    const classSelect = (await screen.findByLabelText("Class")) as HTMLSelectElement;
    await waitFor(() => expect(classSelect.value).toBe("12"));

    const subject = screen.getByLabelText("Subject") as HTMLSelectElement;
    // Only Class 12 subjects, in standard order.
    expect([...subject.options].map((o) => o.text)).toEqual(["All subjects", "Physics", "Chemistry"]);
    fireEvent.change(subject, { target: { value: "Physics" } });

    const chapterSelect = screen.getByLabelText("Chapter") as HTMLSelectElement;
    const opts = [...chapterSelect.options];
    expect(opts.map((o) => o.text)).toEqual([
      "Whole subject",
      "Ch 1: Electric Charges and Fields (8)",
      "Ch 2: Electrostatic Potential and Capacitance (0)",
    ]);
    expect(opts[2].disabled).toBe(true); // no questions yet
    fireEvent.change(chapterSelect, { target: { value: "p12-1" } });

    const topicSelect = (await screen.findByLabelText("Topic")) as HTMLSelectElement;
    await waitFor(() => expect(topicSelect.options.length).toBe(3));
    fireEvent.change(topicSelect, { target: { value: "t1" } });

    expect((screen.getByLabelText("Quiz Title") as HTMLInputElement).value).toBe(
      "Class 12 · Physics · Coulomb's Law quiz"
    );
    expect(screen.getByText(/5 published questions available/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Create Quiz" }));
    await waitFor(() => expect(generateQuiz).toHaveBeenCalled());
    expect(generateQuiz.mock.calls[0][1]).toMatchObject({
      quiz_type: "topic",
      grade_id: "g-12",
      subject_id: "s-Physics",
      chapter_id: "p12-1",
      topic_id: "t1",
    });
  });
});

describe("Quiz builder when a chapter's questions have no topic tags", () => {
  beforeEach(() => {
    fetchPracticeTopics.mockReset().mockResolvedValue([
      { topic_id: "t1", title: "Coulomb's Law", sequence_no: 1, published: 0 },
    ]);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, json: async () => ({ onboarding: { gradeLabel: "Class 12" } }) })
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("explains that the quiz covers the whole chapter", async () => {
    const { default: QuizzesPage } = await import("@/app/quizzes/page");
    render(<QuizzesPage />);
    const classSelect = (await screen.findByLabelText("Class")) as HTMLSelectElement;
    await waitFor(() => expect(classSelect.value).toBe("12"));
    fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Physics" } });
    fireEvent.change(screen.getByLabelText("Chapter"), { target: { value: "p12-1" } });
    expect(await screen.findByText(/aren't sorted into topics yet/)).toBeInTheDocument();
    expect((screen.getByLabelText("Topic") as HTMLSelectElement).disabled).toBe(true);
  });
});

describe("Deleting a quiz", () => {
  const quiz = (id: string, title: string, isMine: boolean) => ({
    id,
    quiz_type: "chapter",
    title,
    status: "PUBLISHED",
    question_count: 5,
    duration_seconds: 600,
    shuffle_questions: true,
    is_ai_generated: false,
    created_at: "2026-12-05T00:00:00Z",
    is_mine: isMine,
  });

  beforeEach(() => {
    listQuizzes.mockReset().mockResolvedValue([
      quiz("mine", "My physics quiz", true),
      quiz("teacher", "Teacher's quiz", false),
    ]);
    deleteQuiz.mockReset().mockResolvedValue(undefined);
    fetchPracticeTopics.mockReset().mockResolvedValue([]);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it("lets the creator delete after confirming, and not other people's quizzes", async () => {
    const { default: QuizzesPage } = await import("@/app/quizzes/page");
    render(<QuizzesPage />);

    await screen.findByText("My physics quiz");
    expect(screen.queryByRole("button", { name: "Delete Teacher's quiz" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Delete My physics quiz" }));
    expect(deleteQuiz).not.toHaveBeenCalled(); // asks first
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete" }));

    await waitFor(() => expect(deleteQuiz).toHaveBeenCalledWith("t", "mine"));
    await waitFor(() => expect(screen.queryByText("My physics quiz")).toBeNull());
    expect(screen.getByText("Teacher's quiz")).toBeInTheDocument();
  });
});
