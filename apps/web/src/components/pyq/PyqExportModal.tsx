"use client";

import { useState } from "react";
import type { PyqQuestion } from "@/lib/pyq-db";

interface PyqExportModalProps {
  questions: PyqQuestion[];
  trackName: string;
  onClose: () => void;
}

export function PyqExportModal({ questions, trackName, onClose }: PyqExportModalProps) {
  const [includeSolutions, setIncludeSolutions] = useState(true);
  const [copied, setCopied] = useState(false);

  // Figures use same-origin /api/pyq/figure paths; make them absolute so exported sheets work.
  const abs = (text: string | undefined) =>
    (text ?? "").replace(/\/api\/pyq\/figure\//g, `${window.location.origin}/api/pyq/figure/`);

  const generateMarkdown = () => {
    let md = `# Nilaa AI Authentic PYQ & NCERT Practice Sheet\n`;
    md += `**Track:** ${trackName} | **Total Questions:** ${questions.length}\n`;
    md += `*Generated from Nilaa AI Official Examination Question Bank*\n\n---\n\n`;

    questions.forEach((q, idx) => {
      md += `### Q${idx + 1}. [${q.subject} · ${q.chapter}] (${q.difficulty} - ${q.marks} Marks)\n`;
      md += `*Provenance: ${q.source_paper || q.category}*\n\n`;
      md += `${abs(q.question_text)}\n\n`;

      if (q.options && q.options.length > 0) {
        q.options.forEach((opt, oIdx) => {
          const letter = String.fromCharCode(65 + oIdx);
          md += `- **(${letter})** ${abs(opt)}\n`;
        });
        md += `\n`;
      }

      if (includeSolutions) {
        md += `> **Answer:** ${abs(q.correct_answer) || "N/A"}\n`;
        if (q.detailed_solution) {
          md += `> **Detailed Solution:** ${abs(q.detailed_solution).replace(/\n/g, "\n> ")}\n`;
        }
        md += `\n`;
      }
      md += `---\n\n`;
    });

    return md;
  };

  const handleCopyMarkdown = () => {
    const md = generateMarkdown();
    navigator.clipboard.writeText(md).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleDownloadFile = () => {
    const md = generateMarkdown();
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Nilaa_AI_${trackName.replace(/[^a-zA-Z0-9]/g, "_")}_Practice_Sheet.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    let html = `<!DOCTYPE html><html><head><title>Nilaa AI Practice Sheet - ${trackName}</title>`;
    html += `<style>body{font-family:system-ui,-apple-system,sans-serif;line-height:1.6;padding:40px;color:#1e293b;}h1{color:#0A48CD;font-size:24px;border-bottom:2px solid #e2e8f0;padding-bottom:12px;}.q-card{margin-bottom:24px;padding:16px;border:1px solid #e2e8f0;border-radius:12px;page-break-inside:avoid;}.badge{font-size:12px;font-weight:bold;color:#1d4ed8;margin-bottom:6px;}.options{margin:12px 0;padding-left:20px;}.sol{background:#f0fdf4;border-left:4px solid #16a34a;padding:12px;margin-top:12px;font-size:13px;color:#14532d;}</style></head><body>`;
    html += `<h1>Nilaa AI Authentic PYQ & NCERT Practice Sheet</h1>`;
    html += `<p><strong>Track:</strong> ${trackName} | <strong>Total Questions:</strong> ${questions.length}</p>`;

    questions.forEach((q, idx) => {
      html += `<div class="q-card">`;
      html += `<div class="badge">Q${idx + 1}. [${q.subject} · ${q.chapter}] (${q.difficulty} - ${q.marks} Marks) — <em>${q.source_paper || q.category}</em></div>`;
      html += `<div>${abs(q.question_text)}</div>`;
      if (q.options && q.options.length > 0) {
        html += `<ul class="options">`;
        q.options.forEach((opt, oIdx) => {
          const letter = String.fromCharCode(65 + oIdx);
          html += `<li><strong>(${letter})</strong> ${abs(opt)}</li>`;
        });
        html += `</ul>`;
      }
      if (includeSolutions) {
        html += `<div class="sol"><strong>Official Answer:</strong> ${abs(q.correct_answer) || "N/A"}<br/><strong>Solution:</strong> ${abs(q.detailed_solution) || "See textbook derivation."}</div>`;
      }
      html += `</div>`;
    });

    html += `</body></html>`;
    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-base font-bold text-[#0A48CD] font-display">
            📥 Export Practice Sheet
          </h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">✕</button>
        </div>

        <div className="space-y-3 text-xs text-slate-600">
          <p>
            Export <strong>{questions.length}</strong> currently filtered questions from <strong>{trackName}</strong>.
          </p>

          <label className="flex items-center gap-2 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
            <input
              type="checkbox"
              checked={includeSolutions}
              onChange={(e) => setIncludeSolutions(e.target.checked)}
              className="rounded text-indigo-600 focus:ring-indigo-500"
            />
            <span className="font-semibold text-slate-800">
              Include Verified Answers & Detailed Solutions
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 py-2.5 text-xs font-semibold text-slate-700 transition"
          >
            {copied ? "✓ Copied" : "📋 Copy Markdown"}
          </button>

          <button
            type="button"
            onClick={handleDownloadFile}
            className="rounded-xl bg-[#1565E8] hover:bg-[#1D4ED8] py-2.5 text-xs font-semibold text-white transition shadow-xs"
          >
            💾 Download .md
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2.5 text-xs font-semibold text-white transition shadow-xs"
          >
            🖨️ Print / PDF
          </button>
        </div>
      </div>
    </div>
  );
}
