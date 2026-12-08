"use client";

import { useState, type FormEvent } from "react";
import type { DoubtResponseMode } from "@/lib/whiteboard-engine";

interface HandUpPanelProps {
  isListening: boolean;
  speechSupported: boolean;
  onToggleSpeechInput: () => void;
  onSubmitDoubt: (mode: DoubtResponseMode, prompt: string) => void;
  onDismiss: () => void;
  transcriptDraft?: string;
}

export function HandUpPanel({
  isListening,
  speechSupported,
  onToggleSpeechInput,
  onSubmitDoubt,
  onDismiss,
  transcriptDraft = "",
}: HandUpPanelProps) {
  const [question, setQuestion] = useState(transcriptDraft);
  const [error, setError] = useState<string | null>(null);

  const activeValue = isListening && transcriptDraft ? transcriptDraft : question;

  function handleAsk(e: FormEvent) {
    e.preventDefault();
    const cleaned = activeValue.trim();
    if (!cleaned) {
      setError("Type a question or pick one of the quick options above.");
      return;
    }
    setError(null);
    onSubmitDoubt("custom", cleaned);
    setQuestion("");
  }

  return (
    <section
      role="dialog"
      aria-label="Hand up — pause and ask Nilaa AI"
      className="mx-auto w-full max-w-[540px] rounded-2xl border-2 border-[#C2410C]/45 bg-white p-5 shadow-[0_18px_42px_-14px_rgba(194,65,12,0.22)]"
    >
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFF7ED] text-base text-[#C2410C]"
        >
          ✋
        </span>
        <div>
          <h2 className="text-[15px] font-bold text-[#0B104A]">
            Nilaa AI has paused. What would you like to go over?
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Take your time — type it, say it, or choose a quick recap below.
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onSubmitDoubt("explain_last_step", "")}
          className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-[#1D4ED8]/40 hover:bg-[#EEF2FF] hover:text-[#0B104A]"
        >
          Explain the last step
        </button>
        <button
          type="button"
          onClick={() => onSubmitDoubt("show_example", "")}
          className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-[#1D4ED8]/40 hover:bg-[#EEF2FF] hover:text-[#0B104A]"
        >
          Show me an example
        </button>
        <button
          type="button"
          onClick={() => onSubmitDoubt("quick_check", "")}
          className="rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:border-[#059669]/40 hover:bg-[#ECFDF5] hover:text-[#065F46]"
        >
          Try a quick check
        </button>
      </div>

      <form onSubmit={handleAsk} className="mt-3.5 flex flex-wrap items-center gap-2">
        <label htmlFor="hand-up-question-input" className="sr-only">
          Ask in your own words
        </label>
        <input
          id="hand-up-question-input"
          type="text"
          value={activeValue}
          onChange={(e) => {
            setQuestion(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Or ask in your own words..."
          className="min-w-[190px] flex-1 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#C2410C] focus:outline-none focus:ring-2 focus:ring-[#C2410C]/15"
        />
        <button
          type="button"
          onClick={onToggleSpeechInput}
          title={
            speechSupported
              ? "Dictate your question with your microphone"
              : "Browser microphone dictation unavailable — type your question instead"
          }
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
            isListening
              ? "border-[#C2410C] bg-[#FFF7ED] text-[#C2410C]"
              : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
          }`}
        >
          <span aria-hidden="true">🎤</span>
          <span>{isListening ? "Listening..." : "Say it"}</span>
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B104A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#17217A]"
        >
          <span>Ask</span>
        </button>
      </form>

      {error ? (
        <p role="alert" className="mt-2 text-xs font-medium text-[#C2410C]">
          {error}
        </p>
      ) : null}

      <div className="mt-3 flex items-center justify-between">
        <button
          type="button"
          onClick={onDismiss}
          className="text-xs font-medium text-slate-500 underline-offset-4 hover:text-slate-800 hover:underline"
        >
          Never mind, carry on
        </button>
        <span className="text-[11px] text-slate-400">
          Timer paused while hand is up
        </span>
      </div>
    </section>
  );
}
