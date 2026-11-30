"use client";

import { useState } from "react";
import { MathText } from "@/components/math-text";
import type { PyqQuestion } from "@/lib/pyq-db";

interface PyqSimilarVariantsModalProps {
  question: PyqQuestion;
  onClose: () => void;
  onSelectVariantForWhiteboard?: (variantText: string, topic: string) => void;
}

export function PyqSimilarVariantsModal({
  question,
  onClose,
  onSelectVariantForWhiteboard,
}: PyqSimilarVariantsModalProps) {
  const [revealedVariantIds, setRevealedVariantIds] = useState<Record<string, boolean>>({});

  const toggleReveal = (varId: string) => {
    setRevealedVariantIds((prev) => ({
      ...prev,
      [varId]: !prev[varId],
    }));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-md bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                20 Similar Exam Variants
              </span>
              <span className="text-xs text-slate-500 font-mono">Parent ID: {question.id}</span>
            </div>
            <h2 className="text-lg font-bold text-[#0B104A] font-display">
              {question.subject} · {question.chapter} ({question.grade})
            </h2>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Parent Original Board Question Banner */}
          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-indigo-900">
              <span>🏛️ Original Official Board Archetype</span>
              <span className="rounded bg-indigo-200/70 px-2 py-0.5">{question.marks} Marks</span>
            </div>
            <div className="text-sm font-medium text-slate-900 leading-relaxed">
              <MathText text={question.question_text} />
            </div>
            {question.correct_answer && (
              <div className="text-xs text-indigo-950 font-mono bg-white/80 p-2.5 rounded-lg border border-indigo-100 mt-2">
                <strong>Official Answer:</strong> <MathText text={question.correct_answer} />
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-2">
            <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-2">
              <span>🎯 Parallel Parametric Practice Variants ({question.variants.length} Loaded)</span>
              <span className="text-xs font-normal text-slate-500">
                Same core syllabus concept with randomized numbers, inverted scenarios, and variable shifts
              </span>
            </h3>

            {question.variants.length === 0 ? (
              <p className="text-sm text-slate-500 py-4 text-center">No variants loaded for this question.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {question.variants.map((v, idx) => {
                  const isRevealed = Boolean(revealedVariantIds[v.variant_id]);
                  return (
                    <div
                      key={v.variant_id}
                      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-indigo-300 hover:shadow-md transition flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
                            Variant #{v.variant_number || idx + 1}
                          </span>
                          {v.variation_key && (
                            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/50">
                              {v.variation_key}
                            </span>
                          )}
                        </div>

                        <div className="text-sm text-slate-800 leading-relaxed font-sans">
                          <MathText text={v.variant_question} />
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleReveal(v.variant_id)}
                          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 transition"
                        >
                          {isRevealed ? "Hide Answer" : "Reveal Answer"}
                        </button>

                        {onSelectVariantForWhiteboard && (
                          <button
                            type="button"
                            onClick={() => onSelectVariantForWhiteboard(v.variant_question, question.chapter)}
                            className="text-xs font-medium text-slate-600 hover:text-[#0B104A] transition flex items-center gap-1"
                          >
                            <span>Whiteboard</span> →
                          </button>
                        )}
                      </div>

                      {isRevealed && (
                        <div className="mt-2.5 rounded-lg bg-emerald-50/80 p-2.5 text-xs text-emerald-950 border border-emerald-200">
                          <strong>Answer:</strong> <MathText text={v.variant_answer} />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-slate-200 bg-slate-50 px-6 py-3 flex justify-end">
          <button
            onClick={onClose}
            className="rounded-xl bg-slate-800 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-900 transition"
          >
            Done Practicing
          </button>
        </div>
      </div>
    </div>
  );
}
