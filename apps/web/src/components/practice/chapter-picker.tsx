"use client";

import { useMemo, useState } from "react";

import type { ContentChapterProgress } from "@/lib/api-client";

/** Class → subject → chapter picker driven by the published curriculum (ADR-014). */
export function ChapterPicker({
  chapters,
  selectedChapterId,
  onSelect,
}: {
  chapters: ContentChapterProgress[];
  selectedChapterId: string;
  onSelect: (chapterId: string) => void;
}) {
  const selected = chapters.find((c) => c.chapter_id === selectedChapterId);
  const grades = useMemo(
    () => Array.from(new Set(chapters.map((c) => c.grade))).sort((a, b) => b - a),
    [chapters]
  );
  const [grade, setGrade] = useState<number | null>(selected?.grade ?? grades[0] ?? null);
  const subjects = useMemo(
    () =>
      Array.from(
        new Set(chapters.filter((c) => c.grade === grade).map((c) => c.subject))
      ).sort(),
    [chapters, grade]
  );
  const [subject, setSubject] = useState<string | null>(selected?.subject ?? null);
  const activeSubject = subject && subjects.includes(subject) ? subject : subjects[0] ?? null;
  const list = chapters.filter((c) => c.grade === grade && c.subject === activeSubject);

  if (chapters.length === 0) return null;

  return (
    <section
      aria-label="Choose a chapter"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold text-slate-900">Choose a chapter</span>
        <div role="group" aria-label="Class" className="flex flex-wrap gap-1">
          {grades.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={g === grade}
              onClick={() => setGrade(g)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                g === grade
                  ? "border-indigo-600 bg-indigo-600 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Class {g}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Subject" className="flex flex-wrap gap-1">
          {subjects.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={s === activeSubject}
              onClick={() => setSubject(s)}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${
                s === activeSubject
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {list.map((c, i) => {
          const active = c.chapter_id === selectedChapterId;
          return (
            <li key={c.chapter_id}>
              <button
                type="button"
                onClick={() => onSelect(c.chapter_id)}
                aria-current={active ? "true" : undefined}
                className={`flex w-full items-center justify-between gap-2 rounded-md border px-3 py-2 text-left text-sm ${
                  active
                    ? "border-indigo-500 bg-indigo-50 text-indigo-950"
                    : "border-slate-200 bg-white text-slate-800 hover:bg-slate-50"
                }`}
              >
                <span>
                  <span className="mr-1.5 text-xs text-slate-500">{i + 1}.</span>
                  {c.title}
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    c.published > 0
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {c.published > 0 ? `${c.published} Qs` : "New"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
