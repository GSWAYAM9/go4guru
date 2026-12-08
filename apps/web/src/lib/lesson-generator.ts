/**
 * Robust whiteboard lesson generation.
 *
 * Gemini writes ONLY the teaching content (narration, notes, bullets, formula, diagram labels,
 * checkpoint) in a compact JSON shape enforced by a response schema. This module then lays the
 * content out on the 960×480 board deterministically. Compared with asking the model for every
 * board action and coordinate, this is ~3x less output (faster, never truncated), always fits the
 * board, and can be validated strictly before it reaches the student.
 */
import katex from "katex";
import { evaluateArithmetic, numbersAgree } from "./safe-arithmetic";
import type { WhiteboardAction } from "@go4guru/whiteboard-schema";
import type {
  WhiteboardLesson,
  WhiteboardLessonSegment,
  WhiteboardTeachingLanguage,
} from "./whiteboard-engine";

export interface RobustLessonRequest {
  topic: string;
  subject: string;
  targetClass: string;
  curriculum: string;
  difficultyGuideline: string;
  language: WhiteboardTeachingLanguage;
  proficiency: string;
  durationMinutes: number;
  learningObjective?: string;
  previousContext?: string;
  /** Class 11–12 / JEE / NEET: use the stronger model first and run the independent verifier. */
  rigorous?: boolean;
}

/* ───────────────────────────── Model I/O ───────────────────────────── */

interface RawCheckpoint {
  question?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string;
  answerExpression?: string;
  answerValue?: number;
}
interface RawWorkedStep {
  expression?: string;
  result?: number;
  unit?: string;
}
interface RawSegment {
  workedSteps?: RawWorkedStep[];
  title?: string;
  spokenText?: string;
  noteSummary?: string;
  bullets?: string[];
  formulaLatex?: string;
  diagramNodes?: string[];
  diagramEdgeLabels?: string[];
  keyTakeaway?: string;
  checkpoint?: RawCheckpoint;
}
interface RawLesson {
  displayTitle?: string;
  segments?: RawSegment[];
  checkpoint?: RawCheckpoint;
}

/** Gemini responseSchema (OpenAPI subset) — keeps every model on the exact compact shape. */
export const LESSON_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    displayTitle: { type: "STRING" },
    segments: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          spokenText: { type: "STRING" },
          noteSummary: { type: "STRING" },
          bullets: { type: "ARRAY", items: { type: "STRING" } },
          formulaLatex: { type: "STRING" },
          diagramNodes: { type: "ARRAY", items: { type: "STRING" } },
          diagramEdgeLabels: { type: "ARRAY", items: { type: "STRING" } },
          keyTakeaway: { type: "STRING" },
          workedSteps: {
            type: "ARRAY",
            items: {
              type: "OBJECT",
              properties: {
                expression: { type: "STRING" },
                result: { type: "NUMBER" },
                unit: { type: "STRING" },
              },
              required: ["expression", "result"],
            },
          },
        },
        required: ["title", "spokenText", "noteSummary", "bullets", "keyTakeaway"],
      },
    },
    // Top-level and REQUIRED: models in schema mode tend to omit optional nested objects.
    checkpoint: {
      type: "OBJECT",
      properties: {
        question: { type: "STRING" },
        options: { type: "ARRAY", items: { type: "STRING" } },
        correctIndex: { type: "INTEGER" },
        explanation: { type: "STRING" },
        answerExpression: { type: "STRING" },
        answerValue: { type: "NUMBER" },
      },
      required: ["question", "options", "correctIndex", "explanation"],
    },
  },
  required: ["displayTitle", "segments", "checkpoint"],
} as const;

const STAGES = [
  "Hook & Try it first — a real-world mystery or question that makes the student curious",
  "Bottom line in plain words — the core idea/definition without jargon",
  "Analogies, diagrams & structure — mental model, visual structure, key relationships",
  "Worked example or derivation — step-by-step with clean numbers (or a fully worked case/example for non-numerical subjects)",
  "Check you understood — recap + one exam-style multiple-choice checkpoint",
];

