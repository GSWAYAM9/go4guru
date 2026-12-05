import type {
  HomeworkEvaluationOut,
  HomeworkOcrPageOut,
  HomeworkQuestionResultOut,
  HomeworkSubmissionDetailOut,
} from "@go4guru/contracts";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { HomeworkQuestionResults, summarizeQuestionResults } from "@/components/homework/homework-question-results";
import {
  countNotMarked,
  type HomeworkCheckApi,
  hasUnreadPages,
  isRetryableError,
  readAndMark,
  runHomeworkCheck,
} from "@/lib/homework-check";
import { validateHomeworkFileQueue } from "@/lib/homework-helpers";

function page(no: number, status: "pending" | "done" = "pending"): HomeworkOcrPageOut {
  return {
    id: `p${no}`,
    page_no: no,
    ocr_provider: status === "pending" ? "pending" : "gemini_vision",
    extracted_text: "",
    extracted_latex: null,
    handwriting_detected: false,
    handwriting_supported: true,
    confidence: 0,
    needs_review: false,
    student_corrected_text: null,
    effective_text: "",
    warnings: [],
    read_status: status,
  };
}

function submission(pages: HomeworkOcrPageOut[]): HomeworkSubmissionDetailOut {
  return {
    id: "sub-1",
    student_id: "s",
    title: "Worksheet",
    selected_subject: "auto",
    detected_subject: null,
    subject_confidence: null,
    language_code: "en",
    status: "ocr_processing",
    page_count: pages.length,
    retry_count: 0,
    needs_ocr_review: false,
    failure_reason: null,
    files: [],
    ocr_pages: pages,
    latest_evaluation: null,
    evaluation_history: [],
    created_at: "",
    updated_at: "",
  };
}

class HttpError extends Error {
  constructor(readonly statusCode: number) {
    super(`HTTP ${statusCode}`);
  }
}

function fakeApi(opts: { pages: number; busyOnce?: Set<number>; alwaysBusy?: Set<number> }) {
  const calls = { chunks: [] as Array<[string, number, number]>, reads: [] as number[], evaluate: 0 };
  const busyOnce = new Set(opts.busyOnce ?? []);
  const pages = Array.from({ length: opts.pages }, (_, i) => page(i + 1));
  const api: HomeworkCheckApi = {
    startUpload: vi.fn(async (p) => ({
      upload_id: `u-${p.filename}`,
      chunk_size: 4,
      chunk_count: Math.ceil(p.size_bytes / 4),
      received_chunks: [],
      expires_at: "",
    })),
    putChunk: vi.fn(async (id, index, chunk) => {
      calls.chunks.push([id, index, chunk.size]);
      return { upload_id: id, chunk_size: 4, chunk_count: 0, received_chunks: [], expires_at: "" };
    }),
    createSubmission: vi.fn(async () => submission(pages)),
    readPage: vi.fn(async (_id, pageNo) => {
      calls.reads.push(pageNo);
      if (opts.alwaysBusy?.has(pageNo) || busyOnce.delete(pageNo)) throw new HttpError(503);
      return page(pageNo, "done");
    }),
    evaluate: vi.fn(async () => {
      calls.evaluate += 1;
      return { ...submission(pages.map((p) => page(p.page_no, "done"))), status: "feedback_ready" as const };
    }),
    getSubmission: vi.fn(async () => submission(pages)),
  };
  return { api, calls };
}

const noSleep = async () => {};

