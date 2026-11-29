"use client";

import { useEffect, useState } from "react";

interface FocusTimerModalProps {
  open: boolean;
  onClose: () => void;
}

const PHASES = [
  { label: "Inhale slowly", seconds: 4, scale: 1.12 },
  { label: "Hold gently", seconds: 4, scale: 1.12 },
  { label: "Exhale steadily", seconds: 4, scale: 0.9 },
  { label: "Rest & reset", seconds: 4, scale: 0.9 },
] as const;

export function FocusTimerModal({ open, onClose }: FocusTimerModalProps) {
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(60);

  useEffect(() => {
    if (!open) {
      setRunning(false);
      return;
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !running) return;
    if (remaining <= 0) {
      setRunning(false);
      return;
    }
    const timer = window.setInterval(() => {
      setRemaining((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open, running, remaining]);

  if (!open) return null;

  const elapsed = 60 - remaining;
  const phaseIdx = Math.floor((elapsed % 16) / 4);
  const phase = PHASES[phaseIdx] ?? PHASES[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="60-second Focus Reset"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[1px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#0B104A]">
              Focus Reset
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              One quiet minute of 4-4-4-4 box breathing before your next chapter or mock drill.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Focus Reset"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-[#0B104A]"
          >
            ×
          </button>
        </div>

        <div className="my-7 flex flex-col items-center justify-center">
          <div
            className="flex h-36 w-36 flex-col items-center justify-center rounded-full border-2 border-[#1D4ED8]/30 bg-[#EEF3FF] transition-transform duration-700"
            style={{
              transform: running ? `scale(${phase.scale})` : "scale(1)",
            }}
          >
            <span className="font-mono text-3xl font-bold text-[#0B104A] tabular-nums">
              {remaining}s
            </span>
            <span className="mt-1 text-xs font-semibold text-[#1D4ED8]">
              {remaining === 0
                ? "Ready to learn"
                : running
                  ? phase.label
                  : "Press start"}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (remaining === 0) setRemaining(60);
              setRunning((prev) => !prev);
            }}
            className="rounded-xl bg-[#0B104A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#17217A] whitespace-nowrap"
          >
            {running ? "Pause" : remaining === 0 ? "Restart minute" : "Start 60s reset"}
          </button>
          <button
            type="button"
            onClick={() => {
              setRunning(false);
              setRemaining(60);
            }}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 whitespace-nowrap"
          >
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