export function buildLessonPrompt(r: RobustLessonRequest, feedback: string[] = []): string {
  const languageRule =
    r.language === "Hindi"
      ? `Write ALL text — narration (spokenText), noteSummary, bullets, keyTakeaway, checkpoint — in natural, simple spoken Hindi using DEVANAGARI SCRIPT (देवनागरी). NEVER write Hindi in English/Latin letters (no "kya", "hota hai", "bahut badhiya"): the narration is spoken by a voice model that pronounces Devanagari most reliably. Keep English science terms, names and symbols in English inside the Hindi sentence (e.g. "inertia का मतलब है…", "force", "DNA", "F = ma"). Use everyday classroom Hindi a Hindi-medium student understands.`
      : r.language === "Hinglish"
        ? `Narration (spokenText) in natural Hinglish written in Latin letters; board text bilingual: English technical terms + short Hinglish explanation.`
        : r.language === "Tamil"
        ? `Write ALL text — narration (spokenText), noteSummary, bullets, keyTakeaway, checkpoint — in natural, standard Tamil using TAMIL SCRIPT (தமிழ் எழுத்து). NEVER write Tamil in English/Latin letters (no "Tanglish" like "romba nalla", "enna"): the narration is spoken by a voice model that mispronounces Romanized Tamil. Keep English science terms, names and symbols in English inside the Tamil sentence (e.g. "inertia என்பது…", "DNA", "F = ma"). Use simple classroom Tamil a Tamil-medium student understands.`
        : `Everything in clear, simple Indian-classroom English.`;

  return `You are Nilaa AI's master teacher for Indian students (Classes 6–12, CBSE/NCERT, NEET, JEE Main & Advanced), teaching live at a whiteboard.

Teach this lesson:
- Topic: "${r.topic}"
- Subject: ${r.subject}
- Class / exam track: ${r.targetClass} (${r.curriculum})
- ${r.difficultyGuideline}
- Student proficiency: ${r.proficiency}
- Learning objective: ${r.learningObjective || "Master the core concept, build intuition, and solve exam-style questions"}
- Previous context: ${r.previousContext || "Standard syllabus progression"}
- Language: ${languageRule}

Write EXACTLY 5 segments, in this order:
${STAGES.map((s, i) => `${i + 1}. ${s}`).join("\n")}

Rules for every segment:
- Everything must be about "${r.topic}" and accurate for the stated class/exam level. Never drift to another topic.
- "title": "Stage N: <short catchy title>".
- "spokenText": what the teacher SAYS, 70–130 words, warm and conversational, no markdown, no LaTeX, no bullet symbols.
- "noteSummary": the board's main note for this stage, ONE sentence, max 150 characters.
- "bullets": 2–3 short board bullets, each max 90 characters, no leading bullet symbol.
- "formulaLatex": ONE key formula/equation in valid KaTeX (no $ signs, no \\begin{align}, no \\ce{}), max 80 characters — ONLY if the topic genuinely involves an equation (maths, physics, physical/organic chemistry reactions, genetics ratios). For history, geography, civics, economics, literature or descriptive biology, use an empty string "".
- "diagramNodes": 0–4 very short labels (max 22 characters each) for a left-to-right flow/structure diagram (e.g. a process, cause → effect, classification). Empty array if not useful.
- "diagramEdgeLabels": labels for the arrows between consecutive nodes (length = nodes − 1, may be empty strings, max 14 characters).
- "keyTakeaway": one memorable sentence, max 110 characters.
- "workedSteps": EVERY numerical calculation you state in this segment, as {"expression", "result", "unit"}. "expression" uses ONLY numbers and + - * / ^ ( ) sqrt() sin() cos() tan() (radians) sind() cosd() tand() (degrees) ln() log() exp() pi — no variables or letters. Example: you say "½ × 5 × 10 × 2² = 100 V" → {"expression": "0.5*5*10*2^2", "result": 100, "unit": "V"}. The narration and notes MUST use exactly these results. Empty array if the segment has no calculation.

Accuracy rules (these lessons are checked by an independent examiner before students see them):
- Every fact, formula, sign, direction and numerical value must be correct for ${r.targetClass} (${r.curriculum}). Re-derive each result before writing it.
- Worked examples must be well-posed: integrals must converge, physical set-ups must be possible, given data must be consistent and sufficient.
- For vector/direction questions (e.g. v × B, torque, induced current), state the geometry explicitly and check it.
- The checkpoint must have exactly one correct option; recompute it independently before choosing "correctIndex".
- Top-level "checkpoint" (for stage 5): { "question", "options": exactly 4 options, "correctIndex": 0–3, "explanation": why it is correct + the common trap }. If the correct option is a NUMBER, also give "answerExpression" (plain arithmetic, same rules as workedSteps) and "answerValue" (its result); the correct option must show exactly that value (same unit/percentage). Solve the question fully BEFORE writing the options. The explanation must be a clean final solution — never "wait", "let's recompute" or second-guessing.
- "displayTitle": "${r.topic} — Master Class" (or a crisper title for the same topic).${
    feedback.length
      ? `

An independent examiner found these errors in your previous draft. Write a NEW, fully corrected lesson that fixes every one of them (and does not introduce new ones):
${feedback.map((f, i) => `${i + 1}. ${f}`).join("\n")}`
      : ""
  }`;
}

/* ───────────────────────────── Validation ───────────────────────────── */

/**
 * True when text is written mainly in Tamil script. English technical terms are allowed, so we
 * only require that at least 40% of the letters are Tamil — Romanized "Tanglish" scores ~0%.
 */
export function isMostlyTamilScript(text: string): boolean {
  return isMostlyScript(text, /[\u0B80-\u0BFF]/g);
}

/** Same check for Hindi in Devanagari script (Romanized Hinglish scores ~0%). */
export function isMostlyDevanagari(text: string): boolean {
  return isMostlyScript(text, /[\u0900-\u097F]/g);
}

