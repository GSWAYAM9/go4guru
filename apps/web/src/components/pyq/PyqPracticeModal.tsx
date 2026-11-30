"use client";

import { useEffect, useState } from "react";
import { MathText } from "@/components/math-text";
import type { PyqQuestion } from "@/lib/pyq-db";

interface PyqPracticeModalProps {
  questions: PyqQuestion[];
  onClose: () => void;
}

export function PyqPracticeModal({ questions, onClose }: PyqPracticeModalProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState(questions.length * 90); // 1.5 min per question

  const currentQ = questions[currentIndex];

  useEffect(() => {
    if (submitted) return;
    const timer = setInterval(() => {
      setTimeLeftSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [submitted]);

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `${mins.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const selectOption = (optLetter: string) => {
    if (submitted) return;
    setAnswers((prev) => ({
      ...prev,
      [currentIndex]: optLetter,
    }));
  };

  // Calculate score on submit
  let score = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;

  if (submitted) {
    questions.forEach((q, idx) => {
      const studentAns = (answers[idx] || "").trim().toUpperCase();
      const trueAns = (q.correct_answer || "").trim().toUpperCase();
      if (!studentAns) {
        unattemptedCount++;
      } else if (trueAns.includes(studentAns) || (trueAns.startsWith(studentAns) && trueAns.length <= 3)) {
        correctCount++;
        score += q.marks || 1;
      } else {
        incorrectCount++;
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Top Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0B104A] text-white font-bold text-sm">
              ⏱️
            </span>
            <div>
              <h2 className="text-base font-bold text-[#0B104A] font-display">
                Timed Practice Session
              </h2>
              <p className="text-xs text-slate-500">
                {questions.length} Questions · Real PYQ Examination Conditions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {!submitted && (
              <span className={`text-sm font-mono font-bold px-3 py-1 rounded-lg border ${
                timeLeftSeconds < 180
                  ? "bg-rose-50 text-rose-700 border-rose-300 animate-pulse"
                  : "bg-slate-100 text-slate-800 border-slate-200"
              }`}>
                Time: {formatTimer(timeLeftSeconds)}
              </span>
            )}
            <button
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Question Palette Navigation Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto bg-slate-100/70 px-6 py-2.5 border-b border-slate-200 scrollbar-none">
          {questions.map((q, idx) => {
            const isAnswered = Boolean(answers[idx]);
            const isCurrent = idx === currentIndex;
            let badgeBg = "bg-white text-slate-700 border-slate-300";

            if (submitted) {
              const studentAns = (answers[idx] || "").trim().toUpperCase();
              const trueAns = (q.correct_answer || "").trim().toUpperCase();
              if (studentAns && (trueAns.includes(studentAns) || trueAns.startsWith(studentAns))) {
                badgeBg = "bg-emerald-500 text-white border-emerald-600";
              } else if (studentAns) {
                badgeBg = "bg-rose-500 text-white border-rose-600";
              } else {
                badgeBg = "bg-slate-300 text-slate-600 border-slate-400";
              }
            } else if (isAnswered) {
              badgeBg = "bg-[#1D4ED8] text-white border-[#1D4ED8]";
            }

            return (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentIndex(idx)}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold border transition ${badgeBg} ${
                  isCurrent ? "ring-2 ring-[#0B104A] ring-offset-1 scale-105" : ""
                }`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {submitted ? (
            /* Score Summary Screen */
            <div className="space-y-6">
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-6 text-center space-y-3">
                <h3 className="text-xl font-bold text-[#0B104A]">Practice Test Results</h3>
                <div className="flex flex-wrap items-center justify-center gap-6 pt-2">
                  <div className="bg-white rounded-xl p-3 border border-indigo-100 min-w-28 shadow-xs">
                    <p className="text-2xl font-bold text-indigo-700">{score}</p>
                    <p className="text-xs text-slate-500 font-medium">Score Obtained</p>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-emerald-100 min-w-28 shadow-xs">
                    <p className="text-2xl font-bold text-emerald-600">{correctCount}</p>
                    <p className="text-xs text-slate-500 font-medium">Correct</p>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-rose-100 min-w-28 shadow-xs">
                    <p className="text-2xl font-bold text-rose-600">{incorrectCount}</p>
                    <p className="text-xs text-slate-500 font-medium">Incorrect</p>
                  </div>
                  <div className="bg-white rounded-xl p-3 border border-slate-200 min-w-28 shadow-xs">
                    <p className="text-2xl font-bold text-slate-600">{unattemptedCount}</p>
                    <p className="text-xs text-slate-500 font-medium">Unattempted</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-bold text-slate-800">
                  Detailed Solution for Question #{currentIndex + 1}
                </h4>
                {/* Active Question Review */}
                <div className="rounded-xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{currentQ.subject} · {currentQ.chapter}</span>
                    <span className="font-bold text-slate-700">{currentQ.marks} Marks</span>
                  </div>
                  <div className="text-sm text-slate-900 leading-relaxed font-sans">
                    <MathText text={currentQ.question_text} />
                  </div>
                  <div className="mt-3 rounded-lg bg-emerald-50 p-3 text-xs text-emerald-950 border border-emerald-200 space-y-1">
                    <p className="font-bold">Official Correct Answer: {currentQ.correct_answer}</p>
                    {currentQ.detailed_solution && (
                      <p className="whitespace-pre-line leading-relaxed"><MathText text={currentQ.detailed_solution} /></p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* Active Question Test Mode */
            currentQ && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500 border-b pb-2">
                  <span className="font-semibold text-indigo-900">
                    Question {currentIndex + 1} of {questions.length}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700 font-bold">
                    {currentQ.marks} Marks · {currentQ.difficulty}
                  </span>
                </div>

                <div className="text-sm font-medium text-slate-900 leading-relaxed font-sans">
                  <MathText text={currentQ.question_text} />
                </div>

                {/* Options */}
                {currentQ.options && currentQ.options.length > 0 && (
                  <div className="mt-4 space-y-2.5">
                    {currentQ.options.map((opt, oIdx) => {
                      const letter = String.fromCharCode(65 + oIdx);
                      const isSelected = answers[currentIndex] === letter;

                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => selectOption(letter)}
                          className={`w-full text-left rounded-xl border p-3.5 text-xs transition flex items-start gap-3 ${
                            isSelected
                              ? "border-[#1D4ED8] bg-blue-50 text-[#0B104A] font-semibold ring-1 ring-[#1D4ED8]"
                              : "border-slate-200 bg-white hover:bg-slate-50 text-slate-800"
                          }`}
                        >
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                              isSelected
                                ? "bg-[#1D4ED8] text-white"
                                : "bg-slate-100 text-slate-600 border border-slate-300"
                            }`}
                          >
                            {letter}
                          </span>
                          <span className="flex-1 pt-0.5 leading-relaxed">
                            <MathText text={opt} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )
          )}
        </div>

        {/* Footer Actions */}
        <div className="border-t border-slate-200 bg-slate-50 px-6 py-3.5 flex items-center justify-between">
          <button
            type="button"
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            disabled={currentIndex === 0}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition"
          >
            ← Previous
          </button>

          <div className="flex items-center gap-2">
            {!submitted ? (
              <button
                type="button"
                onClick={() => setSubmitted(true)}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-semibold text-white transition shadow-xs"
              >
                Submit Practice Test
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-slate-800 hover:bg-slate-900 px-5 py-2 text-xs font-semibold text-white transition"
              >
                Close & Return
              </button>
            )}

            {!submitted && currentIndex < questions.length - 1 && (
              <button
                type="button"
                onClick={() => setCurrentIndex((prev) => Math.min(questions.length - 1, prev + 1))}
                className="rounded-xl bg-[#0B104A] hover:bg-[#1D4ED8] px-5 py-2 text-xs font-semibold text-white transition shadow-xs"
              >
                Next →
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
