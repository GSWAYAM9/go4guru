"use client";

import { useEffect, useState } from "react";

const SUBJECTS = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Science",
  "Social Science",
] as const;

const INTERVAL_MS = 2200;

/**
 * Cycles through the subjects Nilaa AI covers. Decorative only: the hero heading carries a
 * static screen-reader label, and the word stays still when the visitor prefers reduced motion.
 */
export function RotatingSubject() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(
      () => setIndex((i) => (i + 1) % SUBJECTS.length),
      INTERVAL_MS
    );
    return () => window.clearInterval(id);
  }, []);

  return (
    <span aria-hidden="true" className="block min-h-[1.06em]">
      <span key={SUBJECTS[index]} className="g4g-subject-swap g4g-gradient-text whitespace-nowrap">
        {SUBJECTS[index]}
      </span>
    </span>
  );
}