function isMostlyScript(text: string, script: RegExp): boolean {
  const native = (text.match(script) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  return native > 0 && native / (native + latin) >= 0.4;
}

const clip = (s: unknown, max: number) => {
  const t = typeof s === "string" ? s.replace(/<\s*script|javascript:|onerror=|onload=/gi, "").replace(/\s+/g, " ").trim() : "";
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
};

/** Returns a KaTeX-renderable version of the formula, or "" if it cannot be rendered. */
export function sanitizeLatex(raw: unknown): string {
  if (typeof raw !== "string") return "";
  let f = raw.trim();
  if (!f) return "";
  f = f.replace(/^\$+|\$+$/g, "").replace(/^\\\(|\\\)$/g, "").replace(/^\\\[|\\\]$/g, "").trim();
  f = f.replace(/\\ce\{([^}]*)\}/g, "\\mathrm{$1}");
  if (!f || f.length > 160) return "";
  try {
    katex.renderToString(f, { throwOnError: true, strict: "ignore" });
    return f;
  } catch {
    return "";
  }
}

export interface ValidatedSegment {
  workedSteps: { expression: string; result: number; unit: string }[];
  title: string;
  spokenText: string;
  noteSummary: string;
  bullets: string[];
  formulaLatex: string;
  diagramNodes: string[];
  diagramEdgeLabels: string[];
  keyTakeaway: string;
  checkpoint?: { question: string; options: string[]; correctIndex: number; explanation: string };
}

/** Server-only data used to verify the checkpoint's answer key (never sent to students). */
export interface CheckpointCheck {
  answerExpression?: string;
  answerValue?: number;
}

function validCheckpoint(c: RawCheckpoint | undefined) {
  if (!c || typeof c.question !== "string" || !c.question.trim()) return undefined;
  const options = Array.isArray(c.options) ? c.options.map((o) => clip(o, 120)).filter(Boolean) : [];
  const idx = Number(c.correctIndex);
  if (options.length < 2 || !Number.isInteger(idx) || idx < 0 || idx >= options.length) return undefined;
  return {
    question: clip(c.question, 240),
    options: options.slice(0, 4),
    correctIndex: Math.min(idx, 3),
    explanation: clip(c.explanation, 320) || "Review the key relationship on the board.",
  };
}

/**
 * Strictly validates the model output. Returns null (→ try the next model) when anything a
 * student would notice is missing: fewer than 5 real stages, empty narration, no checkpoint.
 */
export function validateRawLesson(
  raw: RawLesson | null | undefined,
  language?: WhiteboardTeachingLanguage
): { displayTitle: string; segments: ValidatedSegment[]; checkpointCheck?: CheckpointCheck } | null {
  if (!raw || !Array.isArray(raw.segments) || raw.segments.length < 5) return null;
  const segs = raw.segments.slice(0, 5).map((s, i) => {
    const spokenText = clip(s.spokenText, 1400);
    const bullets = (Array.isArray(s.bullets) ? s.bullets : [])
      .map((b) => clip(String(b).replace(/^[•\-*\d.)\s]+/, ""), 110))
      .filter(Boolean)
      .slice(0, 3);
    const nodes = (Array.isArray(s.diagramNodes) ? s.diagramNodes : []).map((n) => clip(n, 30)).filter(Boolean).slice(0, 4);
    const edgeLabels = (Array.isArray(s.diagramEdgeLabels) ? s.diagramEdgeLabels : []).map((e) => clip(e, 16));
    const title = clip(s.title, 70) || `Stage ${i + 1}`;
    return {
      title: /^stage\s*\d/i.test(title) ? title : `Stage ${i + 1}: ${title}`,
      spokenText,
      noteSummary: clip(s.noteSummary, 170) || bullets[0] || title,
      bullets,
      formulaLatex: sanitizeLatex(s.formulaLatex),
      diagramNodes: nodes.length >= 2 ? nodes : [],
      diagramEdgeLabels: edgeLabels,
      keyTakeaway: clip(s.keyTakeaway, 120) || clip(s.noteSummary, 120),
      checkpoint: validCheckpoint(s.checkpoint),
      workedSteps: (Array.isArray(s.workedSteps) ? s.workedSteps : [])
        .filter((w) => typeof w?.expression === "string" && Number.isFinite(Number(w?.result)))
        .slice(0, 12)
        .map((w) => ({ expression: clip(w.expression, 160), result: Number(w.result), unit: clip(w.unit, 16) })),
    } as ValidatedSegment;
  });

  // Every stage needs real narration (≥ 25 words) and something to write on the board.
  // Length check by words OR characters: Tamil/Hindi pack more meaning per word (a full Tamil
  // narration can be ~20 words), so a pure word count rejects good lessons.
  const tooShort = (t: string) => t.split(/\s+/).length < 25 && t.length < 140;
  if (segs.some((s) => tooShort(s.spokenText) || (!s.noteSummary && s.bullets.length === 0))) {
    return null;
  }
  // Tamil must be in Tamil script: the voice model mispronounces Romanized Tamil ("Tanglish").
  if (language === "Tamil" && segs.some((s) => !isMostlyTamilScript(s.spokenText))) {
    return null;
  }
  // Same for Hindi: narration must be in Devanagari (the "Hinglish" option stays in Latin letters).
  if (language === "Hindi" && segs.some((s) => !isMostlyDevanagari(s.spokenText))) {
    return null;
  }
  // The checkpoint belongs on stage 5: take the top-level one, else any stage's. A missing
  // checkpoint is NOT a reason to discard an otherwise good lesson.
  const checkpoint = validCheckpoint(raw.checkpoint) ?? segs[4].checkpoint ?? segs.find((s) => s.checkpoint)?.checkpoint;
  if (checkpoint) segs[4].checkpoint = checkpoint;
  segs.forEach((s, i) => {
    if (i !== 4) delete s.checkpoint;
  });
  const rawCp = raw.checkpoint ?? raw.segments.find((s) => s.checkpoint)?.checkpoint;
  const checkpointCheck: CheckpointCheck | undefined =
    rawCp && (typeof rawCp.answerExpression === "string" || Number.isFinite(Number(rawCp.answerValue)))
      ? {
          answerExpression: typeof rawCp.answerExpression === "string" ? clip(rawCp.answerExpression, 160) : undefined,
          answerValue: Number.isFinite(Number(rawCp.answerValue)) ? Number(rawCp.answerValue) : undefined,
        }
      : undefined;
  return { displayTitle: clip(raw.displayTitle, 90), segments: segs, checkpointCheck };
}

