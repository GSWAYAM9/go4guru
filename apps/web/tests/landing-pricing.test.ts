// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CREDIT_PRICES,
  CREDITS_PER_LESSON,
  FAQ_ITEMS,
  FREE_PLAN,
  PRICING_TIERS,
  TOP_UPS,
  TOP_UP_VALIDITY_DAYS,
  formatCredits,
  formatTopUpPrice,
  lessonAllowanceLabel,
} from "@/lib/landing-data";

interface Catalogue {
  rules: { top_up_validity_days: number };
  free_plan: { signup_credits: number; monthly_credits: number; includes: string[] };
  plans: Array<{
    code: string;
    name: string;
    monthly_price_inr: number;
    yearly_monthly_price_inr: number;
    monthly_price_usd: number;
    yearly_monthly_price_usd: number;
    monthly_credits: number;
    max_lessons: number;
    highlighted: boolean;
  }>;
  top_ups: Array<{ code: string; credits: number; price_inr: number; price_usd: number }>;
  credit_prices: Array<{ action: string; label: string; credits: number }>;
}

const catalogue: Catalogue = JSON.parse(
  readFileSync(
    path.resolve(__dirname, "../../api/src/modules/billing/student_plans.json"),
    "utf8"
  )
);

describe("pricing page matches the backend student plan catalogue (ADR-029)", () => {
  it("paid plans have the same prices, credits and lesson counts", () => {
    expect(
      PRICING_TIERS.map((t) => ({
        name: t.name,
        monthly_price_inr: t.monthlyInr,
        yearly_monthly_price_inr: t.yearlyMonthlyInr,
        monthly_price_usd: t.monthlyUsd,
        yearly_monthly_price_usd: t.yearlyMonthlyUsd,
        monthly_credits: t.monthlyCredits,
        max_lessons: t.maxLessons,
        highlighted: Boolean(t.highlighted),
      }))
    ).toEqual(catalogue.plans.map((plan) => {
        const rest: Partial<Catalogue["plans"][number]> = { ...plan };
        delete rest.code;
        return rest;
      }));
  });

  it("free plan, top-ups and credit prices match", () => {
    expect(FREE_PLAN.signupCredits).toBe(catalogue.free_plan.signup_credits);
    expect(FREE_PLAN.monthlyCredits).toBe(catalogue.free_plan.monthly_credits);
    expect([...FREE_PLAN.features]).toEqual(catalogue.free_plan.includes);
    expect(
      TOP_UPS.map((t) => ({ code: t.id, credits: t.credits, price_inr: t.priceInr, price_usd: t.priceUsd }))
    ).toEqual(catalogue.top_ups);
    expect(TOP_UP_VALIDITY_DAYS).toBe(catalogue.rules.top_up_validity_days);
    expect(CREDIT_PRICES.map((c) => ({ ...c }))).toEqual(
      catalogue.credit_prices.map(({ action, label, credits }) => ({ action, label, credits }))
    );
    const step = CREDIT_PRICES.find((c) => c.action === "whiteboard_lesson_step");
    expect(step && step.credits * 5).toBe(CREDITS_PER_LESSON);
  });

  it("lesson counts follow from credits and are labelled in lessons, not tutoring hours", () => {
    for (const tier of PRICING_TIERS) {
      expect(Math.floor(tier.monthlyCredits / CREDITS_PER_LESSON)).toBe(tier.maxLessons);
    }
    expect(lessonAllowanceLabel(PRICING_TIERS[0])).toBe(
      "Up to 10 whiteboard lessons a month (about 5 hours)"
    );
    expect(lessonAllowanceLabel(PRICING_TIERS[2])).toBe(
      "Up to 24 whiteboard lessons a month (about 12 hours)"
    );
    expect(FREE_PLAN.signupCredits).toBeGreaterThanOrEqual(CREDITS_PER_LESSON);
  });

  it("formats credits and top-up prices", () => {
    expect(formatCredits(1500)).toBe("1,500 credits");
    expect(formatTopUpPrice(TOP_UPS[0], "INR")).toBe("₹299");
    expect(formatTopUpPrice(TOP_UPS[1], "USD")).toBe("$10");
  });

  it("FAQ explains credits and rollover", () => {
    const faq = FAQ_ITEMS.find((f) => f.id === "how-credits-work");
    expect(faq?.answer).toContain("150 credits");
    expect(faq?.answer).toContain("do not roll over");
  });
});
