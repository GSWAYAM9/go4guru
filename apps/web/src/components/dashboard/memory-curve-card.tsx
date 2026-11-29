"use client";

import Link from "next/link";
import { useState } from "react";

interface MemoryCurveCardProps {
  dueCardsCount: number;
  reviewCardsDoneToday: number;
  nextTopicTitle?: string;
}

const REVIEW_NODES = [
  {
    day: "Day 1",
    x: 68,
    y: 26,
    beforePct: 68,
    afterPct: 96,
    note: "First recall check locks core definitions before the steepest drop.",
  },
  {
    day: "Day 3",
    x: 132,
    y: 24,
    beforePct: 61,
    afterPct: 94,
    note: "Second spaced review slows forgetting by 3× for formulas and steps.",
  },
  {
    day: "Day 7",
    x: 204,
    y: 22,
    beforePct: 72,
    afterPct: 95,
    note: "Weekly retrieval shifts chapter concepts into long-term exam memory.",
  },
  {
    day: "Day 14",
    x: 274,
    y: 20,
    beforePct: 82,
    afterPct: 97,
    note: "Two-week check keeps high-yield ideas ready for boards & mocks.",
  },
] as const;

export function MemoryCurveCard({
  dueCardsCount,
  reviewCardsDoneToday,
  nextTopicTitle,
}: MemoryCurveCardProps) {
  const [selectedIdx, setSelectedIdx] = useState(1);
  const active = REVIEW_NODES[selectedIdx] ?? REVIEW_NODES[0];
  const gainPct = active.afterPct - active.beforePct;

  return (
    <section
      aria-label="Spaced Repetition Memory Curve"
      className="flex h-full flex-col justify-between rounded-2xl border border-emerald-200/80 bg-[#F2FBF6] p-6"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-[#0B104A]">
              Keep it in memory
            </h2>
            <p className="mt-1 text-sm text-emerald-900/80 tabular-nums">
              {dueCardsCount} review cards ready now
              {reviewCardsDoneToday > 0
                ? ` · ${reviewCardsDoneToday} reviewed today`
                : ""}
            </p>
          </div>
        </div>

        {/* Interactive Ebbinghaus Forgetting / Review Curve */}
        <div className="mt-4 rounded-xl border border-emerald-200/70 bg-white p-4">
          <svg
            viewBox="0 0 300 105"
            className="h-24 w-full"
            role="img"
            aria-label="Interactive spaced repetition retention curve"
          >
            {/* Subtle horizontal guide lines */}
            <line x1="16" y1="22" x2="290" y2="22" stroke="#E2E8F0" strokeDasharray="3 3" strokeWidth="1" />
            <line x1="16" y1="54" x2="290" y2="54" stroke="#E2E8F0" strokeDasharray="3 3" strokeWidth="1" />
            <line x1="16" y1="84" x2="290" y2="84" stroke="#CBD5E1" strokeWidth="1" />

            {/* Unreviewed forgetting baseline (muted dashed) */}
            <path
              d="M 20 22 Q 60 72 288 80"
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="1.4"
              strokeDasharray="4 4"
            />

            {/* Spaced review retention curve */}
            <path
              d="M 20 22 Q 42 58 68 58 L 68 26 Q 96 50 132 52 L 132 24 Q 168 42 204 44 L 204 22 Q 238 34 274 36 L 274 20 L 290 24"
              fill="none"
              stroke="#059669"
              strokeWidth="2.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Clickable interactive review nodes */}
            {REVIEW_NODES.map((node, idx) => {
              const isSelected = idx === selectedIdx;
              return (
                <g key={node.day}>
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r={isSelected ? 6 : 4}
                    fill={isSelected ? "#0B104A" : "#059669"}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <text
                    x={node.x}
                    y="98"
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight={isSelected ? "700" : "500"}
                    fill={isSelected ? "#0B104A" : "#64748B"}
                  >
                    {node.day}
                  </text>
                </g>
              );
            })}
            <text x="20" y="98" textAnchor="middle" fontSize="9.5" fill="#64748B">
              Learn
            </text>
          </svg>

          {/* Interactive Day Selector */}
          <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="Review checkpoint days">
            {REVIEW_NODES.map((node, idx) => {
              const isSelected = idx === selectedIdx;
              return (
                <button
                  key={node.day}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedIdx(idx)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition whitespace-nowrap ${
                    isSelected
                      ? "bg-[#0B104A] text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {node.day}
                </button>
              );
            })}
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
            <span className="font-mono font-semibold text-emerald-800 tabular-nums">
              {active.beforePct}% → {active.afterPct}% recall (+{gainPct}%):
            </span>{" "}
            {active.note}
          </p>
        </div>

        {/* Next Scheduled Recall Topic Preview */}
        {nextTopicTitle ? (
          <div className="mt-3.5 rounded-xl border border-emerald-200/70 bg-white/80 px-3.5 py-2.5">
            <p className="text-[11px] font-semibold text-emerald-800">
              Next card in queue · {active.day} checkpoint
            </p>
            <p className="mt-0.5 truncate text-xs font-medium text-[#0B104A]">
              {nextTopicTitle}
            </p>
          </div>
        ) : null}
      </div>

      <div className="mt-4">
        <Link
          href="/revision"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 whitespace-nowrap"
        >
          <span>Start revision</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </section>
  );
}