/* ───────────────────────────── Verification ───────────────────────────── */

type ValidatedLesson = { displayTitle: string; segments: ValidatedSegment[]; checkpointCheck?: CheckpointCheck };

/** Deterministically re-computes every declared calculation; returns human-readable issues. */
export function arithmeticIssues(v: ValidatedLesson): string[] {
  const issues: string[] = [];
  v.segments.forEach((seg, i) => {
    for (const step of seg.workedSteps) {
      const actual = evaluateArithmetic(step.expression);
      if (actual === null) continue; // not machine-checkable — left to the examiner
      if (!numbersAgree(step.result, actual)) {
        issues.push(
          `Stage ${i + 1}: the calculation ${step.expression} was stated as ${step.result}${step.unit ? ` ${step.unit}` : ""} but it equals ${Number(actual.toPrecision(6))}${step.unit ? ` ${step.unit}` : ""}. Fix the number everywhere it appears (narration, notes, takeaway).`
        );
      }
    }
  });
  return issues;
}

const SELF_DOUBT = /\bwait\b|let'?s re-?(compute|check|calculate)|let me re|\bhmm\b|\?\s*wait|on second thought|actually,? (?:the|that|this) (?:is|was) wrong/i;

function firstNumber(text: string): number | null {
  const m = /-?\d+(?:\.\d+)?/.exec(text.replace(/,/g, ""));
  return m ? parseFloat(m[0]) : null;
}

/** Deterministic checks on the practice question's answer key. */
export function checkpointIssues(v: ValidatedLesson): string[] {
  const cp = v.segments[4]?.checkpoint;
  if (!cp) return [];
  const issues: string[] = [];
  if (SELF_DOUBT.test(cp.explanation)) {
    issues.push(
      `Stage 5 practice question: the explanation second-guesses itself ("${cp.explanation.slice(0, 120)}…"), so the answer key is unreliable. Re-solve the question and write options where exactly one is correct, with a clean explanation.`
    );
  }
  const check = v.checkpointCheck;
  if (check?.answerExpression) {
    const computed = evaluateArithmetic(check.answerExpression);
    if (computed !== null) {
      const keyed = firstNumber(cp.options[cp.correctIndex] ?? "");
      if (keyed !== null && !numbersAgree(keyed, computed)) {
        issues.push(
          `Stage 5 practice question: the answer computes to ${Number(computed.toPrecision(6))} (${check.answerExpression}) but the option marked correct is "${cp.options[cp.correctIndex]}". Make the correct option equal the computed answer and keep exactly one correct option.`
        );
      }
    }
  }
  return issues;
}

export const VERIFIER_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    checkpointAnswerIndex: { type: "INTEGER" },
    checkpointReasoning: { type: "STRING" },
    errors: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          stage: { type: "INTEGER" },
          problem: { type: "STRING" },
          correction: { type: "STRING" },
        },
        required: ["stage", "problem", "correction"],
      },
    },
  },
  required: ["checkpointAnswerIndex", "errors"],
} as const;

