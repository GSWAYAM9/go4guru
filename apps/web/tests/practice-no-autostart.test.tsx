/**
 * A practice set costs credits (ADR-030), so the Practice page must not start one by itself:
 * only choosing a chapter or pressing a start button does.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let searchParams = new URLSearchParams("");
const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => searchParams,
}));
vi.mock("@/lib/auth-context", () => ({ useAuth: () => ({ token: "t", initializing: false }) }));

const startPracticeSession = vi.fn();
vi.mock("@/lib/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api-client")>();
  return {
    ...actual,
    startPracticeSession: (...args: unknown[]) => startPracticeSession(...args),
    searchQuestionsApi: vi.fn(async () => ({ items: [] })),
    fetchPracticeChapters: vi.fn(async () => [
      { chapter_id: "ch-1", title: "Human Reproduction", subject: "Biology", grade: 12, published: 120 },
    ]),
  };
});

import PracticePage from "@/app/practice/page";

const SESSION = { id: "s1", mode: "guided_practice", subject_id: null, chapter_id: "ch-1", questions: [] };

beforeEach(() => {
  searchParams = new URLSearchParams("");
  push.mockReset();
  startPracticeSession.mockReset().mockResolvedValue(SESSION);
});

afterEach(cleanup);

describe("Practice page", () => {
  it("does not start a set when opened, even with a chapter in the link", async () => {
    render(<PracticePage />);
    await screen.findByRole("button", { name: "Start a mixed practice set" });
    expect(screen.getByText(/A set of 10 questions uses 3 credits/)).toBeTruthy();

    cleanup();
    searchParams = new URLSearchParams("chapterId=ch-1");
    render(<PracticePage />);
    await screen.findByRole("button", { name: "Start practice set" });
    expect(startPracticeSession).not.toHaveBeenCalled();
  });

  it("starts a set when the student picks a chapter", async () => {
    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: /Human Reproduction/ }));
    await waitFor(() => expect(startPracticeSession).toHaveBeenCalledTimes(1));
    expect(startPracticeSession.mock.calls[0][1]).toMatchObject({ chapter_id: "ch-1" });
    expect(push).toHaveBeenCalledWith("/practice?chapterId=ch-1");
  });

  it("starts a set from the start button with the chapter in the link", async () => {
    searchParams = new URLSearchParams("chapterId=ch-1");
    render(<PracticePage />);
    fireEvent.click(await screen.findByRole("button", { name: "Start practice set" }));
    await waitFor(() => expect(startPracticeSession).toHaveBeenCalledTimes(1));
    expect(startPracticeSession.mock.calls[0][1]).toMatchObject({ chapter_id: "ch-1" });
  });
});