describe("homework check runner", () => {
  it("uploads files in chunks, reads every page, then marks once", async () => {
    const { api, calls } = fakeApi({ pages: 5 });
    const progress: number[] = [];
    const file = new File(["0123456789"], "a.pdf", { type: "application/pdf" });
    const res = await runHomeworkCheck(
      api,
      { files: [file], title: "W", selected_subject: "auto" },
      { sleep: noSleep, onProgress: (p) => progress.push(p.fraction) }
    );
    expect(calls.chunks.map((c) => c[2])).toEqual([4, 4, 2]);
    expect([...calls.reads].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(calls.evaluate).toBe(1);
    expect(res.unreadPages).toEqual([]);
    expect(progress.at(-1)).toBe(1);
    expect(progress.every((v, i) => i === 0 || v >= (progress[i - 1] ?? 0))).toBe(true);
  });

  it("retries a busy page and does not mark while pages stay unread", async () => {
    const once = fakeApi({ pages: 3, busyOnce: new Set([2]) });
    const ok = await readAndMark(once.api, submission([page(1), page(2), page(3)]), { sleep: noSleep });
    expect(ok.unreadPages).toEqual([]);
    expect(once.calls.reads.filter((n) => n === 2)).toHaveLength(2);

    const stuck = fakeApi({ pages: 3, alwaysBusy: new Set([3]) });
    const res = await readAndMark(stuck.api, submission([page(1), page(2), page(3)]), {
      sleep: noSleep,
      retryDelaysMs: [1, 1],
    });
    expect(res.unreadPages).toEqual([3]);
    expect(stuck.calls.evaluate).toBe(0);
    expect(hasUnreadPages(res.submission)).toBe(true);
  });

  it("re-checks once when the AI marker could not mark some questions", async () => {
    const { api } = fakeApi({ pages: 1 });
    const withUnmarked = (n: number) =>
      ({
        ...submission([page(1, "done")]),
        latest_evaluation: {
          question_results: Array.from({ length: 3 }, (_, i) => ({
            status: i < n ? "not_marked" : "correct",
          })),
        },
      }) as unknown as HomeworkSubmissionDetailOut;
    const evaluate = vi
      .fn()
      .mockResolvedValueOnce(withUnmarked(2))
      .mockResolvedValueOnce(withUnmarked(0));
    api.evaluate = evaluate;
    const waits: number[] = [];
    const res = await readAndMark(api, submission([page(1)]), {
      sleep: async (ms) => {
        waits.push(ms);
      },
      autoRecheckDelayMs: 20000,
    });
    expect(evaluate).toHaveBeenCalledTimes(2);
    expect(waits).toContain(20000);
    expect(countNotMarked(res.submission)).toBe(0);
  });

  it("only retries temporary failures", () => {
    expect(isRetryableError(new HttpError(503))).toBe(true);
    expect(isRetryableError(new HttpError(429))).toBe(true);
    expect(isRetryableError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isRetryableError(new HttpError(422))).toBe(false);
    expect(isRetryableError(new HttpError(403))).toBe(false);
  });

  it("stops at a validation error instead of retrying", async () => {
    const { api } = fakeApi({ pages: 1 });
    api.readPage = vi.fn(async () => {
      throw new HttpError(404);
    });
    await expect(readAndMark(api, submission([page(1)]), { sleep: noSleep })).rejects.toThrow("404");
  });
});

describe("homework file queue", () => {
  it("accepts Word and text files and counts photos at their compressed size", () => {
    const ok = validateHomeworkFileQueue([
      { name: "hw.docx", size: 200_000, type: "" },
      { name: "notes.txt", size: 2_000, type: "text/plain" },
      ...Array.from({ length: 6 }, (_, i) => ({ name: `p${i}.jpg`, size: 4_500_000, type: "image/jpeg" })),
    ]);
    expect(ok.valid).toBe(true);

    const old = validateHomeworkFileQueue([{ name: "old.doc", size: 5000, type: "application/msword" }]);
    expect(old.errors.join(" ")).toMatch(/\.docx or PDF/);

    const big = validateHomeworkFileQueue([
      { name: "a.pdf", size: 6 * 1024 * 1024, type: "application/pdf" },
      { name: "b.pdf", size: 5 * 1024 * 1024, type: "application/pdf" },
    ]);
    expect(big.errors.join(" ")).toMatch(/10 MB/);
  });
});

function result(over: Partial<HomeworkQuestionResultOut>): HomeworkQuestionResultOut {
  return {
    number: 1,
    label: "1",
    subject: "mathematics",
    question: "Solve 2x = 8",
    student_answer: "x = 4",
    pages: [1],
    status: "correct",
    score: 1,
    feedback: "Well done.",
    mistakes: [],
    hint: "",
    verifier_note: null,
    verified_by_rules: false,
    marked_by: "ai",
    confidence: 0.9,
    correct_answer: null,
    solution_markdown: null,
    ...over,
  };
}

describe("question-by-question results", () => {
  const evaluation = {
    solution_revealed: false,
    question_results: [
      result({}),
      result({
        number: 2,
        label: "2",
        status: "incorrect",
        score: 0,
        feedback: "Check the sign.",
        mistakes: [{ category: "sign", summary: "Sign flipped" }],
        hint: "Move the constant across carefully.",
      }),
      result({ number: 3, label: "3", status: "not_marked", score: null, feedback: "Busy." }),
    ],
  } as unknown as HomeworkEvaluationOut;

  it("summarises score over marked questions only", () => {
    const s = summarizeQuestionResults(evaluation.question_results ?? []);
    expect(s).toMatchObject({ score: 1, marked: 2, total: 3 });
    expect(s.counts.not_marked).toBe(1);
  });

  it("lists every question, filters, and keeps answers hidden until revealed", () => {
    render(<HomeworkQuestionResults evaluation={evaluation} />);
    expect(screen.getByText("Q1")).toBeTruthy();
    expect(screen.getByText("Q2")).toBeTruthy();
    expect(screen.getByText("Not marked yet")).toBeTruthy();
    expect(screen.queryByText(/^Answer:/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Needs work/ }));
    expect(screen.queryByText("Q1")).toBeNull();
    expect(screen.getByText("Q2")).toBeTruthy();
    expect(screen.getByText(/Sign flipped/)).toBeTruthy();
  });

  it("shows answers after the student reveals solutions", () => {
    const revealed = {
      ...evaluation,
      solution_revealed: true,
      question_results: [result({ correct_answer: "x = 4", solution_markdown: "Divide by 2." })],
    } as unknown as HomeworkEvaluationOut;
    render(<HomeworkQuestionResults evaluation={revealed} />);
    expect(screen.getByText(/Divide by 2/)).toBeTruthy();
  });
});
