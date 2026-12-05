"use client";

import type {
  HomeworkEvaluationOut,
  HomeworkQuestionResultOut,
  HomeworkQuestionStatus,
} from "@go4guru/contracts";
import { useMemo, useState } from "react";
import { MathText } from "@/components/math-text";
import { formatErrorCategoryLabel, SUBJECT_LABELS } from "@/lib/homework-helpers";

export const QUESTION_STATUS_META: Record<
  HomeworkQuestionStatus,
  { label: string; className: string }
> = {
  correct: { label: "Correct", className: "border-emerald-200 bg-emerald-50 text-emerald-800" },
  partially_correct: {
    label: "Partly correct",
    className: "border-amber-200 bg-amber-50 text-amber-800",
  },
  incorrect: { label: "Incorrect", className: "border-rose-200 bg-rose-50 text-rose-800" },
  unanswered: { label: "Not answered", className: "border-slate-200 bg-slate-50 text-slate-700" },
  unreadable: { label: "Couldn't read", className: "border-slate-200 bg-slate-50 text-slate-700" },
  not_marked: { label: "Not marked yet", className: "border-sky-200 bg-sky-50 text-sky-800" },
};

type Filter = "all" | "work" | "correct";

export function questionLabel(q: Pick<HomeworkQuestionResultOut, "label">): string {
  return /^(q|ex)/i.test(q.label) ? q.label : `Q${q.label}`;
}

export function summarizeQuestionResults(results: HomeworkQuestionResultOut[]) {
  const counts: Record<HomeworkQuestionStatus, number> = {
    correct: 0,
    partially_correct: 0,
    incorrect: 0,
    unanswered: 0,
    unreadable: 0,
    not_marked: 0,
  };
  let score = 0;
  for (const r of results) {
    counts[r.status] += 1;
    if (r.status !== "not_marked") score += r.score ?? 0;
  }
  const marked = results.length - counts.not_marked;
  return { counts, score: Math.round(score * 100) / 100, marked, total: results.length };
}

function needsWork(status: HomeworkQuestionStatus): boolean {
  return status !== "correct";
}

export function HomeworkQuestionResults({
  evaluation,
}: {
  evaluation: HomeworkEvaluationOut;
}) {
  const results = useMemo(() => evaluation.question_results ?? [], [evaluation]);
  const [filter, setFilter] = useState<Filter>("all");
  const summary = summarizeQuestionResults(results);
  if (results.length === 0) return null;

  const visible = results.filter((r) =>
    filter === "all" ? true : filter === "work" ? needsWork(r.status) : r.status === "correct"
  );

  return (
    <section
      aria-labelledby="question-results-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h3 id="question-results-heading" className="text-sm font-semibold text-slate-900">
            Question-by-question results
          </h3>
          <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
            {summary.counts.correct} correct · {summary.counts.partially_correct} partly correct ·{" "}
            {summary.counts.incorrect} incorrect · {summary.counts.unanswered} not answered
            {summary.counts.not_marked > 0 ? ` · ${summary.counts.not_marked} not marked yet` : ""}
          </p>
        </div>
        <p className="text-2xl font-bold text-slate-900 tabular-nums">
          {summary.score}
          <span className="text-base font-medium text-slate-500"> / {summary.marked}</span>
        </p>
      </div>

      <div className="mt-3 flex gap-1.5" role="group" aria-label="Filter questions">
        {(
          [
            ["all", `All (${results.length})`],
            ["work", `Needs work (${results.filter((r) => needsWork(r.status)).length})`],
            ["correct", `Correct (${summary.counts.correct})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              filter === key
                ? "bg-indigo-700 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <ol className="mt-4 space-y-3">
        {visible.map((q) => (
          <QuestionCard key={`${q.number}-${q.label}`} q={q} revealed={evaluation.solution_revealed} />
        ))}
      </ol>
      {visible.length === 0 && (
        <p className="mt-4 text-xs text-slate-600">No questions in this group.</p>
      )}
    </section>
  );
}

function QuestionCard({ q, revealed }: { q: HomeworkQuestionResultOut; revealed: boolean }) {
  const meta = QUESTION_STATUS_META[q.status];
  return (
    <li className="rounded-lg border border-slate-200 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-slate-900">{questionLabel(q)}</span>
          <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${meta.className}`}>
            {meta.label}
          </span>
          <span className="text-xs text-slate-500">{SUBJECT_LABELS[q.subject]}</span>
        </div>
        {q.score !== null && q.status !== "not_marked" && (
          <span className="text-xs font-semibold text-slate-700 tabular-nums">
            {q.score} / 1
          </span>
        )}
      </div>

      {q.question && (
        <div className="mt-2 text-sm text-slate-900">
          <MathText text={q.question} />
        </div>
      )}

      {q.student_answer && (
        <details className="mt-2 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-700">
          <summary className="cursor-pointer font-medium text-slate-800">Your answer</summary>
          <div className="mt-1 whitespace-pre-wrap">
            <MathText text={q.student_answer} />
          </div>
        </details>
      )}

      <div className="mt-2 text-sm text-slate-700">
        <MathText text={q.feedback} />
      </div>

      {q.mistakes.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-rose-800">
          {q.mistakes.map((m, i) => (
            <li key={i}>
              <span className="font-semibold">{formatErrorCategoryLabel(m.category)}:</span>{" "}
              <MathText text={m.summary} />
            </li>
          ))}
        </ul>
      )}

      {q.verifier_note && <p className="mt-2 text-xs text-amber-800">{q.verifier_note}</p>}

      {q.hint && (
        <details className="mt-2 text-xs">
          <summary className="cursor-pointer font-medium text-indigo-700">Show a hint</summary>
          <div className="mt-1 rounded-md border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-slate-800">
            <MathText text={q.hint} />
          </div>
        </details>
      )}

      {revealed && (q.correct_answer || q.solution_markdown) && (
        <div className="mt-3 rounded-md border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-xs text-slate-800">
          {q.correct_answer && (
            <p className="font-semibold text-emerald-900">
              Answer: <MathText text={q.correct_answer} />
            </p>
          )}
          {q.solution_markdown && (
            <div className="mt-1 whitespace-pre-wrap">
              <MathText text={q.solution_markdown} />
            </div>
          )}
        </div>
      )}
    </li>
  );
}
