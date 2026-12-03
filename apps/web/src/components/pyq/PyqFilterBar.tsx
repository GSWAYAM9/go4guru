"use client";

import { useEffect, useMemo, useState } from "react";
import type { PyqFacetChapter } from "@/lib/pyq-db";

interface PyqFilterBarProps {
  subjects: Array<{ name: string; count: number }>;
  chapters: PyqFacetChapter[];
  years: Array<{ year: string; count: number }>;
  questionTypes: Array<{ name: string; count: number }>;
  loadingFacets: boolean;
  selectedTrack: string;
  selectedSubject: string;
  selectedChapter: string;
  selectedDifficulty: string;
  selectedQuestionType: string;
  selectedYear: string;
  hasVariantsOnly: boolean;
  searchQuery: string;
  totalResults: number;
  loadingResults: boolean;
  onSubjectChange: (sub: string) => void;
  /** track is set when the chapter was picked from another class/exam's group. */
  onChapterChange: (ch: string, track?: string) => void;
  onDifficultyChange: (diff: string) => void;
  onQuestionTypeChange: (type: string) => void;
  onYearChange: (yr: string) => void;
  onHasVariantsToggle: (val: boolean) => void;
  onSearchChange: (q: string) => void;
  onResetFilters: () => void;
}

const DIFFICULTIES = [
  { value: "all", label: "Any" },
  { value: "EASY", label: "Easy" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HARD", label: "Hard" },
];

const selectClass =
  "w-full appearance-none rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-8 text-sm text-slate-800 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-50 disabled:text-slate-400";

function Chevron() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
    >
      <path fill="currentColor" d="M5.5 7.5 10 12l4.5-4.5z" />
    </svg>
  );
}

/** "Class 12 CBSE Board & NCERT" -> "Class 12"; "JEE Main (Engineering PYQ)" -> "JEE Main". */
function shortTrackLabel(label: string): string {
  return label.split(/\s+/).slice(0, 2).join(" ");
}

function Field({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-semibold text-slate-600">{label}</span>
      <span className="relative block">{children}</span>
    </label>
  );
}