export function buildVerifierPrompt(v: ValidatedLesson, r: RobustLessonRequest): string {
  const stages = v.segments
    .map(
      (s, i) => `STAGE ${i + 1}: ${s.title}
Narration: ${s.spokenText}
Board note: ${s.noteSummary}
Bullets: ${s.bullets.join(" | ")}
Formula: ${s.formulaLatex || "(none)"}
Takeaway: ${s.keyTakeaway}`
    )
    .join("\n\n");
  const cp = v.segments[4].checkpoint;
  return `You are a strict senior examiner for ${r.targetClass} (${r.curriculum}) ${r.subject}. A lesson on "${r.topic}" was written for students. Check it rigorously.

TASK 1 — Solve this multiple-choice question yourself, from first principles, BEFORE reading anything else's opinion. Give the 0-based index of the single correct option.
Question: ${cp ? cp.question : "(no question)"}
${cp ? cp.options.map((o, i) => `${i}. ${o}`).join("\n") : ""}

TASK 2 — Find every genuine error a ${r.targetClass} student could be misled by: wrong facts, wrong formulas, sign/direction mistakes, wrong arithmetic, wrong units, ill-posed or impossible worked examples (e.g. a divergent integral presented as convergent, inconsistent data), or statements that contradict the syllabus. Do NOT report style issues or simplifications that are correct at this level. Before reporting an error, recompute it yourself; if your recomputation agrees with the lesson, it is NOT an error — leave it out. Report only errors you are certain of. For each error give the stage number, the problem, and the exact correction.

LESSON:
${stages}

Respond with JSON only: {"checkpointAnswerIndex": <int, -1 if no option is correct>, "checkpointReasoning": "<short>", "errors": [{"stage": <1-5>, "problem": "...", "correction": "..."}]}`;
}

/* ───────────────────────────── Board layout ───────────────────────────── */

const BOARD_BOTTOM = 470;
const LEFT = 56;
const BOX_W = 848;

/** Mirrors the board renderer's wrapping: chars per line for text at x with this font size. */
function lineCount(text: string, x: number, fontSize: number) {
  const perLine = Math.max(30, Math.floor((920 - x) / (fontSize * 0.58)));
  let lines = 0;
  for (const para of text.split("\n")) {
    let cur = 0;
    let n = 1;
    for (const w of para.split(" ")) {
      const add = cur ? w.length + 1 : w.length;
      if (cur + add > perLine && cur > 0) {
        n += 1;
        cur = w.length;
      } else cur += add;
    }
    lines += n;
  }
  return lines;
}

function wrapLabel(label: string, maxChars: number) {
  const words = label.split(" ");
  const out: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur ? `${cur} ${w}` : w).length > maxChars && cur) {
      out.push(cur);
      cur = w;
    } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) out.push(cur);
  return out.slice(0, 2).join("\n");
}

/** Lays out one stage on the 960×480 board; drops optional parts rather than overflowing. */
export function layoutSegmentActions(seg: ValidatedSegment, stageIdx: number, topic: string, durationMs: number): WhiteboardAction[] {
  const acts: WhiteboardAction[] = [];
  let seq = stageIdx * 20;
  const push = (opcode: WhiteboardAction["opcode"], aria: string, payload: Record<string, unknown>) => {
    seq += 1;
    acts.push({ id: `s${stageIdx + 1}_a${acts.length + 1}`, opcode, sequence: seq, at_ms: 0, aria_summary: aria, payload });
  };

  let y = 48;
  push("WRITE_TEXT", "Stage title", {
    x: LEFT, y, text: seg.title.replace(/^Stage\s*\d+\s*:\s*/i, "") || topic, fontSize: 22, fontWeight: "bold", color: "#0A48CD",
  });
  y += 24;

  // Main note card
  const noteLines = lineCount(seg.noteSummary, 74, 15);
  const boxH = 22 + noteLines * 20;
  push("DRAW_SHAPE", "Main note card", { shape: "rect", x: LEFT, y, width: BOX_W, height: boxH, fill: "#EEF2FF", stroke: "#1D4ED8", rx: 10 });
  push("WRITE_TEXT", "Main note", { x: 74, y: y + 26, text: seg.noteSummary, fontSize: 15, fontWeight: "bold", color: "#1E3A8A" });
  y += boxH + 26;

  // Reserve the takeaway card at the bottom
  const takeawayLines = lineCount(`Key Takeaway: ${seg.keyTakeaway}`, 74, 14);
  const takeawayH = 20 + takeawayLines * 19;
  const takeawayY = BOARD_BOTTOM - takeawayH;

  // Bullets
  for (const b of seg.bullets) {
    const h = lineCount(`• ${b}`, LEFT, 15) * 20 + 10;
    if (y + h > takeawayY - 8) break;
    push("WRITE_TEXT", "Board bullet", { x: LEFT, y, text: `• ${b}`, fontSize: 15, color: "#334155" });
    y += h;
  }

  // Formula (rendered by KaTeX in a 74px-high box)
  if (seg.formulaLatex && y + 70 <= takeawayY - 6) {
    push("INSERT_FORMULA", "Key formula", { x: LEFT, y: y - 4, latex: seg.formulaLatex });
    y += 76;
  }

  // Flow diagram
  if (seg.diagramNodes.length >= 2) {
    const n = seg.diagramNodes.length;
    const gap = 46;
    const w = Math.min(190, Math.floor((BOX_W - gap * (n - 1)) / n));
    const h = 52;
    if (y + h <= takeawayY - 8) {
      const totalW = n * w + (n - 1) * gap;
      const x0 = LEFT + Math.floor((BOX_W - totalW) / 2);
      const nodes = seg.diagramNodes.map((label, i) => ({
        id: `n${i}`,
        label: wrapLabel(label, Math.max(8, Math.floor(w / 8.5))),
        x: x0 + i * (w + gap),
        y,
        width: w,
        height: h,
        fill: i % 2 === 0 ? "#FFFFFF" : "#F8FAFC",
        stroke: "#1D4ED8",
      }));
      const edges = nodes.slice(1).map((node, i) => ({ from: nodes[i].id, to: node.id, label: seg.diagramEdgeLabels[i] || "" }));
      push("DRAW_DIAGRAM", "Concept flow diagram", { nodes, edges });
      y += h + 14;
    }
  }

  // Takeaway card
  push("DRAW_SHAPE", "Takeaway card", { shape: "rect", x: LEFT, y: takeawayY, width: BOX_W, height: takeawayH - 6, fill: "#ECFDF5", stroke: "#059669", rx: 10 });
  push("WRITE_TEXT", "Key takeaway", { x: 74, y: takeawayY + 24, text: `Key Takeaway: ${seg.keyTakeaway}`, fontSize: 14, fontWeight: "bold", color: "#065F46" });

  // Spread the writing across the first ~70% of the narration
  const span = Math.max(4000, Math.round(durationMs * 0.7));
  acts.forEach((a, i) => {
    a.at_ms = Math.round((span * i) / Math.max(1, acts.length - 1));
  });
  return acts;
}

