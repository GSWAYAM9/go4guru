"use client";

import { useState } from "react";
import Link from "next/link";
import { MathText } from "@/components/math-text";
import { PyqRichText } from "@/components/pyq/PyqRichText";
import type { PyqQuestion } from "@/lib/pyq-db";

interface PyqQuestionCardProps {
  question: PyqQuestion;
  index: number;
  isBookmarked: boolean;
  onToggleBookmark: (id: string) => void;
  onOpenVariantsModal: (q: PyqQuestion) => void;
}

export function PyqQuestionCard({
  question,
  index,
  isBookmarked,
  onToggleBookmark,
  onOpenVariantsModal,
}: PyqQuestionCardProps) {
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showSolution, setShowSolution] = useState(false);
  const [copied, setCopied] = useState(false);

  const difficultyColors = {
    EASY: "bg-emerald-50 text-emerald-700 border-emerald-200",
    MEDIUM: "bg-amber-50 text-amber-700 border-amber-200",
    HARD: "bg-rose-50 text-rose-700 border-rose-200",
  };

  const cleanAns = (question.correct_answer || "").trim().toUpperCase();

  const handleCopy = () => {
    const textToCopy = `Question:\n${question.question_text}\n\nAnswer: ${question.correct_answer || ""}\n\nSolution:\n${question.detailed_solution || ""}`;
    navigator.clipboard.writeText(textToCopy).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-md">
      {/* Top Metadata Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700 font-mono">
            #{index}
          </span>
          <span className="rounded-md bg-blue-50 px-2 py-0.5 text-xs font-semibold text-blue-800 border border-blue-200/60">
            {question.grade}
          </span>
          <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-[#0A48CD] border border-indigo-200/60">
            {question.subject}
          </span>
          <span className="text-xs text-slate-600 font-medium">
            {question.chapter} {question.topic ? `· ${question.topic}` : ""}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            className={`rounded-md px-2 py-0.5 text-[11px] font-bold border ${
              difficultyColors[question.difficulty] || difficultyColors.MEDIUM
            }`}
          >
            {question.difficulty}
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
            {question.question_type} · {question.marks}M
          </span>
          {question.skill && (
            <span className="hidden sm:inline-block rounded-md bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-700 border border-purple-200/50">
              {question.skill}
            </span>
          )}
        </div>
      </div>

      {/* Provenance Badge */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-2">
        <span className="flex items-center gap-1 text-slate-600 font-medium">
          🏛️ {question.source_paper || `${question.category} (${question.exam_year || "Official"})`}
        </span>
        {question.has_variants && (
          <button
            type="button"
            onClick={() => onOpenVariantsModal(question)}
            className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900 border border-amber-300 hover:bg-amber-200 transition"
          >
            <span>✨ 20 Similar Variations Available</span>
            <span className="text-[10px]">({question.variant_count})</span>
          </button>
        )}
      </div>

      {/* Question Text */}
      <div className="mt-3 text-sm text-slate-900 leading-relaxed font-sans">
        <PyqRichText text={question.question_text} />
      </div>

      {/* Options for MCQ */}
      {question.options && question.options.length > 0 && (
        <div className="mt-4 space-y-2">
          {question.options.map((opt, oIdx) => {
            const letter = String.fromCharCode(65 + oIdx); // A, B, C, D
            const isSelected = selectedOption === letter;
            const isCorrect = cleanAns.includes(letter) || (cleanAns.startsWith(letter) && cleanAns.length <= 3);

            let btnStyle = "border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800";
            if (showSolution) {
              if (isCorrect) {
                btnStyle = "border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold";
              } else if (isSelected) {
                btnStyle = "border-rose-400 bg-rose-50 text-rose-900 line-through";
              }
            } else if (isSelected) {
              btnStyle = "border-[#1D4ED8] bg-blue-50 text-[#0A48CD] font-medium";
            }

            return (
              <button
                key={oIdx}
                type="button"
                onClick={() => setSelectedOption(letter)}
                className={`w-full text-left rounded-xl border px-3.5 py-2.5 text-xs transition flex items-start gap-3 ${btnStyle}`}
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white border border-slate-300 text-[11px] font-bold text-slate-700">
                  {letter}
                </span>
                <span className="flex-1 pt-0.5">
                  <PyqRichText text={opt} />
                </span>
                {showSolution && isCorrect && <span className="text-emerald-600 font-bold">✓</span>}
              </button>
            );
          })}
        </div>
      )}

      {/* Answer & Detailed Solution Drawer */}
      {showSolution && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2 animate-fadeIn">
          <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
            <span>Answer & Explanation</span>
            {question.correct_answer && (
              <span className="rounded bg-white px-2 py-0.5 border border-emerald-300">
                Answer: <MathText text={question.correct_answer} />
              </span>
            )}
          </div>
          {question.detailed_solution ? (
            <div className="text-xs text-slate-800 leading-relaxed font-sans mt-2 whitespace-pre-line">
              <PyqRichText text={question.detailed_solution} />
            </div>
          ) : (
            <p className="text-xs text-slate-600">Correct answer indicated above.</p>
          )}
        </div>
      )}

      {/* Card Action Bar */}
      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSolution((prev) => !prev)}
            className="rounded-lg bg-slate-100 hover:bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 transition"
          >
            {showSolution ? "Hide Solution" : "👁️ Reveal Solution"}
          </button>

          {question.has_variants && (
            <button
              type="button"
              onClick={() => onOpenVariantsModal(question)}
              className="rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 px-3 py-1.5 text-xs font-semibold transition"
            >
              20 Variants
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Explain on Whiteboard */}
          <Link
            href={`/whiteboard?topic=${encodeURIComponent(`${question.subject}: ${question.chapter} - ${question.question_text.slice(0, 100)}`)}`}
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-[#0A48CD] border border-indigo-200 px-3 py-1.5 text-xs font-semibold transition"
            title="Open in Whiteboard Studio to let Nilaa AI teach and draw this question"
          >
            <span>🧠 Ask Nilaa AI</span>
          </Link>

          {/* Bookmark */}
          <button
            type="button"
            onClick={() => onToggleBookmark(question.id)}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium border transition ${
              isBookmarked
                ? "bg-amber-500 text-white border-amber-600 shadow-xs"
                : "bg-white text-slate-600 hover:bg-slate-50 border-slate-200"
            }`}
            title={isBookmarked ? "Remove Bookmark" : "Bookmark for revision"}
          >
            {isBookmarked ? "★ Saved" : "☆ Save"}
          </button>

          {/* Copy */}
          <button
            type="button"
            onClick={handleCopy}
            className="rounded-lg bg-white hover:bg-slate-50 border border-slate-200 px-2.5 py-1.5 text-xs text-slate-600 transition"
            title="Copy question text and solution"
          >
            {copied ? "✓ Copied" : "📋 Copy"}
          </button>
        </div>
      </div>
    </div>
  );
}