export function PyqFilterBar({
  subjects,
  chapters,
  years,
  questionTypes,
  loadingFacets,
  selectedTrack,
  selectedSubject,
  selectedChapter,
  selectedDifficulty,
  selectedQuestionType,
  selectedYear,
  hasVariantsOnly,
  searchQuery,
  totalResults,
  loadingResults,
  onSubjectChange,
  onChapterChange,
  onDifficultyChange,
  onQuestionTypeChange,
  onYearChange,
  onHasVariantsToggle,
  onSearchChange,
  onResetFilters,
}: PyqFilterBarProps) {
  const [localSearch, setLocalSearch] = useState(searchQuery);

  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  const singleSubject = selectedSubject !== "all";
  const allTracks = selectedTrack === "all";
  // With every class and subject selected the chapter list would mix hundreds of chapters,
  // so ask for a subject first.
  const needsSubject = allTracks && !singleSubject;

  // Group chapters by subject (one class/exam chosen) or by class/exam (one subject chosen);
  // questions the import could not place in a chapter go last in each group.
  const chapterGroups = useMemo(() => {
    const groups = new Map<string, { label: string; tagged: PyqFacetChapter[]; untagged: PyqFacetChapter[] }>();
    for (const ch of chapters) {
      const key = singleSubject ? ch.track : ch.subject;
      const label = singleSubject ? shortTrackLabel(ch.trackLabel) : ch.subject;
      const g = groups.get(key) ?? { label, tagged: [], untagged: [] };
      (ch.untagged ? g.untagged : g.tagged).push(ch);
      groups.set(key, g);
    }
    return Array.from(groups.entries());
  }, [chapters, singleSubject]);
  const taggedChapterCount = chapters.filter((c) => !c.untagged).length;
  const groupByTrack = singleSubject && allTracks;
  const encode = (ch: PyqFacetChapter) => (groupByTrack ? `${ch.track}::${ch.name}` : ch.name);
  // Picking a chapter from a class/exam group selects that class too, so once a chapter is
  // chosen the list is flat again and the plain chapter name is the value.
  const selectedValue = selectedChapter;

  const activeFilters: Array<{ key: string; label: string; clear: () => void }> = [];
  if (searchQuery) activeFilters.push({ key: "q", label: `“${searchQuery}”`, clear: () => onSearchChange("") });
  if (selectedSubject !== "all")
    activeFilters.push({ key: "s", label: selectedSubject, clear: () => onSubjectChange("all") });
  if (selectedChapter !== "all")
    activeFilters.push({ key: "c", label: selectedChapter, clear: () => onChapterChange("all") });
  if (selectedDifficulty !== "all")
    activeFilters.push({
      key: "d",
      label: selectedDifficulty.charAt(0) + selectedDifficulty.slice(1).toLowerCase(),
      clear: () => onDifficultyChange("all"),
    });
  if (selectedQuestionType !== "all")
    activeFilters.push({ key: "t", label: selectedQuestionType, clear: () => onQuestionTypeChange("all") });
  if (selectedYear !== "all") activeFilters.push({ key: "y", label: selectedYear, clear: () => onYearChange("all") });
  if (hasVariantsOnly)
    activeFilters.push({ key: "v", label: "Has practice variants", clear: () => onHasVariantsToggle(false) });

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
      {/* Search */}
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          onSearchChange(localSearch.trim());
        }}
        className="flex gap-2"
      >
        <div className="relative flex-1">
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          >
            <path
              fill="currentColor"
              d="M8.5 3a5.5 5.5 0 0 1 4.38 8.83l3.65 3.64-1.06 1.06-3.64-3.65A5.5 5.5 0 1 1 8.5 3Zm0 1.5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"
            />
          </svg>
          <input
            type="search"
            aria-label="Search questions"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Search questions, topics or papers — e.g. projectile, stomata, JEE Main 2024"
            className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <button
          type="submit"
          className="rounded-lg bg-[#0B104A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1D4ED8]"
        >
          Search
        </button>
      </form>

      {/* Subject */}
      <div>
        <p className="mb-2 text-xs font-semibold text-slate-600">Subject</p>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Subject">
          {[{ name: "all", count: subjects.reduce((n, s) => n + s.count, 0) }, ...subjects].map((s) => {
            const active = selectedSubject === s.name;
            return (
              <button
                key={s.name}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSubjectChange(s.name)}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition ${
                  active
                    ? "border-[#1D4ED8] bg-[#1D4ED8] font-semibold text-white shadow-xs"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                {s.name === "all" ? "All subjects" : s.name}
                <span
                  className={`rounded-full px-1.5 text-[11px] tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {s.count.toLocaleString()}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chapter, year, type */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field
          label={singleSubject ? `${selectedSubject} chapter` : "Chapter"}
          className="sm:col-span-2"
        >
          <select
            value={selectedValue}
            onChange={(e) => {
              const v = e.target.value;
              const sep = v.indexOf("::");
              if (sep > 0) onChapterChange(v.slice(sep + 2), v.slice(0, sep));
              else onChapterChange(v);
            }}
            disabled={loadingFacets || needsSubject}
            className={selectClass}
          >
            <option value="all">
              {needsSubject
                ? "Choose a subject first"
                : loadingFacets
                  ? "Loading chapters…"
                  : `All chapters (${taggedChapterCount.toLocaleString()})`}
            </option>
            {needsSubject
              ? null
              : chapterGroups.map(([key, g]) => {
                  const opts = [...g.tagged, ...g.untagged].map((ch) => (
                    <option key={`${key}|${ch.name}`} value={encode(ch)}>
                      {ch.name}
                      {ch.untagged ? " (not tagged to a chapter)" : ""} · {ch.count.toLocaleString()}
                    </option>
                  ));
                  return chapterGroups.length === 1 ? (
                    opts
                  ) : (
                    <optgroup key={key} label={g.label}>
                      {opts}
                    </optgroup>
                  );
                })}
          </select>
          <Chevron />
        </Field>

        <Field label="Exam year">
          <select value={selectedYear} onChange={(e) => onYearChange(e.target.value)} className={selectClass}>
            <option value="all">All years</option>
            {years.map((y) => (
              <option key={y.year} value={y.year}>
                {y.year} · {y.count.toLocaleString()}
              </option>
            ))}
          </select>
          <Chevron />
        </Field>

        <Field label="Question type">
          <select
            value={selectedQuestionType}
            onChange={(e) => onQuestionTypeChange(e.target.value)}
            className={selectClass}
          >
            <option value="all">All types</option>
            {questionTypes.map((t) => (
              <option key={t.name} value={t.name}>
                {t.name} · {t.count.toLocaleString()}
              </option>
            ))}
          </select>
          <Chevron />
        </Field>
      </div>

      {/* Difficulty + variants */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-slate-600">Difficulty</span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5" role="radiogroup" aria-label="Difficulty">
            {DIFFICULTIES.map((d) => {
              const active = selectedDifficulty === d.value;
              return (
                <button
                  key={d.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onDifficultyChange(d.value)}
                  className={`rounded-md px-3 py-1 text-sm transition ${
                    active ? "bg-white font-semibold text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={hasVariantsOnly}
            onChange={(e) => onHasVariantsToggle(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          Only questions with practice variants
        </label>
      </div>

      {/* Result count + active filters */}
      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
        <p className="mr-1 text-sm text-slate-600" aria-live="polite">
          {loadingResults ? (
            "Searching…"
          ) : (
            <>
              <strong className="text-slate-900">{totalResults.toLocaleString()}</strong>{" "}
              {totalResults === 1 ? "question" : "questions"}
            </>
          )}
        </p>
        {activeFilters.map((f) => (
          <button
            key={f.key}
            type="button"
            onClick={f.clear}
            aria-label={`Remove filter ${f.label}`}
            className="inline-flex max-w-xs items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 py-1 pl-3 pr-2 text-xs font-medium text-indigo-900 hover:bg-indigo-100"
          >
            <span className="truncate">{f.label}</span>
            <span aria-hidden="true" className="text-indigo-400">
              ✕
            </span>
          </button>
        ))}
        {activeFilters.length > 1 ? (
          <button
            type="button"
            onClick={onResetFilters}
            className="text-xs font-semibold text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
          >
            Clear all
          </button>
        ) : null}
      </div>
    </div>
  );
}
