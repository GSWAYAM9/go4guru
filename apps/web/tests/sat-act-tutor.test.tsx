/** AI Tutor: SAT/ACT sessions (ADR-040). */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TutorPage from "@/app/tutor/page";

// A stable router, as in Next.js (a new object each render would reload the page's data).
const router = { push: vi.fn(), replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ token: "t", user: null, initializing: false }),
}));

const CTX = {
  board_code: null,
  grade_number: null,
  subject_id: null,
  subject_name: null,
  discipline: null,
  chapter_id: null,
  chapter_title: null,
  topic_id: null,
  topic_title: null,
  concept_id: null,
  concept_title: null,
  learning_objectives: [],
  prerequisites: [],
};

let posted: Record<string, unknown> | null = null;

beforeEach(() => {
  posted = null;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      const json = (d: unknown, status = 200) =>
        new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json" } });
      if (url.pathname === "/api/v1/ai/sessions" && init?.method === "POST") {
        posted = JSON.parse(String(init.body));
        return json(
          {
            id: "s-sat",
            session_type: "tutor",
            title: posted?.title,
            teaching_mode: "explain",
            language_code: "en",
            curriculum_context: { ...CTX, exam_track: "SAT", exam_section: "Reading and Writing" },
            context_summary: null,
            status: "active",
            created_at: "2026-12-17T05:00:00Z",
            updated_at: "2026-12-17T05:00:00Z",
          },
          201
        );
      }
      if (url.pathname === "/api/v1/ai/sessions") return json([]);
      if (url.pathname.includes("usage")) {
        return json({ turns_used_today: 0, daily_turn_limit: 60, turns_remaining_today: 60, estimated_cost_usd_today: 0, rpm_limit: 15 });
      }
      return json([]);
    })
  );
});

async function ready() {
  await waitFor(() => expect(screen.queryByText(/Loading AI Tutor sessions/)).toBeNull());
  return screen.getByLabelText("Preparing For");
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AI Tutor SAT/ACT sessions", () => {
  it("creates a SAT Reading and Writing session and shows its scope", async () => {
    render(<TutorPage />);
    const exam = await ready();
    fireEvent.change(exam, { target: { value: "SAT" } });
    expect(screen.queryByLabelText("Subject Scope")).toBeNull();
    const section = screen.getByLabelText("SAT Section");
    const options = Array.from((section as HTMLSelectElement).options).map((o) => o.value);
    expect(options).toEqual(["", "Mathematics", "Reading and Writing"]);
    fireEvent.change(section, { target: { value: "Reading and Writing" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Tutor Session" }));

    await waitFor(() => expect(posted).not.toBeNull());
    expect(posted).toMatchObject({
      exam_track: "SAT",
      exam_section: "Reading and Writing",
      subject_id: null,
    });
    expect(await screen.findByText(/Preparing for: SAT · Reading and Writing/)).toBeTruthy();
  });

  it("offers the ACT sections including Science", async () => {
    render(<TutorPage />);
    fireEvent.change(await ready(), { target: { value: "ACT" } });
    const options = Array.from(
      (screen.getByLabelText("ACT Section") as HTMLSelectElement).options
    ).map((o) => o.value);
    expect(options).toEqual(["", "Mathematics", "English", "Reading", "Science"]);
  });
});
