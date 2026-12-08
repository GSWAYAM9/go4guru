"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * Fades and lifts its content into view the first time it scrolls onto the screen.
 *
 * Safe by default: the server renders the content fully visible. Only after the page has
 * loaded, and only for content that is still below the screen, is it hidden and then
 * revealed, so nothing stays hidden if JavaScript is slow or off. "Reduce motion" turns the
 * effect off.
 */
export function Reveal({
  children,
  className = "",
  delayMs = 0,
}: {
  children: ReactNode;
  className?: string;
  delayMs?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    el.style.transitionDelay = `${delayMs}ms`;
    el.classList.add("g4g-reveal");
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            el.classList.add("is-visible");
            observer.disconnect();
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [delayMs]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
