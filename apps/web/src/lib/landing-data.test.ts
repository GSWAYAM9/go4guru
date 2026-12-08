import test from "node:test";
import assert from "node:assert/strict";
import {
  AUDIENCES,
  COVERAGE,
  EXAM_TRACKS,
  FAQ_ITEMS,
  PRICING_TIERS,
  TOOL_CARDS,
  TOTAL_CHAPTERS,
  computeYearlySavingsPercent,
  formatAlternatePriceNote,
  formatPlanPrice,
} from "./landing-data";

test("formats USD and INR plan prices for monthly and yearly billing", () => {
  const scholar = PRICING_TIERS.find((t) => t.id === "scholar");
  assert.ok(scholar);
  assert.equal(formatPlanPrice(scholar, "USD", "monthly"), "$35");
  assert.equal(formatPlanPrice(scholar, "USD", "yearly"), "$29");
  assert.equal(formatPlanPrice(scholar, "INR", "monthly"), "₹1,599");
  assert.equal(formatPlanPrice(scholar, "INR", "yearly"), "₹1,599");
});

test("computes positive annual savings percentage across all tiers and currencies", () => {
  for (const tier of PRICING_TIERS) {
    const usdSavings = computeYearlySavingsPercent(tier, "USD");
    const inrSavings = computeYearlySavingsPercent(tier, "INR");
    assert.ok(usdSavings > 0 && usdSavings < 50);
    assert.ok(inrSavings > 0 && inrSavings < 50);
  }
});

test("builds accurate alternate billing cadence notes", () => {
  const starter = PRICING_TIERS[0];
  assert.equal(
    formatAlternatePriceNote(starter, "USD", "monthly"),
    "$15/month if paid for a year"
  );
  assert.equal(
    formatAlternatePriceNote(starter, "USD", "yearly"),
    "$180 charged once a year"
  );
});

test("home page sections have valid routes and coverage adds up", () => {
  assert.equal(TOTAL_CHAPTERS, 315);
  assert.equal(COVERAGE.length, 6);
  for (const item of [...TOOL_CARDS, ...EXAM_TRACKS, ...AUDIENCES]) {
    assert.ok(item.href.startsWith("/"), `Invalid route: ${item.href}`);
  }
  assert.equal(EXAM_TRACKS.length, 5);
  assert.ok(FAQ_ITEMS.length >= 5);
});
