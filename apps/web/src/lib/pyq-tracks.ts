/** How the PYQ bank's sections are grouped and named on the page (keys match exam_track). */
export interface PyqTrackGroup {
  title: string;
  tracks: Array<{ key: string; label: string; icon: string }>;
}

export const PYQ_TRACK_GROUPS: PyqTrackGroup[] = [
  {
    title: "Competitive exams",
    tracks: [
      { key: "jee_main", label: "JEE Main", icon: "🎯" },
      { key: "jee_advanced", label: "JEE Advanced", icon: "🏔️" },
      { key: "neet_ug", label: "NEET UG", icon: "🩺" },
    ],
  },
  {
    title: "CBSE Board PYQ",
    tracks: [
      { key: "cbse_12", label: "Class 12", icon: "🎓" },
      { key: "cbse_10", label: "Class 10", icon: "📝" },
    ],
  },
  {
    title: "NCERT Solutions",
    tracks: [12, 11, 10, 9, 8, 7, 6].map((n) => ({
      key: `class_${n}`,
      label: `Class ${n}`,
      icon: ["📓", "📒", "📕", "📙", "📘", "📗", "🎓"][n - 6],
    })),
  },
];

/** Order used when chapters from several sections are listed together. */
export const PYQ_TRACK_ORDER: string[] = PYQ_TRACK_GROUPS.flatMap((g) => g.tracks.map((t) => t.key));
