"use client";

import { useEffect, useState } from "react";

interface PyqFilterBarProps {
  subjects: Array<{ name: string; count: number }>;
  chapters: Array<{ name: string; count: number }>;
  years: Array<{ year: string; count: number }>;
  selectedSubject: string;
  selectedChapter: string;
  selectedDifficulty: string;
  selectedQuestionType: string;
  selectedYear: string;
  hasVariantsOnly: boolean;
  searchQuery: string;
  totalResults: number;
  onSubjectChange: (sub: string) => void;
  onChapterChange: (ch: string) => void;
  onDifficultyChange: (diff: string) => void;
  onQuestionTypeChange: (type: string) => void;
  onYearChange: (yr: string) => void;
  onHasVariantsToggle: (val: boolean) => void;
  onSearchChange: (q: string) => void;
  onResetFilters: () => void;
}

export function PyqFilterBar({
  subjects,
  chapters,
  years,
  selectedSubject,
  selectedChapter,
  selectedDifficulty,
  selectedQuestionType,
  selectedYear,
  hasVariantsOnly,
  searchQuery,
  totalResults,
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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchChange(localSearch);
  };

  const isFiltered =
    selectedSubject !== "all" ||
    selectedChapter !== "all" ||
    selectedDifficulty !== "all" ||
    selectedQuestionType !== "all" ||
    selectedYear !== "all" ||
    hasVariantsOnly ||
    Boolean(searchQuery);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      {/* Top Search & Fast Toggle Row */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex items-center gap-2">
          <div className="relative flex-1">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              🔍
            </span>
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Search by topic, formula, keywords (e.g. 'Quadratic roots', 'Stomata', 'Gauss Law', 'Kinematics')..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50/60 pl-10 pr-4 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-[#1D4ED8] focus:outline-none transition"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => {
                  setLocalSearch("");
                  onSearchChange("");
                }}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>
          <button
            type="submit"
            className="rounded-xl bg-[#0B104A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition shadow-xs"
          >
            Search
          </button>
        </form>

        <div className="flex items-center gap-2">
          {/* 20 Similar Variations Toggle */}
          <button
            type="button"
            onClick={() => onHasVariantsToggle(!hasVariantsOnly)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold border transition flex items-center gap-1.5 ${
              hasVariantsOnly
                ? "bg-amber-100 text-amber-900 border-amber-300 ring-2 ring-amber-400/30"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            <span>✨ 20 Similar Variants</span>
          </button>

          {isFiltered && (
            <button
              type="button"
              onClick={onResetFilters}
              className="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 px-3 py-2 text-xs font-semibold transition"
            >
              Reset Filters
            </button>
          )}
        </div>
      </div>

      {/* Subject Selector Horizontal Chips */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
          Subject Filter
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSubjectChange("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              selectedSubject === "all"
                ? "bg-[#1D4ED8] text-white font-bold"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            All Subjects
          </button>
          {subjects.map((s) => (
            <button
              key={s.name}
              type="button"
              onClick={() => onSubjectChange(s.name)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition flex items-center gap-1.5 ${
                selectedSubject === s.name
                  ? "bg-[#1D4ED8] text-white font-bold"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              <span>{s.name}</span>
              <span className={`text-[10px] ${selectedSubject === s.name ? "text-white/80" : "text-slate-400"}`}>
                ({s.count})
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Dropdown Filters Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1 border-t border-slate-100">
        {/* Chapter */}
        <div>
          <label className="block text-[11px] font-bold text-slate-500 mb-1">Chapter</label>
          <select
            value={selectedChapter}
            onChange={(e) => onChapterChange(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="all">All Chapters ({chapters.length})</option>
            {chapters.map((ch) => (
              <option key={ch.name} value={ch.name}>
                {ch.name} ({ch.count})
              </option>
            ))}
          </select>
        </div>

        {/* Difficulty */}
        <div>
          <label className="block text-[11px] font-bold text-slate-500 mb-1">Difficulty</label>
          <select
            value={selectedDifficulty}
            onChange={(e) => onDifficultyChange(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="all">All Difficulties</option>
            <option value="EASY">Easy / Foundational</option>
            <option value="MEDIUM">Medium / Intermediate</option>
            <option value="HARD">Hard / Senior Rigor</option>
          </select>
        </div>

        {/* Question Type */}
        <div>
          <label className="block text-[11px] font-bold text-slate-500 mb-1">Question Type</label>
          <select
            value={selectedQuestionType}
            onChange={(e) => onQuestionTypeChange(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="all">All Types</option>
            <option value="MCQ">MCQ (Multiple Choice)</option>
            <option value="Short Answer">Short Answer</option>
            <option value="Long Answer">Long Answer</option>
            <option value="Subjective / Conceptual">Subjective / Conceptual</option>
          </select>
        </div>

        {/* Examination Year */}
        <div>
          <label className="block text-[11px] font-bold text-slate-500 mb-1">Exam Year</label>
          <select
            value={selectedYear}
            onChange={(e) => onYearChange(e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="all">All Examination Years</option>
            {years.map((y) => (
              <option key={y.year} value={y.year}>
                {y.year} ({y.count})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Status Bar */}
      <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
        <span>
          Showing <strong>{totalResults.toLocaleString()}</strong> authentic questions matching active filters
        </span>
      </div>
    </div>
  );
}
