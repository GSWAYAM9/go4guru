import katex from "katex";
import type { LessonNoteEntry, WhiteboardLesson } from "./whiteboard-engine";

export function buildMarkdownNotesContent(
  lesson: WhiteboardLesson,
  notes: LessonNoteEntry[]
): string {
  const lines: string[] = [];
  lines.push(`# ${lesson.displayTitle || lesson.topic}`);
  lines.push(`**Subject:** ${lesson.subject} | **Class:** ${lesson.gradeLabel} | **Mode:** ${lesson.mode}`);
  lines.push(`**Platform:** Nilaa AI Teacher Studio | **Generated:** ${new Date().toLocaleDateString("en-IN", { dateStyle: "long" })}`);
  lines.push(`\n---\n`);

  lesson.segments.forEach((seg, idx) => {
    lines.push(`## Stage ${idx + 1}: ${seg.title.replace(/^\d+\.\s*/, "")}`);
    lines.push(`### 📌 Core Concept & Mental Model`);
    lines.push(`${seg.noteSummary}\n`);

    if (seg.formulaLatex) {
      lines.push(`### 📐 Governing Formula / Relationship`);
      lines.push(`$$\n${seg.formulaLatex}\n$$\n`);
    }

    if (seg.keyTakeaway) {
      lines.push(`> **💡 Key Takeaway:** ${seg.keyTakeaway}\n`);
    }

    lines.push(`### 🎙️ Teacher Walkthrough`);
    lines.push(`${seg.spokenText}\n`);

    if (seg.checkpoint) {
      lines.push(`### 🎯 Practice Checkpoint`);
      lines.push(`**Question:** ${seg.checkpoint.question}\n`);
      seg.checkpoint.options.forEach((opt, oIdx) => {
        const isCorrect = oIdx === seg.checkpoint?.correctIndex;
        lines.push(`- [${isCorrect ? "x" : " "}] Option ${String.fromCharCode(65 + oIdx)}: ${opt}${isCorrect ? " (Correct Answer)" : ""}`);
      });
      lines.push(`\n**Explanation:** ${seg.checkpoint.explanation}\n`);
    }

    lines.push(`---\n`);
  });

  if (notes.length > 0) {
    lines.push(`## 🙋 Live Doubts & Clarifications Resolved`);
    notes.forEach((n, i) => {
      const isStudent = n.role === "student";
      lines.push(`### ${i + 1}. ${isStudent ? "Student Question" : "Teacher Clarification"}`);
      lines.push(`${n.text}\n`);
      if (n.formulaLatex) {
        lines.push(`$$\n${n.formulaLatex}\n$$\n`);
      }
    });
  }

  return lines.join("\n");
}

