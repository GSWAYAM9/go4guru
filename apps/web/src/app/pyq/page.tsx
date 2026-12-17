"use client";

import { currentPyqId } from "@/lib/pyq-ids";
import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import "katex/dist/katex.min.css";
import { PyqTrackSelector } from "@/components/pyq/PyqTrackSelector";
import { PyqFilterBar } from "@/components/pyq/PyqFilterBar";
import { PyqQuestionCard } from "@/components/pyq/PyqQuestionCard";
import { PyqSimilarVariantsModal } from "@/components/pyq/PyqSimilarVariantsModal";
import { PyqPracticeModal } from "@/components/pyq/PyqPracticeModal";
import { PyqExportModal } from "@/components/pyq/PyqExportModal";
import type {
  PyqFacetsResponse,
  PyqOverviewResponse,
  PyqQuestion,
  PyqQueryResponse,
} from "@/lib/pyq-db";

export default function PyqDashboardPage() {
  // Global metadata state
  const [overview, setOverview] = useState<PyqOverviewResponse | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Filter state
  const [selectedTrack, setSelectedTrack] = useState<string>("all");
  const [selectedSubject, setSelectedSubject] = useState<string>("all");
  const [selectedChapter, setSelectedChapter] = useState<string>("all");
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>("all");
  const [selectedQuestionType, setSelectedQuestionType] = useState<string>("all");
  const [selectedYear, setSelectedYear] = useState<string>("all");
  const [hasVariantsOnly, setHasVariantsOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [bookmarkedOnly, setBookmarkedOnly] = useState<boolean>(false);

  // Results state
  const [queryResult, setQueryResult] = useState<PyqQueryResponse | null>(null);
  const [loadingQuestions, setLoadingQuestions] = useState(true);

  // Bookmarks in localStorage
  const [bookmarks, setBookmarks] = useState<string[]>([]);

  // Modals state
  const [activeVariantsQuestion, setActiveVariantsQuestion] = useState<PyqQuestion | null>(null);
  const [practiceModalOpen, setPracticeModalOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);

  // Load bookmarks on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem("go4guru_pyq_bookmarks");
      if (saved) {
        // Older bookmarks may hold pre-rename ids; map them to the current ones.
        const ids = (JSON.parse(saved) as string[]).map(currentPyqId);
        setBookmarks([...new Set(ids)]);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const toggleBookmark = useCallback((id: string) => {
    setBookmarks((prev) => {
      let next: string[];
      if (prev.includes(id)) {
        next = prev.filter((item) => item !== id);
      } else {
        next = [...prev, id];
      }
      try {
        localStorage.setItem("go4guru_pyq_bookmarks", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  // Fetch overview metadata
  useEffect(() => {
    async function fetchOverview() {
      try {
        setLoadingOverview(true);
        const res = await fetch("/api/pyq?overview=true");
        if (res.ok) {
          const data: PyqOverviewResponse = await res.json();
          setOverview(data);
        }
      } catch (err) {
        console.error("Failed to load PYQ overview:", err);
      } finally {
        setLoadingOverview(false);
      }
    }
    void fetchOverview();
  }, []);

  // Filter options for the selected track and subject: the chapter list only offers
  // chapters of the chosen subject, with counts that match the result list.
  const [facets, setFacets] = useState<PyqFacetsResponse | null>(null);
  const [loadingFacets, setLoadingFacets] = useState(true);
  useEffect(() => {
    let cancelled = false;
    async function fetchFacets() {
      setLoadingFacets(true);
      try {
        const params = new URLSearchParams({ facets: "true" });
        if (selectedTrack !== "all") params.set("track", selectedTrack);
        if (selectedSubject !== "all") params.set("subject", selectedSubject);
        const res = await fetch(`/api/pyq?${params.toString()}`);
        if (res.ok && !cancelled) setFacets((await res.json()) as PyqFacetsResponse);
      } catch (err) {
        console.error("Failed to load PYQ filters:", err);
      } finally {
        if (!cancelled) setLoadingFacets(false);
      }
    }
    void fetchFacets();
    return () => {
      cancelled = true;
    };
  }, [selectedTrack, selectedSubject]);

  // Fetch questions when filters change
  const fetchQuestions = useCallback(async () => {
    try {
      setLoadingQuestions(true);
      const params = new URLSearchParams();
      if (selectedTrack !== "all") params.set("track", selectedTrack);
      if (selectedSubject !== "all") params.set("subject", selectedSubject);
      if (selectedChapter !== "all") params.set("chapter", selectedChapter);
      if (selectedDifficulty !== "all") params.set("difficulty", selectedDifficulty);
      if (selectedQuestionType !== "all") params.set("questionType", selectedQuestionType);
      if (selectedYear !== "all") params.set("year", selectedYear);
      if (hasVariantsOnly) params.set("hasVariantsOnly", "true");
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      params.set("page", String(currentPage));
      params.set("limit", "20");

      const res = await fetch(`/api/pyq?${params.toString()}`);
      if (res.ok) {
        const data: PyqQueryResponse = await res.json();
        setQueryResult(data);
      }
    } catch (err) {
      console.error("Failed to fetch questions:", err);
    } finally {
      setLoadingQuestions(false);
    }
  }, [
    selectedTrack,
    selectedSubject,
    selectedChapter,
    selectedDifficulty,
    selectedQuestionType,
    selectedYear,
    hasVariantsOnly,
    searchQuery,
    currentPage,
  ]);

  useEffect(() => {
    void fetchQuestions();
  }, [fetchQuestions]);

  // Filter bookmarked if active
  const displayedQuestions = useMemo(() => {
    if (!queryResult) return [];
    if (!bookmarkedOnly) return queryResult.questions;
    return queryResult.questions.filter((q) => bookmarks.includes(q.id));
  }, [queryResult, bookmarkedOnly, bookmarks]);

  const handleResetFilters = () => {
    setSelectedSubject("all");
    setSelectedChapter("all");
    setSelectedDifficulty("all");
    setSelectedQuestionType("all");
    setSelectedYear("all");
    setHasVariantsOnly(false);
    setSearchQuery("");
    setCurrentPage(1);
    setBookmarkedOnly(false);
  };

  const currentTrackLabel = useMemo(() => {
    if (selectedTrack === "all") return "All Examination Tracks";
    const t = overview?.tracks.find((item) => item.trackKey === selectedTrack);
    return t ? t.trackLabel : selectedTrack;
  }, [overview, selectedTrack]);

  return (
    <>
      <main className="min-h-screen bg-slate-50/50 pb-20">
        {/* Top Header Hero */}
        <section className="border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="rounded-full bg-indigo-50 border border-indigo-200 px-3 py-1 text-xs font-bold text-[#0A48CD]">
                    Previous-year question bank
                  </span>
                  {overview ? (
                    <>
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-bold text-emerald-800">
                        {overview.totalQuestions.toLocaleString()} questions
                      </span>
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-900">
                        {overview.totalVariants.toLocaleString()} practice variants
                      </span>
                    </>
                  ) : null}
                </div>

                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0A48CD] font-display tracking-tight">
                  Previous-Year Questions &amp; NCERT Solutions
                </h1>
                <p className="text-sm text-slate-600 max-w-3xl leading-relaxed">
                  Pick a section, then a subject and chapter: JEE Main, JEE Advanced and NEET UG papers,
                  CBSE Board PYQs for Class 10 and 12, and NCERT Solutions for Classes 6–12. Not
                  affiliated with CBSE, NCERT or NTA.
                </p>
                <Link
                  href="/pyq/sat-act"
                  className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-[#0A48CD] hover:border-[#1565E8]"
                >
                  SAT &amp; ACT official practice →
                </Link>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
                {/* Bookmarks Toggle */}
                <button
                  type="button"
                  onClick={() => setBookmarkedOnly(!bookmarkedOnly)}
                  className={`flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold border transition ${
                    bookmarkedOnly
                      ? "bg-amber-500 text-white border-amber-600 shadow-xs"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <span>★</span>
                  <span>Saved Questions</span>
                  <span className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    bookmarkedOnly ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}>
                    {bookmarks.length}
                  </span>
                </button>

                {/* Timed Practice Modal */}
                <button
                  type="button"
                  onClick={() => setPracticeModalOpen(true)}
                  disabled={!queryResult || queryResult.questions.length === 0}
                  className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white shadow-xs transition disabled:opacity-40"
                >
                  <span>⏱️</span>
                  <span>Timed Practice</span>
                </button>

                {/* Export Practice Sheet */}
                <button
                  type="button"
                  onClick={() => setExportModalOpen(true)}
                  disabled={!queryResult || queryResult.questions.length === 0}
                  className="flex items-center gap-1.5 rounded-xl bg-[#1565E8] hover:bg-[#1D4ED8] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition disabled:opacity-40"
                >
                  <span>📥</span>
                  <span>Export Sheet</span>
                </button>

                {/* Whiteboard Studio Shortcut */}
                <Link
                  href="/whiteboard"
                  className="flex items-center gap-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-4 py-2.5 text-xs font-bold text-[#0A48CD] transition"
                >
                  <span>🧠</span>
                  <span>Whiteboard Studio</span>
                </Link>
              </div>
            </div>

            {/* Track Selector Horizontal Tabs */}
            <div className="mt-8">
              <PyqTrackSelector
                selectedTrack={selectedTrack}
                tracks={overview?.tracks || []}
                totalAllQuestions={overview?.totalQuestions || 0}
                onSelectTrack={(trackKey) => {
                  setSelectedTrack(trackKey);
                  setSelectedSubject("all");
                  setSelectedChapter("all");
                  setCurrentPage(1);
                }}
              />
            </div>
          </div>
        </section>

        {/* Main Content Area */}
        <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
          {/* Filter Bar */}
          <PyqFilterBar
            subjects={facets?.subjects || []}
            chapters={facets?.chapters || []}
            years={facets?.years || []}
            questionTypes={facets?.questionTypes || []}
            loadingFacets={loadingFacets}
            loadingResults={loadingQuestions}
            selectedSubject={selectedSubject}
            selectedChapter={selectedChapter}
            selectedDifficulty={selectedDifficulty}
            selectedQuestionType={selectedQuestionType}
            selectedYear={selectedYear}
            hasVariantsOnly={hasVariantsOnly}
            searchQuery={searchQuery}
            totalResults={queryResult?.total || 0}
            onSubjectChange={(s) => {
              setSelectedSubject(s);
              // A chapter belongs to one subject: clear it when the subject changes.
              setSelectedChapter("all");
              setCurrentPage(1);
            }}
            selectedTrack={selectedTrack}
            onChapterChange={(ch, track) => {
              // Picking a chapter from a class/exam group also selects that class/exam.
              if (track && track !== selectedTrack) setSelectedTrack(track);
              setSelectedChapter(ch);
              setCurrentPage(1);
            }}
            onDifficultyChange={(diff) => {
              setSelectedDifficulty(diff);
              setCurrentPage(1);
            }}
            onQuestionTypeChange={(t) => {
              setSelectedQuestionType(t);
              setCurrentPage(1);
            }}
            onYearChange={(yr) => {
              setSelectedYear(yr);
              setCurrentPage(1);
            }}
            onHasVariantsToggle={(val) => {
              setHasVariantsOnly(val);
              setCurrentPage(1);
            }}
            onSearchChange={(q) => {
              setSearchQuery(q);
              setCurrentPage(1);
            }}
            onResetFilters={handleResetFilters}
          />

          {/* Question List Area */}
          <div className="space-y-4">
            {loadingQuestions ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-3 shadow-xs">
                <div className="mx-auto h-8 w-8 animate-spin rounded-full border-3 border-indigo-600 border-t-transparent" />
                <p className="text-sm font-semibold text-slate-700">
                  Loading questions…
                </p>
              </div>
            ) : displayedQuestions.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-4 shadow-xs">
                <span className="text-4xl">🔍</span>
                <h3 className="text-base font-bold text-slate-800">
                  No matching questions found
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Try clearing your search query or relaxing your difficulty and chapter filters to view more questions.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="rounded-xl bg-[#1565E8] hover:bg-[#1D4ED8] px-5 py-2.5 text-xs font-bold text-white transition shadow-xs"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  {displayedQuestions.map((q, idx) => (
                    <PyqQuestionCard
                      key={`${q.id}-${idx}`}
                      question={q}
                      index={(currentPage - 1) * 20 + idx + 1}
                      isBookmarked={bookmarks.includes(q.id)}
                      onToggleBookmark={toggleBookmark}
                      onOpenVariantsModal={(question) => setActiveVariantsQuestion(question)}
                    />
                  ))}
                </div>

                {/* Pagination Bar */}
                {queryResult && queryResult.totalPages > 1 && (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <p className="text-xs text-slate-500">
                      Showing <strong>{(currentPage - 1) * 20 + 1}</strong> to{" "}
                      <strong>{Math.min(currentPage * 20, queryResult.total)}</strong> of{" "}
                      <strong>{queryResult.total.toLocaleString()}</strong> questions
                    </p>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                        disabled={currentPage === 1}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition"
                      >
                        ← Prev
                      </button>

                      <span className="px-3 text-xs font-semibold text-slate-700">
                        Page {currentPage} of {queryResult.totalPages}
                      </span>

                      <button
                        type="button"
                        onClick={() => setCurrentPage((prev) => Math.min(queryResult.totalPages, prev + 1))}
                        disabled={currentPage >= queryResult.totalPages}
                        className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition"
                      >
                        Next →
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </section>

        {/* 20 Similar Variants Modal */}
        {activeVariantsQuestion && (
          <PyqSimilarVariantsModal
            question={activeVariantsQuestion}
            onClose={() => setActiveVariantsQuestion(null)}
            onSelectVariantForWhiteboard={(variantText, chapter) => {
              window.location.href = `/whiteboard?topic=${encodeURIComponent(`${chapter}: ${variantText.slice(0, 100)}`)}`;
            }}
          />
        )}

        {/* Timed Practice Modal */}
        {practiceModalOpen && queryResult && queryResult.questions.length > 0 && (
          <PyqPracticeModal
            questions={queryResult.questions}
            onClose={() => setPracticeModalOpen(false)}
          />
        )}

        {/* Export Practice Sheet Modal */}
        {exportModalOpen && queryResult && (
          <PyqExportModal
            questions={displayedQuestions}
            trackName={currentTrackLabel}
            onClose={() => setExportModalOpen(false)}
          />
        )}
      </main>
    </>
  );
}
