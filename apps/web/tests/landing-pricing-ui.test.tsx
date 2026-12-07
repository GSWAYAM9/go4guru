/** Pricing section shows credits, lesson counts, top-ups and credit prices (ADR-029). */
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PricingSection } from "@/components/landing/interactive-sections";

afterEach(cleanup);

describe("PricingSection", () => {
  it("shows credits and lessons instead of tutoring hours", () => {
    render(<PricingSection />);
    expect(screen.getByText("200 credits at sign-up, then 50 credits a month")).toBeTruthy();
    expect(screen.getByText("1,500 credits a month")).toBeTruthy();
    expect(screen.getByText("2,400 credits a month")).toBeTruthy();
    expect(screen.getByText("3,600 credits a month")).toBeTruthy();
    expect(
      screen.getByText("Up to 16 whiteboard lessons a month (about 8 hours)")
    ).toBeTruthy();
    expect(screen.queryByText(/hours of tutoring/i)).toBeNull();
    expect(screen.getByText("Most popular")).toBeTruthy();
  });

  it("lists credit prices and switches top-up prices with currency", () => {
    render(<PricingSection />);
    const table = screen.getByRole("table");
    expect(within(table).getByText("Whiteboard lesson step (5 per lesson)")).toBeTruthy();
    expect(within(table).getByText("30")).toBeTruthy();

    expect(screen.getByText("$4")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "India · INR (₹)" }));
    expect(screen.getByText("₹299")).toBeTruthy();
    expect(screen.getByText("₹799")).toBeTruthy();
    expect(screen.getByText("₹1,899")).toBeTruthy();
  });
});
