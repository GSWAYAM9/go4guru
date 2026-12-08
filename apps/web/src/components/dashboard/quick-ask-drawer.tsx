"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type {
  QuickCheckQuestion,
  SyllabusChapter,
} from "@/lib/dashboard-logic";

interface QuickAskDrawerProps {
  open: boolean;
  onClose: () => void;
  gradeLabel: string;
  board: string;
  chapters: ReadonlyArray<SyllabusChapter>;
  initialChapterId?: string | null;
  onMasteryEarned: (chapterId: string) => void;
}

export function QuickAskDrawer({
  open,
  onClose,
  gradeLabel,
  board,
  chapters,
  initialChapterId,
  onMasteryEarned,
}: QuickAskDrawerProps) {
  const [selectedChapterId, setSelectedChapterId] = useState<string>(
    initialChapterId ?? chapters[0]?.id ?? ""
  );
  const [customDoubt, setCustomDoubt] = useState("");
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [submittedNote, setSubmittedNote] = useState<string | null>(null);
  const prevOpenRef = useRef(false);
  const prevInitialRef = useRef<string | null | undefined>(initialChapterId);

  useEffect(() => {
    const justOpened = open && !prevOpenRef.current;
    const initialChanged = open && initialChapterId !== prevInitialRef.current;
    prevOpenRef.current = open;
    prevInitialRef.current = initialChapterId;

    if (!justOpened && !initialChanged) return;

    if (initialChapterId && chapters.some((c) => c.id === initialChapterId)) {
      setSelectedChapterId(initialChapterId);
      setSelectedOption(null);
      setSubmittedNote(null);
    } else if (chapters[0]) {
      setSelectedChapterId((prev) =>
        chapters.some((c) => c.id === prev) ? prev : chapters[0].id
      );
      setSelectedOption(null);
    }
  }, [open, initialChapterId, chapters]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const topicChapter =
    chapters.find((c) => c.id === selectedChapterId) ?? chapters[0];
  // Only chapters with a reviewed check question can run the 1-question pulse.
  const checkable = chapters.filter(
    (c): c is SyllabusChapter & { quickQuestion: QuickCheckQuestion } =>
      Boolean(c.quickQuestion)
  );
  const activeChapter =
    checkable.find((c) => c.id === selectedChapterId) ?? checkable[0];

  function handleOptionClick(idx: number) {
    if (!activeChapter) return;
    setSelectedOption(idx);
    if (idx === activeChapter.quickQuestion.correctIndex) {
      onMasteryEarned(activeChapter.id);
    }
  }

  function handleAskSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = customDoubt.trim();
    if (!cleaned) return;
    setSubmittedNote(cleaned);
  }

  const encodedTopic = encodeURIComponent(
    submittedNote || topicChapter?.title || "Core Concepts"
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Ask Nilaa AI Quick Tutor"
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col justify-between bg-white shadow-2xl"
      >
        <div className="overflow-y-auto p-6">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs font-semibold text-[#1D4ED8]">
                {gradeLabel} · {board} · Socratic Quick Check
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#0B104A]">
                Ask Nilaa AI
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Ask Nilaa AI drawer"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-[#0B104A]"
            >
              ×
            </button>
          </div>

          {/* Ask any topic */}
          <form onSubmit={handleAskSubmit} className="mt-5 space-y-2.5">
            <label
              htmlFor="quick-ask-input"
              className="block text-sm font-semibold text-[#0B104A]"
            >
              Type a doubt, formula, or chapter
            </label>
            <div className="flex gap-2">
              <input
                id="quick-ask-input"
                type="text"
                value={customDoubt}
                onChange={(e) => setCustomDoubt(e.target.value)}
                placeholder="e.g. Why is discriminant b² - 4ac important?"
                className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
              />
              <button
                type="submit"
                className="shrink-0 rounded-xl bg-[#0B104A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#17217A]"
              >
                Guide
              </button>
            </div>
          </form>

          {submittedNote ? (
            <div className="mt-4 rounded-xl border border-[#1D4ED8]/20 bg-[#EEF3FF] p-4 text-sm text-[#0B104A]">
              <p className="font-semibold">Guided Step 1 for &ldquo;{submittedNote}&rdquo;</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-700">
                Before jumping to the final answer, identify what is given and which core rule connects the quantities. Open the Live Whiteboard or AI Tutor below to draw it out together.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Link
                  href={`/whiteboard?topic=${encodedTopic}`}
                  className="rounded-lg bg-[#0B104A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#17217A]"
                >
                  Sketch on Live Board ↗
                </Link>
                <Link
                  href={`/tutor?topic=${encodedTopic}`}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B104A] hover:bg-slate-50"
                >
                  Open AI Tutor →
                </Link>
              </div>
            </div>
          ) : null}

          {/* Interactive Chapter Mastery Pulse Check */}
          {activeChapter ? (
            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="quick-check-chapter"
                  className="text-sm font-semibold text-[#0B104A]"
                >
                  1-Question Concept Pulse
                </label>
                <span className="text-xs text-slate-500">
                  {activeChapter.subject}
                </span>
              </div>

              <select
                id="quick-check-chapter"
                value={activeChapter.id}
                onChange={(e) => {
                  setSelectedChapterId(e.target.value);
                  setSelectedOption(null);
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
              >
                {checkable.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.subject} — {ch.title}
                  </option>
                ))}
              </select>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                <p className="text-sm font-medium leading-relaxed text-[#0B104A]">
                  {activeChapter.quickQuestion.prompt}
                </p>

                <div className="mt-3 space-y-2">
                  {activeChapter.quickQuestion.options.map((opt, idx) => {
                    const isPicked = selectedOption === idx;
                    const isCorrect =
                      idx === activeChapter.quickQuestion.correctIndex;
                    const showResult = selectedOption !== null;
                    let cls =
                      "border-slate-200 bg-white text-slate-800 hover:border-[#1D4ED8]/50";
                    if (showResult && isCorrect) {
                      cls =
                        "border-emerald-500 bg-emerald-50 text-emerald-950 font-semibold";
                    } else if (showResult && isPicked && !isCorrect) {
                      cls = "border-rose-400 bg-rose-50 text-rose-900";
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleOptionClick(idx)}
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${cls}`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {selectedOption !== null ? (
                  <p
                    role="status"
                    className={`mt-3 text-xs leading-relaxed ${
                      selectedOption === activeChapter.quickQuestion.correctIndex
                        ? "font-medium text-emerald-800"
                        : "font-medium text-amber-800"
                    }`}
                  >
                    {selectedOption === activeChapter.quickQuestion.correctIndex
                      ? "Correct — mastery updated! "
                      : "Almost — try reasoning from the core rule: "}
                    {activeChapter.quickQuestion.explanation}
                  </p>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer Launch Actions */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-6 py-4">
          <Link
            href={`/whiteboard?topic=${encodedTopic}`}
            className="flex-1 rounded-xl bg-[#0B104A] px-4 py-2.5 text-center text-xs font-semibold text-white transition hover:bg-[#17217A] whitespace-nowrap"
          >
            Launch Live Whiteboard
          </Link>
          <Link
            href={`/tutor?topic=${encodedTopic}`}
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-center text-xs font-semibold text-[#0B104A] transition hover:bg-slate-100 whitespace-nowrap"
          >
            Full AI Tutor
          </Link>
        </div>
      </div>
    </div>
  );
}
