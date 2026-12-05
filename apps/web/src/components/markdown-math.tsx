"use client";

import katex from "katex";
import { Fragment, type ReactNode, useMemo } from "react";

/**
 * Renders the small Markdown subset AI answers use (headings, lists, bold/italic, code,
 * horizontal rules, paragraphs) together with KaTeX math. No raw HTML is ever injected: text is
 * rendered as React text nodes and only KaTeX's own output is set as HTML.
 */

type Block =
  | { kind: "heading"; level: number; text: string }
  | { kind: "rule" }
  | { kind: "math"; tex: string }
  | { kind: "list"; ordered: boolean; items: ListItem[] }
  | { kind: "paragraph"; lines: string[] };

interface ListItem {
  text: string;
  children: ListItem[];
  ordered: boolean;
}

const LIST_RE = /^(\s*)([*+-]|\d+[.)])\s+(.*)$/;

function parseBlocks(input: string): Block[] {
  const lines = input.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length > 0) blocks.push({ kind: "paragraph", lines: para });
    para = [];
  };

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === "") {
      flush();
      continue;
    }

    // Display math on its own lines: $$ ... $$ (may span several lines).
    if (trimmed.startsWith("$$")) {
      const rest = trimmed.slice(2);
      const closeHere = rest.indexOf("$$");
      if (closeHere !== -1) {
        const after = rest.slice(closeHere + 2).trim();
        if (after === "") {
          flush();
          blocks.push({ kind: "math", tex: rest.slice(0, closeHere).trim() });
          continue;
        }
      } else {
        const body: string[] = [rest];
        let j = i + 1;
        let closed = false;
        while (j < lines.length) {
          const idx = lines[j].indexOf("$$");
          if (idx !== -1) {
            body.push(lines[j].slice(0, idx));
            closed = lines[j].slice(idx + 2).trim() === "";
            break;
          }
          body.push(lines[j]);
          j += 1;
        }
        if (closed) {
          flush();
          blocks.push({ kind: "math", tex: body.join("\n").trim() });
          i = j;
          continue;
        }
      }
    }

    const heading = /^(#{1,6})\s+(.*)$/.exec(trimmed);
    if (heading) {
      flush();
      blocks.push({ kind: "heading", level: heading[1].length, text: heading[2].replace(/\s*#+\s*$/, "") });
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      flush();
      blocks.push({ kind: "rule" });
      continue;
    }

    const li = LIST_RE.exec(line);
    if (li) {
      flush();
      const items: { indent: number; item: ListItem }[] = [];
      let j = i;
      while (j < lines.length) {
        const m = LIST_RE.exec(lines[j]);
        if (m) {
          items.push({
            indent: m[1].replace(/\t/g, "  ").length,
            item: { text: m[3], children: [], ordered: /\d/.test(m[2]) },
          });
          j += 1;
          continue;
        }
        // An indented line right after an item continues that item's text.
        if (lines[j].trim() !== "" && /^\s{2,}/.test(lines[j]) && items.length > 0) {
          items[items.length - 1].item.text += ` ${lines[j].trim()}`;
          j += 1;
          continue;
        }
        break;
      }
      i = j - 1;
      // Nest by indentation.
      const roots: ListItem[] = [];
      const stack: { indent: number; item: ListItem }[] = [];
      for (const entry of items) {
        while (stack.length > 0 && stack[stack.length - 1].indent >= entry.indent) stack.pop();
        if (stack.length === 0) roots.push(entry.item);
        else stack[stack.length - 1].item.children.push(entry.item);
        stack.push(entry);
      }
      blocks.push({ kind: "list", ordered: roots[0]?.ordered ?? false, items: roots });
      continue;
    }

    para.push(line.trim());
  }
  flush();
  return blocks;
}

// ---------- inline ----------

const MATH_RE =
  /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\$[^$\n]+?\$|\\\([\s\S]+?\\\))/g;

function renderMath(tex: string, display: boolean, key: string): ReactNode {
  const html = katex.renderToString(tex, {
    displayMode: display,
    throwOnError: false,
    strict: false,
    trust: false,
  });
  return (
    <span
      key={key}
      dir="ltr"
      className={display ? "my-2 block overflow-x-auto text-center" : "mx-0.5 inline-block align-baseline"}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** Bold, italic and code over text where math was replaced by \u0000N\u0000 placeholders. */
function renderEmphasis(text: string, math: ReactNode[], keyBase: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+?)\*\*|__([^_]+?)__|\*([^*\s][^*]*?)\*|`([^`]+)`|\u0000(\d+)\u0000)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let n = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(<Fragment key={`${keyBase}t${n}`}>{text.slice(last, m.index)}</Fragment>);
    const key = `${keyBase}e${n}`;
    if (m[2] !== undefined || m[3] !== undefined) {
      out.push(
        <strong key={key} className="font-semibold text-slate-900">
          {renderEmphasis(m[2] ?? m[3], math, `${key}-`)}
        </strong>
      );
    } else if (m[4] !== undefined) {
      out.push(<em key={key}>{renderEmphasis(m[4], math, `${key}-`)}</em>);
    } else if (m[5] !== undefined) {
      out.push(
        <code key={key} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.9em]">
          {m[5]}
        </code>
      );
    } else if (m[6] !== undefined) {
      out.push(<Fragment key={key}>{math[Number(m[6])]}</Fragment>);
    }
    last = re.lastIndex;
    n += 1;
  }
  if (last < text.length) out.push(<Fragment key={`${keyBase}t${n}`}>{text.slice(last)}</Fragment>);
  return out;
}

export function renderInline(text: string, keyBase = "i"): ReactNode[] {
  const math: ReactNode[] = [];
  const masked = text.replace(MATH_RE, (raw) => {
    let node: ReactNode;
    const k = `${keyBase}m${math.length}`;
    if (raw.startsWith("$$")) node = renderMath(raw.slice(2, -2).trim(), true, k);
    else if (raw.startsWith("\\[")) node = renderMath(raw.slice(2, -2).trim(), true, k);
    else if (raw.startsWith("\\(")) node = renderMath(raw.slice(2, -2).trim(), false, k);
    else node = renderMath(raw.slice(1, -1).trim(), false, k);
    math.push(node);
    return `\u0000${math.length - 1}\u0000`;
  });
  return renderEmphasis(masked, math, keyBase);
}

function ListView({ items, ordered, keyBase }: { items: ListItem[]; ordered: boolean; keyBase: string }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={`my-2 space-y-1 pl-6 ${ordered ? "list-decimal" : "list-disc"}`}>
      {items.map((item, idx) => (
        <li key={`${keyBase}-${idx}`}>
          {renderInline(item.text, `${keyBase}-${idx}-`)}
          {item.children.length > 0 ? (
            <ListView items={item.children} ordered={item.children[0].ordered} keyBase={`${keyBase}-${idx}`} />
          ) : null}
        </li>
      ))}
    </Tag>
  );
}

const HEADING_CLASS: Record<number, string> = {
  1: "mt-4 mb-2 text-xl font-bold text-slate-900",
  2: "mt-4 mb-2 text-lg font-bold text-slate-900",
  3: "mt-4 mb-1.5 text-base font-bold text-slate-900",
  4: "mt-3 mb-1 text-[0.95rem] font-semibold text-slate-900",
};

export function MarkdownMath({ text, className = "" }: { text: string; className?: string }) {
  const blocks = useMemo(() => parseBlocks(text ?? ""), [text]);
  return (
    <div className={`leading-relaxed ${className}`}>
      {blocks.map((b, idx) => {
        const key = `b${idx}`;
        switch (b.kind) {
          case "heading": {
            const Tag = (`h${Math.min(b.level + 1, 6)}`) as "h2" | "h3" | "h4" | "h5" | "h6";
            return (
              <Tag key={key} className={HEADING_CLASS[Math.min(b.level, 4)]}>
                {renderInline(b.text, key)}
              </Tag>
            );
          }
          case "rule":
            return <hr key={key} className="my-4 border-slate-200" />;
          case "math":
            return <Fragment key={key}>{renderMath(b.tex, true, key)}</Fragment>;
          case "list":
            return <ListView key={key} items={b.items} ordered={b.ordered} keyBase={key} />;
          default:
            return (
              <p key={key} className="my-2">
                {b.lines.map((line, li) => (
                  <Fragment key={`${key}-${li}`}>
                    {li > 0 ? <br /> : null}
                    {renderInline(line, `${key}-${li}-`)}
                  </Fragment>
                ))}
              </p>
            );
        }
      })}
    </div>
  );
}
