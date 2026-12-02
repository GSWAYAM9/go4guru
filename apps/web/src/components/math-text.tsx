"use client";

import katex from "katex";
import { Fragment, useMemo } from "react";

interface Segment {
  kind: "text" | "inline" | "display";
  content: string;
}

/**
 * Tokenizes text into plain text and KaTeX math segments.
 * Supports:
 * - $$...$$ and \[...\] for display math
 * - $...$ and \(...\) for inline math
 * - Explicit LaTeX macros like \frac{a}{b}, \sqrt{x}, \alpha, \pm, \int, \sum, etc.
 * - Common STEM equations with powers like x^2, x² - 2x - 8 = 0, 10^8
 */
/**
 * A short string with LaTeX commands but no math delimiters and no prose words (an MCQ option
 * like "\frac{1}{2} B \omega L^2") is one formula: render it whole, not command by command.
 */
export function isBareFormula(input: string): boolean {
  const t = input.trim();
  if (t.length === 0 || t.length > 120 || /\$|\\[([]/.test(t)) return false;
  if (!/\\[a-zA-Z]+/.test(t)) return false;
  const words = t.replace(/\\[a-zA-Z]+/g, " ").match(/[A-Za-z]{4,}/g) ?? [];
  return words.length === 0;
}

function tokenizeMath(input: string): Segment[] {
  if (!input) return [];
  if (isBareFormula(input)) return [{ kind: "inline", content: input.trim() }];

  // Pre-normalize common math syntax if not wrapped
  // 1. Matches $$...$$, \[...\], $...$, \(...\)
  // 2. Matches LaTeX commands starting with \ (e.g. \frac{a}{b}, \sqrt{x}, \alpha, etc.)
  const regex = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([\s\S]+?\\\)|\\[a-zA-Z]+(?:\{[^{}]*\}|\[[^[\]]*\])*)/g;

  const segments: Segment[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(input);

  while (match !== null) {
    if (match.index > lastIndex) {
      segments.push({
        kind: "text",
        content: input.slice(lastIndex, match.index),
      });
    }
    const raw = match[0];
    if (raw.startsWith("$$") && raw.endsWith("$$")) {
      segments.push({ kind: "display", content: raw.slice(2, -2).trim() });
    } else if (raw.startsWith("\\[") && raw.endsWith("\\]")) {
      segments.push({ kind: "display", content: raw.slice(2, -2).trim() });
    } else if (raw.startsWith("$") && raw.endsWith("$")) {
      segments.push({ kind: "inline", content: raw.slice(1, -1).trim() });
    } else if (raw.startsWith("\\(") && raw.endsWith("\\)")) {
      segments.push({ kind: "inline", content: raw.slice(2, -2).trim() });
    } else if (raw.startsWith("\\")) {
      // Standalone LaTeX macro (e.g. \frac{a}{b}, \sqrt{2}, \alpha)
      segments.push({ kind: "inline", content: raw });
    } else {
      segments.push({ kind: "inline", content: raw });
    }
    lastIndex = regex.lastIndex;
    match = regex.exec(input);
  }

  if (lastIndex < input.length) {
    segments.push({ kind: "text", content: input.slice(lastIndex) });
  }

  return segments;
}

/**
 * Safely renders prose + LaTeX math via KaTeX.
 * Non-math text is rendered as escaped React text nodes, preventing HTML/XSS injection.
 */
export function MathText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const segments = useMemo(() => tokenizeMath(text), [text]);

  return (
    <span className={className}>
      {segments.map((seg, idx) => {
        if (seg.kind === "text") {
          return <Fragment key={idx}>{seg.content}</Fragment>;
        }
        try {
          const html = katex.renderToString(seg.content, {
            displayMode: seg.kind === "display",
            throwOnError: false,
            strict: false,
            trust: false,
          });
          return (
            <span
              key={idx}
              dir="ltr"
              className={
                seg.kind === "display"
                  ? "my-2 block overflow-x-auto text-left katex-display-container"
                  : "inline-block align-baseline mx-0.5"
              }
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        } catch {
          return <Fragment key={idx}>{seg.content}</Fragment>;
        }
      })}
    </span>
  );
}