export function assembleLesson(
  v: { displayTitle: string; segments: ValidatedSegment[] },
  r: RobustLessonRequest
): WhiteboardLesson {
  const segments: WhiteboardLessonSegment[] = v.segments.map((s, i) => {
    const words = s.spokenText.split(/\s+/).length;
    const durationMs = Math.min(90000, Math.max(9000, Math.round((words / 2.4) * 1000)));
    return {
      id: `seg_${i + 1}`,
      stepNumber: i + 1,
      title: s.title,
      spokenText: s.spokenText,
      durationMs,
      noteSummary: [s.noteSummary, ...s.bullets.map((b) => `• ${b}`)].join("\n"),
      formulaLatex: s.formulaLatex || undefined,
      keyTakeaway: s.keyTakeaway,
      actions: layoutSegmentActions(s, i, r.topic, durationMs),
      ...(s.checkpoint ? { checkpoint: s.checkpoint } : {}),
    } as WhiteboardLessonSegment;
  });
  return {
    id: `lesson_${Date.now()}`,
    topic: r.topic,
    displayTitle: v.displayTitle || `${r.topic} — Master Class`,
    subject: r.subject,
    gradeLabel: `${r.targetClass} · ${r.curriculum}`,
    estimatedMinutes: r.durationMinutes,
    mode: "guided_ai",
    segments,
  };
}

/* ───────────────────────────── Gemini calls ───────────────────────────── */

const uniq = (xs: Array<string | undefined>) => Array.from(new Set(xs.filter(Boolean) as string[]));

/**
 * The fast model writes (≈5 s); the stronger model checks (see VERIFIER_MODELS). Live tests showed
 * the stronger model writing took up to ~75 s, leaving no time for verification.
 */
const LESSON_MODELS = (rigorous?: boolean) =>
  rigorous
    ? uniq([
        process.env.GEMINI_LESSON_MODEL_RIGOROUS?.trim(),
        process.env.GEMINI_LESSON_MODEL?.trim(),
        process.env.GEMINI_MODEL?.trim(),
        "gemini-flash-lite-latest",
        "gemini-flash-latest",
        "gemini-3.5-flash",
      ])
    : uniq([
        process.env.GEMINI_LESSON_MODEL?.trim(),
        process.env.GEMINI_MODEL?.trim(),
        "gemini-flash-lite-latest",
        "gemini-flash-latest",
        "gemini-3.5-flash",
      ]);

const VERIFIER_MODELS = () =>
  uniq([process.env.GEMINI_VERIFIER_MODEL?.trim(), "gemini-flash-latest", "gemini-flash-lite-latest", "gemini-3.5-flash"]);

function parseJsonLoose(text: string): RawLesson | null {
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "").trim();
  try {
    return JSON.parse(cleaned) as RawLesson;
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1)) as RawLesson;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function callGemini(
  model: string,
  apiKey: string,
  prompt: string,
  useSchema: boolean,
  timeoutMs: number,
  schema: object = LESSON_RESPONSE_SCHEMA,
  temperature = 0.35
) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      signal: ctrl.signal,
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature,
          maxOutputTokens: 8192,
          responseMimeType: "application/json",
          ...(useSchema ? { responseSchema: schema } : {}),
        },
      }),
    });
    if (!resp.ok) {
      const body = await resp.text().catch(() => "");
      return { status: resp.status, error: body.slice(0, 200) };
    }
    const data = await resp.json();
    const parts: Array<{ text?: string; thought?: boolean }> = data?.candidates?.[0]?.content?.parts ?? [];
    const text = parts.filter((p) => !p.thought).map((p) => p.text ?? "").join("");
    return { status: 200, text, finishReason: data?.candidates?.[0]?.finishReason as string | undefined };
  } finally {
    clearTimeout(timer);
  }
}

