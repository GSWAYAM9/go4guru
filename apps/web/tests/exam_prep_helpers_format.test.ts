import { describe, expect, it } from "vitest";
import { formatAnswerPayload } from "@/lib/exam-prep-helpers";

describe("formatAnswerPayload (assessment result review)", () => {
  it("shows chosen and correct options as plain text, never raw JSON", () => {
    expect(formatAnswerPayload({ selected_key: "a" })).toBe("Option A");
    expect(formatAnswerPayload({ correct_key: "B" })).toBe("Option B");
    expect(formatAnswerPayload({})).toBe("Unattempted");
    expect(formatAnswerPayload(null)).toBe("Unattempted");
  });
});
