"use client";

import type { PyqTrackOverview } from "@/lib/pyq-db";

interface PyqTrackSelectorProps {
  selectedTrack: string;
  tracks: PyqTrackOverview[];
  totalAllQuestions: number;
  onSelectTrack: (trackKey: string) => void;
}

export function PyqTrackSelector({
  selectedTrack,
  tracks,
  totalAllQuestions,
  onSelectTrack,
}: PyqTrackSelectorProps) {
  const trackIcons: Record<string, string> = {
    all: "📚",
    jee_main: "🎯",
    neet_ug: "🩺",
    class_10: "📘",
    class_12: "🎓",
    class_11: "📗",
    class_9: "📙",
    class_8: "📕",
    class_7: "📒",
    class_6: "📓",
  };

  const trackOrder = [
    "all",
    "jee_main",
    "neet_ug",
    "class_10",
    "class_12",
    "class_11",
    "class_9",
    "class_8",
    "class_7",
    "class_6",
  ];

  // Helper map from key to track overview
  const trackMap = new Map(tracks.map((t) => [t.trackKey, t]));

  return (
    <div className="w-full overflow-x-auto pb-1 scrollbar-thin">
      <div className="flex items-center gap-2 min-w-max">
        {/* All Tracks Pill */}
        <button
          type="button"
          onClick={() => onSelectTrack("all")}
          className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition shadow-xs ${
            selectedTrack === "all"
              ? "bg-[#0B104A] text-white ring-2 ring-[#0B104A] ring-offset-1"
              : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
          }`}
        >
          <span>{trackIcons.all}</span>
          <span>All Tracks</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-mono ${
              selectedTrack === "all" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
            }`}
          >
            {totalAllQuestions.toLocaleString()}
          </span>
        </button>

        {trackOrder
          .filter((k) => k !== "all")
          .map((k) => {
            const track = trackMap.get(k);
            if (!track) return null;
            const isSelected = selectedTrack === k;

            return (
              <button
                key={k}
                type="button"
                onClick={() => onSelectTrack(k)}
                className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition shadow-xs ${
                  isSelected
                    ? "bg-[#0B104A] text-white ring-2 ring-[#0B104A] ring-offset-1"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                }`}
              >
                <span>{trackIcons[k] || "📖"}</span>
                <span>{track.trackLabel.split(" ")[0]} {track.trackLabel.split(" ")[1] || ""}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono ${
                    isSelected ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {track.totalQuestions.toLocaleString()}
                </span>
              </button>
            );
          })}
      </div>
    </div>
  );
}
