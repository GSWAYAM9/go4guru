import type { LearningEventOut } from "@go4guru/contracts";
import { describe, expect, it } from "vitest";
import { describeLearningEvent } from "@/lib/progress-helpers";

function ev(partial: Partial<LearningEventOut>): LearningEventOut {
  return {
    id: "e1",
    event_type: "learning.question_attempted",
    concept_id: null,
    entity_id: null,
    metrics_jsonb: {},
    occurred_at: "2026-12-05T10:00:00Z",
    ...partial,
  };
}

describe("describeLearningEvent", () => {
  it("describes a correct practice answer with its chapter", () => {
    const d = describeLearningEvent(
      ev({
        metrics_jsonb: { is_correct: true, hints_used_count: 0 },
        concept_title: "Ray Optics and Optical Instruments",
        subject_name: "Physics",
      })
    );
    expect(d).toEqual({
      label: "Practice: correct",
      detail: "Ray Optics and Optical Instruments (Physics)",
      tone: "success",
    });
  });

  it("describes a wrong practice answer and hint use without a chapter", () => {
    const d = describeLearningEvent(
      ev({ metrics_jsonb: { is_correct: false, hints_used_count: 2 } })
    );
    expect(d.label).toBe("Practice: incorrect");
    expect(d.detail).toBe("Practice question · 2 hints used");
    expect(d.tone).toBe("danger");
  });

  it("summarises a submitted test instead of showing raw JSON", () => {
    const d = describeLearningEvent(
      ev({
        event_type: "assessment.attempt_submitted",
        metrics_jsonb: {
          raw_score: 10,
          max_score: 20,
          accuracy_pct: 60,
          correct_count: 3,
          wrong_count: 2,
          attempt_id: "3afd1c48",
        },
      })
    );
    expect(d.label).toBe("Test submitted");
    expect(d.detail).toBe("Score 10 / 20 · 60% accuracy · 3 right, 2 wrong");
    expect(d.detail).not.toContain("{");
  });

  it("falls back to a readable label for unknown event types", () => {
    const d = describeLearningEvent(ev({ event_type: "revision.card_reviewed" }));
    expect(d.label).toBe("Revision Card Reviewed");
    expect(d.tone).toBe("neutral");
  });
});
