/** SAT/ACT official practice index page (ADR-039): metadata and publisher links only. */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
let authToken: string | null = "ba-token";
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({ token: authToken, user: null, initializing: false }),
}));

import {
  OfficialPracticeStudio,
  findOnPublisherHint,
} from "@/components/official-practice/official-practice-studio";

const SUMMARY = {
  total: 4556,
  exams: [
    { value: "SAT", count: 4097 },
    { value: "ACT", count: 459 },
  ],
  sections: [{ value: "Mathematics", count: 2146 }],
  domains: [{ value: "Algebra", count: 600 }],
  skills: [{ value: "Linear equations in one variable", count: 120 }],
  difficulties: [
    { value: "easy", count: 1460 },
    { value: "medium", count: 1624 },
    { value: "hard", count: 1472 },
  ],
  sources: [
    {
      source: "collegeboard_question_bank",
      source_label: "SAT Suite Question Bank",
      official_url: "https://satsuitequestionbank.collegeboard.org/",
      count: 4097,
    },
  ],
  notice: "Official practice questions are hosted by their publishers. They are not PYQs.",
};

const ITEM = {
  exam: "SAT",
  section: "Mathematics",
  domain: "Algebra",
  skill: "Linear equations in one variable",
  difficulty: "hard",
  question_format: "grid_in",
  exam_year: 2025,
  official_ref: "f1bfbed3",
  source_label: "SAT Suite Question Bank",
  official_url: "https://satsuitequestionbank.collegeboard.org/",
};

let urls: URL[] = [];
let checks: { path: string; answer: string }[] = [];

const STYLE_QUESTIONS = [
  {
    code: "SAT-LIN1-E01",
    exam: "SAT",
    section: "Mathematics",
    domain: "Algebra",
    skill: "Linear equations in one variable",
    difficulty: "easy",
    question_format: "multiple_choice",
    stem: "If 2x + 3 = 11, what is the value of x?",
    options: ["8", "7", "4", "14"],
    answer_unit: "number",
    label: "Nilaa AI original practice",
    is_pyq: false,
  },
  {
    code: "SAT-LIN1-E03",
    exam: "SAT",
    section: "Mathematics",
    domain: "Algebra",
    skill: "Linear equations in one variable",
    difficulty: "easy",
    question_format: "grid_in",
    stem: "If 2x = 7, what is the value of x?",
    options: null,
    answer_unit: "number",
    label: "Nilaa AI original practice",
    is_pyq: false,
  },
];

