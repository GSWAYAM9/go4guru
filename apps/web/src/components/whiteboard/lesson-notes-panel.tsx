"use client";

import katex from "katex";
import { useEffect, useRef, useState, type FormEvent } from "react";
import type { LessonNoteEntry } from "@/lib/whiteboard-engine";

interface LessonNotesPanelProps {
  notes: LessonNoteEntry[];
  isPlanning: boolean;
  isListening: boolean;
  speechSupported: boolean;
  transcriptDraft?: string;
  onAskQuestion: (prompt: string) => void;
  onToggleSpeechInput: () => void;
  onDownloadNotes: () => void;
  onClose: () => void;
}

function renderMathSafe(latex: string): string {
  try {
    return katex.renderToString(latex, {
      throwOnError: false,
      displayMode: false,
      strict: "ignore",
      trust: false,
    });
  } catch {
    return latex;
  }
}

export function LessonNotesPanel({
  notes,
  isPlanning,
  isListening,
  speechSupported,
  transcriptDraft = "",
  onAskQuestion,
  onToggleSpeechInput,
  onDownloadNotes,
  onClose,
}: LessonNotesPanelProps) {
  const [draft, setDraft] = useState("");
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [notes.length]);

  const inputValue = isListening && transcriptDraft ? transcriptDraft : draft;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = inputValue.trim();
    if (!cleaned) return;
    onAskQuestion(cleaned);
    setDraft("");
  }

  return (
    <aside
      aria-label="Lesson notes"
      className="flex h-full w-full flex-col border-l border-slate-200/90 bg-white lg:w-[372px] lg:shrink-0"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-base font-bold text-[#0B104A]">
            Lesson notes
          </h2>
          {notes.length > 0 ? (
            <span className="rounded-full bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8] tabular-nums">
              {notes.length}
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDownloadNotes}
            aria-label="Download lesson notes"
            title="Download lesson notes (.md)"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#0B104A]"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M10 3.5V12.5M10 12.5L6.5 9M10 12.5L13.5 9M4 15.5H16"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lesson notes"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-[#0B104A]"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M5 5L15 15M15 5L5 15"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Scrollable Notes Feed */}
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
        {notes.length === 0 ? (
          <div className="flex h-full min-h-[240px] flex-col items-center justify-center px-6 text-center">
            <p className="text-sm leading-relaxed text-slate-500">
              {isPlanning
                ? "Everything Nilaa AI explains will appear here, so you can read back over it. Ask a question below any time."
                : "Your synchronized whiteboard notes and step-by-step formulas will collect here as the class runs."}
            </p>
          </div>
        ) : (
          notes.map((entry) => {
            const isStudent = entry.role === "student";
            const isHomework = entry.role === "homework";
            return (
              <article
                key={entry.id}
                className={`rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  isStudent
                    ? "ml-6 bg-[#0B104A] text-white"
                    : isHomework
                      ? "border border-[#1D4ED8]/25 bg-[#EFF6FF] text-slate-800"
                      : "mr-3 border border-slate-200/70 bg-[#F8F9FC] text-slate-800"
                }`}
              >
                {entry.title ? (
                  <p
                    className={`mb-1 text-xs font-bold uppercase tracking-wide ${
                      isStudent ? "text-blue-200" : "text-[#1D4ED8]"
                    }`}
                  >
                    {entry.stepNumber ? `Step ${entry.stepNumber} · ` : ""}
                    {entry.title}
                  </p>
                ) : null}
                <p className="whitespace-pre-line">{entry.text}</p>
                {entry.formulaLatex ? (
                  <div
                    className={`mt-2 overflow-x-auto rounded-lg px-2.5 py-1.5 text-xs ${
                      isStudent
                        ? "bg-white/10 text-white"
                        : "border border-slate-200/80 bg-white text-[#0B104A]"
                    }`}
                    dangerouslySetInnerHTML={{
                      __html: renderMathSafe(entry.formulaLatex),
                    }}
                  />
                ) : null}
              </article>
            );
          })
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Bottom Ask Composer */}
      <div className="border-t border-slate-200/80 bg-white p-4">
        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          <label htmlFor="lesson-notes-composer" className="sr-only">
            Ask Nilaa AI about this lesson
          </label>
          <textarea
            id="lesson-notes-composer"
            rows={2}
            value={inputValue}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            placeholder="Ask Nilaa AI about this lesson..."
            className="min-h-[54px] flex-1 resize-none rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
          />
          <button
            type="button"
            onClick={onToggleSpeechInput}
            aria-label={isListening ? "Stop voice input" : "Speak a question"}
            title={
              speechSupported
                ? "Speak a question"
                : "Microphone dictation unavailable in this browser"
            }
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition ${
              isListening
                ? "border-[#C2410C] bg-[#FFF7ED] text-[#C2410C]"
                : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
            }`}
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="7"
                y="3"
                width="6"
                height="9"
                rx="3"
                stroke="currentColor"
                strokeWidth="1.7"
              />
              <path
                d="M4.5 9.5C4.5 12.5 7 15 10 15C13 15 15.5 12.5 15.5 9.5M10 15V17.5"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            </svg>
          </button>
          <button
            type="submit"
            aria-label="Send question to Nilaa AI"
            disabled={!inputValue.trim()}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0B104A] text-white transition hover:bg-[#17217A] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M17 3L9.5 10.5M17 3L12.2 17L9.5 10.5M17 3L3 7.8L9.5 10.5"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </form>
        <p className="mt-2 text-[11px] leading-snug text-slate-500">
          Type or say a question. It adapts where the lesson goes next; for a
          quick pause, use Hand up.
        </p>
      </div>
    </aside>
  );
}
