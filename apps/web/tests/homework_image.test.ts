import { describe, expect, it } from "vitest";
import {
  HOMEWORK_UPLOAD_BUDGET_BYTES,
  prepareHomeworkUpload,
  scaledDimensions,
  shouldShrinkImage,
  uploadBudgetError,
} from "@/lib/homework-image";

describe("homework photo preparation", () => {
  it("shrinks only large photos, never PDFs", () => {
    expect(shouldShrinkImage("image/jpeg", 4_000_000)).toBe(true);
    expect(shouldShrinkImage("image/png", 2_000_000)).toBe(true);
    expect(shouldShrinkImage("image/jpeg", 300_000)).toBe(false);
    expect(shouldShrinkImage("application/pdf", 4_000_000)).toBe(false);
  });

  it("caps the longest side and keeps the aspect ratio", () => {
    expect(scaledDimensions(4000, 3000)).toEqual({ width: 2000, height: 1500 });
    expect(scaledDimensions(3024, 4032)).toEqual({ width: 1500, height: 2000 });
    expect(scaledDimensions(1200, 900)).toEqual({ width: 1200, height: 900 });
  });

  it("explains when an upload is over the hosted request limit", () => {
    expect(uploadBudgetError([{ size: 1_000_000 }, { size: 1_000_000 }])).toBeNull();
    const msg = uploadBudgetError([{ size: HOMEWORK_UPLOAD_BUDGET_BYTES + 1 }]);
    expect(msg).toMatch(/fewer pages/);
  });

  it("passes a large PDF through unchanged and reports the size problem", async () => {
    const pdf = new File([new Uint8Array(HOMEWORK_UPLOAD_BUDGET_BYTES + 10)], "ws.pdf", {
      type: "application/pdf",
    });
    const res = await prepareHomeworkUpload([pdf]);
    expect(res.files[0]).toBe(pdf);
    expect(res.error).not.toBeNull();
  });
});