beforeEach(() => {
  authToken = "ba-token";
  urls = [];
  checks = [];
  push.mockReset();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      urls.push(url);
      const json = (data: unknown) =>
        new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } });
      if (url.pathname === "/api/v1/official-practice/summary") return json(SUMMARY);
      if (url.pathname === "/api/v1/exam-style-practice/summary") {
        return json({
          total: 2,
          exams: [{ value: "SAT", count: 2 }],
          domains: [{ value: "Algebra", count: 2 }],
          skills: [{ value: "Linear equations in one variable", count: 2 }],
          difficulties: [{ value: "easy", count: 2 }],
          label: "Nilaa AI original practice",
          notice: "Original SAT/ACT-style practice written by Nilaa AI. Not previous-year papers.",
        });
      }
      if (url.pathname === "/api/v1/exam-style-practice/questions") {
        return json({ total: 2, items: STYLE_QUESTIONS, notice: "" });
      }
      if (url.pathname.endsWith("/check")) {
        const sent = JSON.parse(String(init?.body ?? "{}")) as { answer: string };
        checks.push({ path: url.pathname, answer: sent.answer });
        const isMcq = url.pathname.includes("SAT-LIN1-E01");
        return json({
          code: isMcq ? "SAT-LIN1-E01" : "SAT-LIN1-E03",
          correct: isMcq ? sent.answer === "C" : sent.answer === "7/2",
          answer_key: isMcq ? "C" : null,
          answer_value: isMcq ? "4" : "7/2",
          explanation: isMcq ? "Subtract 3, then divide by 2: x = 4." : "x = 7/2.",
        });
      }
      if (url.pathname === "/api/v1/official-practice/items") {
        return json({ total: 1, limit: 50, offset: 0, items: [ITEM], notice: SUMMARY.notice });
      }
      return new Response("{}", { status: 404 });
    })
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("OfficialPracticeStudio", () => {
  it("lists skills with official links and never calls them PYQs", async () => {
    render(<OfficialPracticeStudio />);
    expect(await screen.findByText("Linear equations in one variable", { selector: "p" })).toBeTruthy();
    expect(screen.getByText("Official practice")).toBeTruthy();
    expect(screen.getByText(/Search question ID f1bfbed3/)).toBeTruthy();
    const open = screen.getByRole("link", { name: /Open on official site/ });
    expect(open.getAttribute("href")).toBe("https://satsuitequestionbank.collegeboard.org/");
    expect(open.getAttribute("rel")).toContain("noopener");
    expect(screen.getByText(/not previous-year papers/)).toBeTruthy();
    expect(screen.queryByText(/\bPYQ\b(?! bank)/)).toBeNull();
    expect(screen.getByRole("tab", { name: /SAT \+ ACT · 4,556/ })).toBeTruthy();
  });

  it("sends filters to the API and resets narrower ones", async () => {
    render(<OfficialPracticeStudio />);
    await screen.findByText("Linear equations in one variable", { selector: "p" });
    fireEvent.change(screen.getByLabelText("Difficulty"), { target: { value: "hard" } });
    await waitFor(() =>
      expect(urls.some((u) => u.searchParams.get("difficulty") === "hard")).toBe(true)
    );
    fireEvent.change(screen.getByLabelText("Skill"), {
      target: { value: "Linear equations in one variable" },
    });
    await waitFor(() => expect(urls.some((u) => u.searchParams.get("skill"))).toBe(true));
    urls = [];
    fireEvent.click(screen.getByRole("tab", { name: /^ACT/ }));
    await waitFor(() => expect(urls.length).toBeGreaterThan(0));
    const last = urls[urls.length - 1];
    expect(last.searchParams.get("exam")).toBe("ACT");
    expect(last.searchParams.get("skill")).toBeNull();
    expect(last.searchParams.get("difficulty")).toBe("hard");
  });

  it("checks original practice answers and labels them as original", async () => {
    render(<OfficialPracticeStudio />);
    fireEvent.click(await screen.findByRole("tab", { name: "Nilaa AI original practice" }));
    const byText = (t: string) => (_: string, el: Element | null) =>
      el?.tagName === "P" && el.textContent === t;
    expect(await screen.findByText(byText("If 2x + 3 = 11, what is the value of x?"))).toBeTruthy();
    expect(screen.getAllByText("Nilaa AI original practice").length).toBeGreaterThan(1);
    expect(screen.getByText(/Not previous-year papers/)).toBeTruthy();

    fireEvent.click(screen.getByRole("radio", { name: /A\s*8/ }));
    const [mcqCheck] = screen.getAllByRole("button", { name: "Check answer" });
    fireEvent.click(mcqCheck);
    expect(await screen.findByText(/Not quite. The answer is C/)).toBeTruthy();
    expect(screen.getByText(byText("Subtract 3, then divide by 2: x = 4."))).toBeTruthy();
    expect(checks[0]).toEqual({ path: "/api/v1/exam-style-practice/questions/SAT-LIN1-E01/check", answer: "A" });

    fireEvent.change(screen.getByLabelText(/Your answer/), { target: { value: "7/2" } });
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    expect(await screen.findByText("Correct!")).toBeTruthy();
  });

  it("sends signed-out visitors to login", async () => {
    authToken = null;
    render(<OfficialPracticeStudio />);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login"));
  });

  it("explains where to find ACT and ERIC items", () => {
    expect(findOnPublisherHint("ACT practice test 2025–26", "ACT-2025-26-CJ23137 · English Q1")).toBe(
      "ACT-2025-26-CJ23137 · English Q1 in the official ACT practice test 2025–26."
    );
  });
});
