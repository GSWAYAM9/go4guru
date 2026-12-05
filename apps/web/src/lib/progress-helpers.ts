import type { LearningEventOut } from "@go4guru/contracts";

export type EventTone = "success" | "danger" | "info" | "neutral";

export interface EventDescription {
  label: string;
  detail: string;
  tone: EventTone;
}

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function fmt(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

/** Plain-language description of a learning event for the analytics feed. */
export function describeLearningEvent(ev: LearningEventOut): EventDescription {
  const m = ev.metrics_jsonb ?? {};
  const where = ev.concept_title
    ? `${ev.concept_title}${ev.subject_name ? ` (${ev.subject_name})` : ""}`
    : null;

  if (ev.event_type === "learning.question_attempted") {
    const correct = m.is_correct === true;
    const hints = num(m.hints_used_count) ?? 0;
    const parts = [where ?? "Practice question"];
    if (hints > 0) parts.push(`${hints} hint${hints === 1 ? "" : "s"} used`);
    return {
      label: correct ? "Practice: correct" : "Practice: incorrect",
      detail: parts.join(" · "),
      tone: correct ? "success" : "danger",
    };
  }

  if (ev.event_type === "assessment.attempt_submitted") {
    const raw = num(m.raw_score);
    const max = num(m.max_score);
    const acc = num(m.accuracy_pct);
    const right = num(m.correct_count);
    const wrong = num(m.wrong_count);
    const parts: string[] = [];
    if (raw !== null && max !== null) parts.push(`Score ${fmt(raw)} / ${fmt(max)}`);
    if (acc !== null) parts.push(`${fmt(acc)}% accuracy`);
    if (right !== null || wrong !== null) {
      parts.push(`${right ?? 0} right, ${wrong ?? 0} wrong`);
    }
    if (where) parts.push(where);
    return {
      label: "Test submitted",
      detail: parts.length ? parts.join(" · ") : "Assessment submitted",
      tone: "info",
    };
  }

  const readable = ev.event_type
    .replace(/[._]/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return { label: readable, detail: where ?? "", tone: "neutral" };
}