export function exportNotesAsMarkdown(
  lesson: WhiteboardLesson,
  notes: LessonNoteEntry[]
): string {
  const content = buildMarkdownNotesContent(lesson, notes);

  if (typeof document !== "undefined" && typeof window !== "undefined") {
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${lesson.topic.replace(/[^a-zA-Z0-9_-]/g, "_")}_Nilaa_AI_Study_Notes.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  return content;
}

export function exportNotesAsPrintablePdf(
  lesson: WhiteboardLesson,
  notes: LessonNoteEntry[]
): void {
  const win = window.open("", "_blank");
  if (!win) {
    alert("Please allow pop-ups to print or download PDF study notes.");
    return;
  }

  function renderMath(latex: string) {
    try {
      return katex.renderToString(latex, { throwOnError: false, displayMode: true });
    } catch {
      return `<code>${latex}</code>`;
    }
  }

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${lesson.displayTitle || lesson.topic} — Nilaa AI Study Notes</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
  <style>
    @page { margin: 18mm 15mm; size: A4 portrait; }
    body {
      font-family: system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      line-height: 1.6;
      margin: 0;
      padding: 24px;
    }
    .header {
      border-bottom: 2px solid #1D4ED8;
      padding-bottom: 16px;
      margin-bottom: 24px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }
    .title { font-size: 24px; font-weight: 800; color: #0A48CD; margin: 0 0 6px 0; }
    .meta { font-size: 13px; color: #475569; margin: 0; }
    .badge {
      display: inline-block;
      background: #EEF2FF;
      color: #1D4ED8;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: 9999px;
      font-size: 12px;
      border: 1px solid #C7D2FE;
    }
    .stage-card {
      border: 1px solid #E2E8F0;
      border-radius: 12px;
      padding: 18px 20px;
      margin-bottom: 20px;
      background: #F8FAFC;
      page-break-inside: avoid;
    }
    .stage-title {
      font-size: 17px;
      font-weight: 700;
      color: #1E3A8A;
      margin: 0 0 10px 0;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .concept-box {
      background: #FFFFFF;
      border-left: 4px solid #1D4ED8;
      padding: 12px 14px;
      border-radius: 6px;
      margin-bottom: 12px;
      font-size: 14px;
    }
    .takeaway-box {
      background: #ECFDF5;
      border: 1px solid #A7F3D0;
      color: #065F46;
      padding: 10px 14px;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 600;
      margin-top: 10px;
    }
    .formula-box {
      background: #FFFBEB;
      border: 1px solid #FDE68A;
      padding: 12px;
      border-radius: 8px;
      margin: 12px 0;
      text-align: center;
    }
    .checkpoint-box {
      background: #F1F5F9;
      border: 1px solid #CBD5E1;
      border-radius: 8px;
      padding: 14px;
      margin-top: 12px;
    }
    .doubt-card {
      background: #FFF7ED;
      border: 1px solid #FFEDD5;
      border-radius: 10px;
      padding: 12px 16px;
      margin-bottom: 12px;
    }
    .print-btn {
      position: fixed;
      top: 16px;
      right: 16px;
      background: #1D4ED8;
      color: white;
      font-weight: 700;
      padding: 10px 18px;
      border-radius: 8px;
      border: none;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(29, 78, 216, 0.3);
    }
    @media print {
      .print-btn { display: none; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <button class="print-btn" onclick="window.print()">🖨️ Print / Save as PDF</button>

  <div class="header">
    <div>
      <h1 class="title">${lesson.displayTitle || lesson.topic}</h1>
      <p class="meta"><strong>Subject:</strong> ${lesson.subject} · <strong>Class:</strong> ${lesson.gradeLabel} · <strong>Platform:</strong> Nilaa AI AI Teacher Studio</p>
    </div>
    <span class="badge">Master Class Notes</span>
  </div>

  ${lesson.segments.map((seg, idx) => `
    <div class="stage-card">
      <div class="stage-title">Stage ${idx + 1}: ${seg.title.replace(/^\d+\.\s*/, "")}</div>
      <div class="concept-box">
        <strong>Concept Summary:</strong> ${seg.noteSummary}
      </div>
      ${seg.formulaLatex ? `
        <div class="formula-box">
          ${renderMath(seg.formulaLatex)}
        </div>
      ` : ""}
      <div style="font-size: 13.5px; color: #334155; margin: 8px 0;">
        <strong>Teacher Walkthrough:</strong> ${seg.spokenText}
      </div>
      ${seg.keyTakeaway ? `
        <div class="takeaway-box">
          💡 <strong>Key Takeaway:</strong> ${seg.keyTakeaway}
        </div>
      ` : ""}
      ${seg.checkpoint ? `
        <div class="checkpoint-box">
          <strong style="color: #0F172A;">Practice Checkpoint:</strong> ${seg.checkpoint.question}
          <div style="margin-top: 8px;">
            ${seg.checkpoint.options.map((opt, oIdx) => `
              <div style="padding: 3px 0; font-size: 13px; ${oIdx === seg.checkpoint?.correctIndex ? "color: #059669; font-weight: bold;" : "color: #475569;"}">
                ${oIdx === seg.checkpoint?.correctIndex ? "✓" : "○"} Option ${String.fromCharCode(65 + oIdx)}: ${opt} ${oIdx === seg.checkpoint?.correctIndex ? "(Correct Answer)" : ""}
              </div>
            `).join("")}
          </div>
          <div style="margin-top: 6px; font-size: 12px; color: #64748B;">
            <em>Explanation: ${seg.checkpoint.explanation}</em>
          </div>
        </div>
      ` : ""}
    </div>
  `).join("")}

  ${notes.length > 0 ? `
    <h2 style="font-size: 18px; color: #0A48CD; margin-top: 28px; border-bottom: 1px solid #E2E8F0; padding-bottom: 6px;">Live Doubts &amp; Clarifications</h2>
    ${notes.map((n, i) => `
      <div class="doubt-card">
        <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; color: ${n.role === "student" ? "#2563EB" : "#C2410C"}; margin-bottom: 4px;">
          ${n.role === "student" ? "Student Doubt" : n.title || "Teacher Clarification"}
        </div>
        <div style="font-size: 13.5px; color: #1E293B;">${n.text}</div>
        ${n.formulaLatex ? `<div style="margin-top: 6px;">${renderMath(n.formulaLatex)}</div>` : ""}
      </div>
    `).join("")}
  ` : ""}

  <div style="text-align: center; font-size: 11px; color: #94A3B8; margin-top: 32px; border-top: 1px solid #F1F5F9; padding-top: 12px;">
    Nilaa AI AI Teacher Studio · CBSE, NCERT, NEET &amp; JEE Learning Ecosystem · Generated on ${new Date().toLocaleDateString("en-IN")}
  </div>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}

export function exportBoardAsSvg(filename = "Whiteboard_Stage_Board.svg"): void {
  const svgEl = document.querySelector('[data-testid="whiteboard-stage-svg"]');
  if (!svgEl) return;
  const serializer = new XMLSerializer();
  const source = serializer.serializeToString(svgEl);
  const blob = new Blob([source], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
