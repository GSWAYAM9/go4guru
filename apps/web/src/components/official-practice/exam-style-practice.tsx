"use client";

import { EmptyState, ErrorBanner, LoadingCard } from "@go4guru/ui";
import { useEffect, useState } from "react";
import {
  ApiClientError,
  checkExamStyleAnswer,
  getExamStyleSummary,
  listExamStyleQuestions,
  type ExamStyleCheckResult,
  type ExamStyleFilters,
  type ExamStyleQuestion,
  type ExamStyleQuestionPage,
  type ExamStyleSummary,
  type OfficialPracticeDifficulty,
  type OfficialPracticeExam,
} from "@/lib/api-client";

export const EXAM_STYLE_PAGE_SIZE = 10;
const KEYS = ["A", "B", "C", "D", "E"];

/** Show the variables x, y and f in italic serif so x never reads as a times sign. */
export function MathText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(?<![A-Za-z])([xyf])(?![A-Za-z])/).map((part, i) =>
        i % 2 === 1 ? (
          <em key={i} className="font-serif text-[1.05em]">
            {part}
          </em>
        ) : (
          part
        ),
      )}
    </>
  );
}

function QuestionCard({
  token,
  question,
}: {
  token: string;
  question: ExamStyleQuestion;
}) {
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<ExamStyleCheckResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!answer.trim()) return;
    setBusy(true);
    setError(null);
    try {
      setResult(await checkExamStyleAnswer(token, question.code, answer));
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : "Could not check the answer.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
        <span className="rounded-full bg-[#1565E8] px-2 py-0.5 text-white">
          {question.exam}-style
        </span>
        <span className="rounded-full border border-slate-200 px-2 py-0.5 text-slate-600">
          {question.skill}
        </span>
        <span className="rounded-full border border-slate-200 px-2 py-0.5 capitalize text-slate-600">
          {question.difficulty}
        </span>
        <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-violet-800">
          {question.label}
        </span>
      </div>
      <p className="text-sm font-semibold leading-relaxed text-slate-800">
        <MathText text={question.stem} />
      </p>

      {question.options ? (
        <div
          role="radiogroup"
          aria-label={`Choices for ${question.code}`}
          className="grid gap-2"
        >
          {question.options.map((opt, i) => {
            const key = KEYS[i];
            const chosen = answer === key;
            const isAnswer = result?.answer_key === key;
            return (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={chosen}
                disabled={Boolean(result)}
                onClick={() => setAnswer(key)}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${
                  result && isAnswer
                    ? "border-emerald-400 bg-emerald-50"
                    : result && chosen
                      ? "border-rose-400 bg-rose-50"
                      : chosen
                        ? "border-[#1565E8] bg-sky-50"
                        : "border-slate-200 hover:bg-slate-50"
                }`}
              >
                <span className="font-bold text-slate-500">{key}</span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
      ) : (
        <label className="flex flex-col gap-1 text-xs font-bold text-slate-600">
          Your answer (a number or fraction, e.g. 3/4)
          <input
            value={answer}
            disabled={Boolean(result)}
            onChange={(e) => setAnswer(e.target.value)}
            maxLength={40}
            className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-800"
          />
        </label>
      )}

      {error ? (
        <p className="text-xs font-semibold text-rose-700">{error}</p>
      ) : null}
      {result ? (
        <div
          className={`rounded-xl border p-3 text-sm ${
            result.correct
              ? "border-emerald-200 bg-emerald-50"
              : "border-rose-200 bg-rose-50"
          }`}
        >
          <p className="font-extrabold">
            {result.correct
              ? "Correct!"
              : `Not quite. The answer is ${result.answer_key ?? result.answer_value}.`}
          </p>
          <p className="mt-1 text-slate-700">
            <MathText text={result.explanation} />
          </p>
        </div>
      ) : (
        <button
          type="button"
          disabled={!answer.trim() || busy}
          onClick={submit}
          className="self-start rounded-xl bg-[#1565E8] px-4 py-2 text-xs font-bold text-white hover:bg-[#0A48CD] disabled:opacity-40"
        >
          {busy ? "Checking…" : "Check answer"}
        </button>
      )}
    </li>
  );
}

export function ExamStylePractice({ token }: { token: string }) {
  const [filters, setFilters] = useState<ExamStyleFilters>({});
  const [page, setPage] = useState(0);
  const [summary, setSummary] = useState<ExamStyleSummary | null>(null);
  const [questions, setQuestions] = useState<ExamStyleQuestionPage | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      getExamStyleSummary(token, filters),
      listExamStyleQuestions(
        token,
        filters,
        EXAM_STYLE_PAGE_SIZE,
        page * EXAM_STYLE_PAGE_SIZE,
      ),
    ])
      .then(([s, q]) => {
        if (cancelled) return;
        setSummary(s);
        setQuestions(q);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof ApiClientError
              ? err.message
              : "Could not load practice questions.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, filters, page]);

  const update = (patch: ExamStyleFilters) => {
    setPage(0);
    setFilters((prev) => {
      const next = { ...prev, ...patch };
      if ("exam" in patch || "domain" in patch) next.skill = undefined;
      if ("exam" in patch) next.domain = undefined;
      return next;
    });
  };

  const pages = questions
    ? Math.max(1, Math.ceil(questions.total / EXAM_STYLE_PAGE_SIZE))
    : 1;
  const select = (
    label: string,
    value: string | undefined,
    facets: { value: string; count: number }[] | undefined,
    onChange: (v: string) => void,
  ) => (
    <label className="flex flex-col gap-1 text-xs font-bold text-slate-600">
      {label}
      <select
        aria-label={`Original ${label.toLowerCase()}`}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium capitalize text-slate-800"
      >
        <option value="">All</option>
        {(facets ?? []).map((f) => (
          <option key={f.value} value={f.value}>
            {f.value} ({f.count})
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section
      aria-label="Original SAT and ACT style practice"
      className="flex flex-col gap-4"
    >
      <p className="rounded-2xl border border-violet-200 bg-violet-50 p-3 text-sm text-violet-900">
        {summary?.notice ??
          "Original SAT/ACT-style practice written by Nilaa AI. Not official questions and not previous-year papers."}
      </p>
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        {select("Exam", filters.exam, summary?.exams, (v) =>
          update({
            exam: (v || undefined) as OfficialPracticeExam | undefined,
          }),
        )}
        {select("Domain", filters.domain, summary?.domains, (v) =>
          update({ domain: v || undefined }),
        )}
        {select("Skill", filters.skill, summary?.skills, (v) =>
          update({ skill: v || undefined }),
        )}
        {select("Difficulty", filters.difficulty, summary?.difficulties, (v) =>
          update({
            difficulty: (v || undefined) as
              OfficialPracticeDifficulty | undefined,
          }),
        )}
      </div>

      {error ? <ErrorBanner title="Original practice" message={error} /> : null}
      {loading && !questions ? (
        <LoadingCard message="Loading practice questions…" />
      ) : null}
      {questions && questions.total === 0 ? (
        <EmptyState
          title="No questions"
          description="Try another skill or difficulty."
        />
      ) : null}
      {questions && questions.items.length > 0 ? (
        <>
          <p className="text-xs font-bold text-slate-500">
            {questions.total} questions · page {page + 1} of {pages}
          </p>
          <ul className="grid gap-3 md:grid-cols-2">
            {questions.items.map((q) => (
              <QuestionCard key={q.code} token={token} question={q} />
            ))}
          </ul>
          <div className="flex items-center justify-between">
            <button
              type="button"
              disabled={page === 0 || loading}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page + 1 >= pages || loading}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      ) : null}
    </section>
  );
}
