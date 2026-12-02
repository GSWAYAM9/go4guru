"use client";

import { useEffect, useState } from "react";

import { MathText } from "@/components/math-text";
import {
  ApiClientError,
  fetchChapterReviewQuestions,
  type ReviewQuestion,
  withdrawGeneratedQuestion,
} from "@/lib/api-client";

/** Content-admin review of a chapter's AI-generated questions, with withdraw (ADR-014). */
export function ChapterReview({
  token,
  chapterId,
  chapterTitle,
  onClose,
  onChanged,
}: {
  token: string;
  chapterId: string;
  chapterTitle: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const [items, setItems] = useState<ReviewQuestion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchChapterReviewQuestions(token, chapterId)
      .then((rows) => active && setItems(rows))
      .catch((err) =>
        active && setError(err instanceof ApiClientError ? err.message : "Could not load questions.")
      );
    return () => {
      active = false;
    };
  }, [token, chapterId]);

  async function withdraw(q: ReviewQuestion) {
    const reason = window.prompt(
      "Why withdraw this question? (e.g. wrong answer key, ambiguous wording)",
      "Wrong answer key"
    );
    if (!reason || reason.trim().length < 3) return;
    setBusy(q.question_id);
    setError(null);
    try {
      const updated = await withdrawGeneratedQuestion(token, q.question_id, reason.trim());
      setItems((rows) => rows?.map((r) => (r.question_id === q.question_id ? updated : r)) ?? null);
      onChanged();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not withdraw the question.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      aria-label={`Review ${chapterTitle}`}
      className="rounded-xl border border-indigo-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-slate-900">Review: {chapterTitle}</h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Close
        </button>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Correct options are highlighted. Withdrawn questions disappear from practice, quizzes and
        new mocks immediately; past attempts keep their history.
      </p>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-rose-700">
          {error}
        </p>
      ) : null}
      {items === null && !error ? <p className="mt-3 text-sm text-slate-500">Loading…</p> : null}
      {items?.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No AI-generated questions in this chapter yet.</p>
      ) : null}
      <ol className="mt-3 space-y-3">
        {items?.map((q, i) => {
          const withdrawn = q.status !== "PUBLISHED";
          return (
            <li
              key={q.question_id}
              className={`rounded-lg border p-3 text-sm ${
                withdrawn ? "border-slate-200 bg-slate-50 opacity-70" : "border-slate-200"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="text-slate-900">
                  <span className="mr-1 text-xs text-slate-500">{i + 1}.</span>
                  <MathText text={q.stem} />
                </div>
                {withdrawn ? (
                  <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    Withdrawn
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={busy === q.question_id}
                    onClick={() => void withdraw(q)}
                    className="shrink-0 rounded-md border border-rose-300 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                  >
                    {busy === q.question_id ? "Withdrawing…" : "Withdraw"}
                  </button>
                )}
              </div>
              <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                {q.options.map((o) => (
                  <li
                    key={o.key}
                    className={`rounded px-2 py-1 ${
                      o.is_correct
                        ? "bg-emerald-50 font-medium text-emerald-900"
                        : "bg-slate-50 text-slate-700"
                    }`}
                  >
                    {o.key}) <MathText text={o.text} />
                  </li>
                ))}
              </ul>
              {q.explanation ? (
                <details className="mt-2 text-xs text-slate-600">
                  <summary className="cursor-pointer">Explanation</summary>
                  <div className="mt-1">
                    <MathText text={q.explanation} />
                  </div>
                </details>
              ) : null}
              <p className="mt-1 text-[11px] text-slate-400">
                {q.difficulty} · checks: {q.checks.join(", ") || "none recorded"}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