export interface LessonQualityReport {
  verified: boolean;
  repaired: boolean;
  checkpointDropped: boolean;
  issuesFound: string[];
  issuesRemaining: string[];
}

type Note = (m: string) => void;

/** One generation pass: tries models in order within the deadline; returns a validated lesson. */
async function generateValidated(
  r: RobustLessonRequest,
  apiKey: string,
  prompt: string,
  deadline: number,
  note: Note
): Promise<ValidatedLesson | null> {
  for (const model of LESSON_MODELS(r.rigorous)) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const remaining = deadline - Date.now();
      if (remaining < 6000) {
        note("time budget exhausted");
        return null;
      }
      const t0 = Date.now();
      try {
        let res = await callGemini(model, apiKey, prompt, true, Math.min(r.rigorous ? 25000 : 40000, remaining));
        if (res.status === 400) {
          // Some models reject responseSchema — retry the same model without it.
          note(`${model} rejected schema (400): ${res.error ?? ""}`.slice(0, 220));
          res = await callGemini(model, apiKey, prompt, false, Math.min(40000, deadline - Date.now()));
        }
        if (res.status === 429 || res.status === 500 || res.status === 503) {
          note(`${model} HTTP ${res.status}; ${attempt === 0 ? "retrying" : "next model"}`);
          await new Promise((ok) => setTimeout(ok, 1200));
          continue;
        }
        if (res.status === 200 && !res.text) {
          // Empty reply (safety filter / token limit) — worth one more try on the same model.
          note(`${model} empty reply (finish=${res.finishReason}); ${attempt === 0 ? "retrying" : "next model"}`);
          continue;
        }
        if (res.status !== 200 || !res.text) {
          note(`${model} HTTP ${res.status} ${res.error ?? ""}`.slice(0, 220));
          break; // e.g. 404 model not available → next model
        }
        const parsedRaw = parseJsonLoose(res.text);
        const validated = validateRawLesson(parsedRaw, r.language);
        if (validated) {
          console.log(`[lesson] ${model} ok in ${Date.now() - t0}ms for "${r.topic}"`);
          return validated;
        }
        note(
          `${model} incomplete lesson (finish=${res.finishReason}, parsed=${Boolean(parsedRaw)}, segments=${parsedRaw?.segments?.length ?? 0}, words=${(parsedRaw?.segments ?? []).map((sg) => String(sg.spokenText ?? "").split(/\s+/).length).join("/")}, ${Date.now() - t0}ms)`
        );
      } catch (err) {
        note(`${model} failed: ${err instanceof Error ? err.message : String(err)}`.slice(0, 220));
        break;
      }
    }
  }
  return null;
}

const NOT_AN_ERROR = /^\s*(no (error|errors|issue|issues|change|correction)s?\b|none\b|n\/a\b|not an error|the lesson is correct|this is correct)/i;

interface VerifierVerdict {
  checkpointAnswerIndex: number;
  errors: { stage: number; problem: string; correction: string }[];
}

/** Independent examiner pass (does not see the answer key). Null if no verifier was reachable. */
async function verifyLesson(
  v: ValidatedLesson,
  r: RobustLessonRequest,
  apiKey: string,
  deadline: number,
  note: Note
): Promise<VerifierVerdict | null> {
  const prompt = buildVerifierPrompt(v, r);
  for (const model of VERIFIER_MODELS()) {
    const remaining = deadline - Date.now();
    if (remaining < 5000) {
      note("no time left for verification");
      return null;
    }
    try {
      const res = await callGemini(model, apiKey, prompt, true, Math.min(22000, remaining), VERIFIER_RESPONSE_SCHEMA, 0);
      if (res.status !== 200 || !res.text) {
        note(`verifier ${model} HTTP ${res.status}`);
        continue;
      }
      const parsed = JSON.parse(res.text.replace(/^```(?:json)?\s*|\s*```$/g, "")) as Partial<VerifierVerdict>;
      const idx = Number(parsed.checkpointAnswerIndex);
      return {
        checkpointAnswerIndex: Number.isInteger(idx) ? idx : -2,
        errors: (Array.isArray(parsed.errors) ? parsed.errors : [])
          .filter((e) => e && typeof e.problem === "string" && e.problem.trim())
          // Live tests: the examiner sometimes "reports" an error and then concludes there is none.
          .filter((e) => !NOT_AN_ERROR.test(String(e.correction ?? "")))
          .slice(0, 8)
          .map((e) => ({ stage: Number(e.stage) || 0, problem: clip(e.problem, 300), correction: clip(e.correction, 300) })),
      };
    } catch (err) {
      note(`verifier ${model} failed: ${err instanceof Error ? err.message : String(err)}`.slice(0, 200));
    }
  }
  return null;
}

