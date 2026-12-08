"use client";

import type { PyqTrackOverview } from "@/lib/pyq-db";
import { PYQ_TRACK_GROUPS } from "@/lib/pyq-tracks";

interface PyqTrackSelectorProps {
  selectedTrack: string;
  tracks: PyqTrackOverview[];
  totalAllQuestions: number;
  onSelectTrack: (trackKey: string) => void;
}

function Pill({
  active,
  icon,
  label,
  count,
  onClick,
}: {
  active: boolean;
  icon: string;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition shadow-xs ${
        active
          ? "bg-[#1565E8] text-white ring-2 ring-[#1565E8] ring-offset-1"
          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      <span aria-hidden="true">{icon}</span>
      <span>{label}</span>
      <span
        className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
          active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
        }`}
      >
        {count.toLocaleString()}
      </span>
    </button>
  );
}

export function PyqTrackSelector({
  selectedTrack,
  tracks,
  totalAllQuestions,
  onSelectTrack,
}: PyqTrackSelectorProps) {
  const trackMap = new Map(tracks.map((t) => [t.trackKey, t]));

  return (
    <div className="space-y-3">
      <Pill
        active={selectedTrack === "all"}
        icon="📚"
        label="All sections"
        count={totalAllQuestions}
        onClick={() => onSelectTrack("all")}
      />
      {PYQ_TRACK_GROUPS.map((group) => {
        const present = group.tracks.filter((t) => trackMap.has(t.key));
        if (present.length === 0) return null;
        return (
          <div key={group.title} className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
            <p className="w-40 shrink-0 text-[11px] font-bold uppercase tracking-wide text-slate-500">
              {group.title}
            </p>
            <div className="flex flex-wrap gap-2">
              {present.map((t) => (
                <Pill
                  key={t.key}
                  active={selectedTrack === t.key}
                  icon={t.icon}
                  label={t.label}
                  count={trackMap.get(t.key)?.totalQuestions ?? 0}
                  onClick={() => onSelectTrack(t.key)}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
