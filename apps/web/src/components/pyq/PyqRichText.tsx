"use client";

import { MathText } from "@/components/math-text";

/**
 * Question text from the imported papers marks figures as
 * "[Diagram: <label> (https://.../file.png)]" (or a same-origin /api/pyq/figure/... path). Show those as images (lazy-loaded, no referrer)
 * and render the rest as text with math.
 */
const DIAGRAM = /\[Diagram:\s*([^\]]*?)\s*\((https:\/\/[^\s)]+|\/api\/pyq\/figure\/[^\s)]+)\)\s*\]/g;

export type RichSegment = { kind: "text"; value: string } | { kind: "image"; src: string; alt: string };

export function splitDiagrams(text: string): RichSegment[] {
  const out: RichSegment[] = [];
  let last = 0;
  for (const m of text.matchAll(DIAGRAM)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ kind: "text", value: text.slice(last, at) });
    out.push({ kind: "image", src: m[2], alt: m[1] || "Diagram" });
    last = at + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", value: text.slice(last) });
  return out;
}

export function PyqRichText({ text }: { text: string }) {
  const segments = splitDiagrams(text);
  if (segments.length === 1 && segments[0].kind === "text") return <MathText text={text} />;
  return (
    <>
      {segments.map((seg, i) =>
        seg.kind === "text" ? (
          seg.value.trim() ? <MathText key={i} text={seg.value} /> : null
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- external paper figures, sizes unknown
          <img
            key={i}
            src={seg.src}
            alt={seg.alt}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="my-2 block max-h-80 max-w-full rounded-md border border-slate-200 bg-white object-contain"
          />
        )
      )}
    </>
  );
}
