"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import type { SavedWhiteboardSession } from "@/lib/whiteboard-engine";
import { Go4GuruMark } from "./go4guru-mark";

interface StarterChip {
  topic: string;
  subject: string;
  badge: string;
}

interface WhiteboardLaunchCardProps {
  studentName: string;
  initialTopic: string;
  starterTopics: StarterChip[];
  activeSession: SavedWhiteboardSession | null;
  recentSessions: Array<{
    id: string;
    topic: string;
    displayTitle: string;
    subject: string;
    updatedAt: string;
    completedSegments: number;
    totalSegments: number;
  }>;
  onStartTopic: (topic: string, mode: "guided_ai" | "demo_offline") => void;
  onResumeSaved: () => void;
}

export function WhiteboardLaunchCard({
  studentName,
  initialTopic,
  starterTopics,
  activeSession,
  recentSessions,
  onStartTopic,
  onResumeSaved,
}: WhiteboardLaunchCardProps) {
  const [topicInput, setTopicInput] = useState(initialTopic);
  const [validationError, setValidationError] = useState<string | null>(null);

  const firstName = studentName.trim().split(/\s+/)[0] || "Learner";

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = topicInput.trim();
    if (!cleaned) {
      setValidationError("Type a topic or choose one of the suggestions below.");
      return;
    }
    setValidationError(null);
    onStartTopic(cleaned, "guided_ai");
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#FDFBF7] px-4 py-20 [background-image:radial-gradient(#D6D3CD_1.35px,transparent_1.35px)] [background-size:24px_24px]">
      {/* Top-left floating classroom header pill */}
      <div className="fixed left-4 top-4 z-20 sm:left-6 sm:top-5">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2.5 rounded-full border border-slate-200/90 bg-white/95 px-4 py-2 text-sm font-semibold text-[#0B104A] shadow-[0_8px_24px_-10px_rgba(11,16,74,0.18)] backdrop-blur transition hover:border-[#1D4ED8]/40 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
        >
          <svg
            className="h-4 w-4 text-slate-500"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M12.5 5L7.5 10L12.5 15"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <Go4GuruMark className="h-6 w-6" />
          <span>Your classroom with Go4Guru</span>
        </Link>
      </div>

      {/* Main centered topic launch card */}
      <main className="w-full max-w-[540px]">
        <section
          aria-labelledby="wb-launch-heading"
          className="rounded-3xl border border-slate-200/90 bg-white/95 p-7 shadow-[0_20px_50px_-18px_rgba(11,16,74,0.16)] backdrop-blur sm:p-9"
        >
          <div className="mb-4 flex items-center justify-between">
            <Go4GuruMark className="h-10 w-10" />
            <span className="rounded-full bg-[#EEF2FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
              Interactive Board Studio
            </span>
          </div>

          <h1
            id="wb-launch-heading"
            className="font-display text-2xl font-bold tracking-tight text-[#0B104A] sm:text-[28px]"
          >
            Hi {firstName}, what shall we explore?
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-slate-600">
            Pick a topic. Go4Guru will explain it, draw diagrams and formulas on
            the board, and check in with you along the way.
          </p>

          <form onSubmit={handleSubmit} className="mt-6">
            <label htmlFor="whiteboard-topic-input" className="sr-only">
              Topic to explore on the whiteboard
            </label>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                id="whiteboard-topic-input"
                type="text"
                value={topicInput}
                onChange={(e) => {
                  setTopicInput(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="e.g. how photosynthesis works"
                className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
              <button
                type="submit"
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] ${
                  topicInput.trim().length > 0
                    ? "bg-[#0B104A] hover:bg-[#17217A]"
                    : "bg-[#C2410C]/75 hover:bg-[#C2410C]"
                }`}
              >
                <svg
                  className="h-3.5 w-3.5"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M4 2.75L13.25 8L4 13.25V2.75Z" />
                </svg>
                <span>Start</span>
              </button>
            </div>
            {validationError ? (
              <p
                role="alert"
                className="mt-2 text-xs font-medium text-[#C2410C]"
              >
                {validationError}
              </p>
            ) : null}
          </form>

          {/* Starter topic chips */}
          <div className="mt-4 flex flex-wrap gap-2" aria-label="Suggested topics">
            {starterTopics.map((item) => (
              <button
                key={item.topic}
                type="button"
                onClick={() => {
                  setTopicInput(item.topic);
                  setValidationError(null);
                  onStartTopic(item.topic, "guided_ai");
                }}
                className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-[#1D4ED8]/50 hover:bg-[#EEF2FF]/60 hover:text-[#0B104A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                {item.topic}
              </button>
            ))}
          </div>

          <hr className="my-6 border-slate-200/80" />

          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-slate-500">
              A 30-minute interactive class with visual diagrams, step-by-step
              KaTeX derivations, live drawing tools, and a practice check at the
              end.
            </p>
            <button
              type="button"
              onClick={() =>
                onStartTopic(
                  topicInput.trim() || "Real Numbers",
                  "demo_offline"
                )
              }
              className="text-sm font-semibold text-[#0B104A] underline-offset-4 transition hover:text-[#1D4ED8] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              Or try a guided demo lesson without AI
            </button>
          </div>
        </section>

        {/* Resume active or recent saved session strip */}
        {activeSession ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1D4ED8]/25 bg-white/95 px-5 py-3.5 shadow-sm">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
                Saved Board Session
              </p>
              <p className="text-sm font-semibold text-[#0B104A]">
                {activeSession.displayTitle}
              </p>
              <p className="text-xs text-slate-500">
                {activeSession.notes.length} notes saved · Step{" "}
                {activeSession.currentSegmentIndex + 1}
              </p>
            </div>
            <button
              type="button"
              onClick={onResumeSaved}
              className="rounded-xl bg-[#EEF2FF] px-4 py-2 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
            >
              Resume session →
            </button>
          </div>
        ) : recentSessions.length > 0 ? (
          <div className="mt-4 rounded-2xl border border-slate-200/80 bg-white/90 px-5 py-3.5 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Recent Whiteboard Classes
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {recentSessions.slice(0, 3).map((sess) => (
                <button
                  key={sess.id}
                  type="button"
                  onClick={() => onStartTopic(sess.topic, "guided_ai")}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-[#1D4ED8]/40 hover:bg-[#EEF2FF]/60 hover:text-[#0B104A]"
                >
                  {sess.topic}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}