/** Collects every problem the deterministic checks and the examiner found. */
function collectIssues(v: ValidatedLesson, verdict: VerifierVerdict | null): { issues: string[]; checkpointDisputed: boolean } {
  const issues = arithmeticIssues(v);
  const cpIssues = checkpointIssues(v);
  issues.push(...cpIssues);
  let checkpointDisputed = cpIssues.length > 0;
  const cp = v.segments[4].checkpoint;
  if (verdict) {
    if (cp && verdict.checkpointAnswerIndex !== cp.correctIndex) {
      checkpointDisputed = true;
      const theirs = verdict.checkpointAnswerIndex;
      issues.push(
        `Stage 5 practice question: the stated answer "${cp.options[cp.correctIndex]}" is wrong or ambiguous — an independent solve gave ${
          theirs >= 0 && theirs < cp.options.length ? `"${cp.options[theirs]}"` : "no single correct option"
        }. Re-solve it carefully and make sure exactly one option is correct.`
      );
    }
    for (const e of verdict.errors) {
      issues.push(`Stage ${e.stage}: ${e.problem} → Correction: ${e.correction}`);
    }
  }
  return { issues, checkpointDisputed };
}

/**
 * Generates a lesson and checks it before it reaches students:
 *  1. generate (schema-enforced, strictly validated, model fallback + retries)
 *  2. deterministic arithmetic check of every declared calculation (all lessons)
 *  3. independent examiner pass for rigorous lessons (Class 11–12 / JEE / NEET): re-solves the
 *     checkpoint without the answer key and lists factual/maths errors
 *  4. if anything was found: up to TWO regenerations with the corrections, each re-checked
 *     (≤ 3 examiner calls); the version with the fewest remaining issues is kept
 *  5. a checkpoint still disputed after repair is removed (with stage 5's formula) rather than
 *     shown with a wrong key
 * Returns null only if no lesson could be generated at all.
 */
export async function generateRobustLesson(
  r: RobustLessonRequest,
  apiKey: string,
  budgetMs = 80000,
  log: string[] = []
): Promise<WhiteboardLesson | null> {
  const deadline = Date.now() + budgetMs;
  const note: Note = (m) => {
    log.push(m);
    console.warn(`[lesson] ${m}`);
  };
  const quality: LessonQualityReport = {
    verified: false,
    repaired: false,
    checkpointDropped: false,
    issuesFound: [],
    issuesRemaining: [],
  };

  // Rigorous lessons always keep 30 s in reserve so the examiner can run.
  const reserve = r.rigorous ? 30000 : 0;
  let lesson = await generateValidated(r, apiKey, buildLessonPrompt(r), deadline - reserve, note);
  if (!lesson) return null;

  const check = async (l: ValidatedLesson) => {
    const verdict = r.rigorous ? await verifyLesson(l, r, apiKey, deadline, note) : null;
    if (verdict) quality.verified = true;
    return collectIssues(l, verdict);
  };

  let { issues, checkpointDisputed } = await check(lesson);
  quality.issuesFound = [...issues];
  // Keep the best version seen (fewest issues; later wins ties because it had more corrections).
  let best = { lesson, issues, checkpointDisputed };

  // Up to two repair rounds, each re-checked: ≤ 3 examiner calls in total (AGENTS.md: max 2 retries).
  for (let round = 1; round <= 2 && best.issues.length > 0; round++) {
    if (deadline - Date.now() <= reserve + 10000) {
      note(`no time for repair round ${round}`);
      break;
    }
    note(`repair round ${round}: ${best.issues.length} issue(s)`);
    const repaired = await generateValidated(r, apiKey, buildLessonPrompt(r, best.issues), deadline - reserve, note);
    if (!repaired) break;
    quality.repaired = true;
    const result = await check(repaired);
    for (const i of result.issues) if (!quality.issuesFound.includes(i)) quality.issuesFound.push(i);
    if (result.issues.length <= best.issues.length) best = { lesson: repaired, ...result };
  }
  ({ lesson, issues, checkpointDisputed } = best);

  if (r.rigorous && !quality.verified && lesson.segments[4].checkpoint) {
    // No examiner could run: an unverified JEE/NEET answer key is too risky to show.
    note("examiner unavailable; removing unverified practice question");
    checkpointDisputed = true;
  }
  if (checkpointDisputed && lesson.segments[4].checkpoint) {
    // Better no practice question than one with a wrong answer key. Stage 5's formula usually
    // belongs to that question, so it goes too.
    delete lesson.segments[4].checkpoint;
    lesson.segments[4].formulaLatex = "";
    quality.checkpointDropped = true;
    issues = issues.filter((i) => !i.startsWith("Stage 5"));
  }
  quality.issuesRemaining = issues;
  if (issues.length) note(`issues remaining after repair: ${issues.join(" || ")}`.slice(0, 600));

  return Object.assign(assembleLesson(lesson, r), { quality });
}
