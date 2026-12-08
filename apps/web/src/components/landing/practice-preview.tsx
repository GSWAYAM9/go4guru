"use client";

import Link from "next/link";
import { useState } from "react";

/**
 * A working sample from the Nilaa AI question pack (Class 10 Mathematics, Arithmetic
 * Progressions). Visitors can answer it; marking here mirrors how practice marks the
 * same question after sign-in.
 */
const SAMPLE = {
  chapter: "Class 10 · Mathematics · Arithmetic Progressions",
  stem: "Which term of the AP 11, 14, 17, … is 101?",
  options: [
    { key: "A", text: "30" },
    { key: "B", text: "32" },
    { key: "C", text: "33" },
    { key: "D", text: "31" },
  ],
  answer: "D",
  hint: "Write the nth term as a + (n − 1)d with a = 11 and d = 3, then set it equal to 101.",
  solution: "11 + (n − 1) × 3 = 101, so (n − 1) × 3 = 90, n − 1 = 30 and n = 31.",
} as const;

export function PracticePreview() {
  const [picked, setPicked] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const correct = picked === SAMPLE.answer;

  return (
    <div className="w-full rounded-2xl border border-slate-200 bg-white p-6 shadow-[0_18px_40px_-28px_rgba(10,72,205,0.35)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <span className="text-xs font-semibold text-slate-500">{SAMPLE.chapter}</span>
        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          Sample question
        </span>
      </div>

      <p className="mt-4 text-lg font-semibold text-[#0A48CD]">{SAMPLE.stem}</p>

      <div className="mt-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Answer options">
        {SAMPLE.options.map((opt) => {
          const chosen = picked === opt.key;
          const tone = !chosen
            ? "border-slate-200 hover:border-slate-400"
            : correct
              ? "border-emerald-600 bg-emerald-50"
              : "border-red-500 bg-red-50";
          return (
            <button
              key={opt.key}
              type="button"
              role="radio"
              aria-checked={chosen}
              onClick={() => setPicked(opt.key)}
              className={`flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${tone}`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                {opt.key}
              </span>
              <span className="font-mono text-slate-800">{opt.text}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 min-h-[72px] text-sm" aria-live="polite">
        {picked === null ? (
          showHint ? (
            <p className="rounded-lg bg-[#F5F7FC] p-3 text-slate-700">
              <span className="font-semibold text-[#0A48CD]">Hint: </span>
              {SAMPLE.hint}
            </p>
          ) : (
            <button
              type="button"
              onClick={() => setShowHint(true)}
              className="text-sm font-semibold text-[#1D4ED8] hover:underline"
            >
              Show a hint first
            </button>
          )
        ) : correct ? (
          <p className="rounded-lg bg-emerald-50 p-3 text-emerald-900">
            <span className="font-semibold">Correct. </span>
            {SAMPLE.solution}
          </p>
        ) : (
          <p className="rounded-lg bg-red-50 p-3 text-red-900">
            <span className="font-semibold">Not this one. </span>
            {SAMPLE.hint} Try another option.
          </p>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
        <span>This chapter has 100+ more questions</span>
        <Link href="/practice" className="font-semibold text-[#1D4ED8] hover:underline">
          Practise the chapter
        </Link>
      </div>
    </div>
  );
}
