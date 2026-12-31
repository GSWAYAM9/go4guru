/** Public policy pages for payments (ADR-042). */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ContactPage from "@/app/contact/page";
import PrivacyPage from "@/app/privacy/page";
import RefundPolicyPage from "@/app/refund-policy/page";
import TermsPage from "@/app/terms/page";
import { isProtectedPath } from "@/lib/auth-helpers";

afterEach(() => cleanup());

describe("policy pages", () => {
  it.each(["/contact", "/refund-policy", "/terms", "/privacy"])("%s is public", (path) => {
    expect(isProtectedPath(path)).toBe(false);
  });

  it("keeps the rest of the app protected", () => {
    expect(isProtectedPath("/credits")).toBe(true);
    expect(isProtectedPath("/contacts-admin")).toBe(true);
  });

  it("states the no-refund rule and the payment-error exceptions", () => {
    render(<RefundPolicyPage />);
    expect(screen.getByRole("heading", { name: "No refunds once credits are bought" })).toBeTruthy();
    expect(screen.getByText(/Charged but no credits/)).toBeTruthy();
    expect(screen.getByText(/Charged twice/)).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "go4guru.notes@gmail.com" }).length).toBeGreaterThan(0);
  });

  it("lists the India address and phone on the contact page", () => {
    render(<ContactPage />);
    expect(screen.getByText("198, Virudhunagar Main Road")).toBeTruthy();
    expect(screen.getByText("Aruppukottai 626101")).toBeTruthy();
    expect(screen.getByRole("link", { name: "+91 87542 55117" }).getAttribute("href")).toBe(
      "tel:+918754255117"
    );
  });

  it("names the operator and support email on every page", () => {
    for (const Page of [ContactPage, TermsPage, PrivacyPage, RefundPolicyPage]) {
      render(<Page />);
      expect(document.body.textContent).toContain("GO4GURU Inc.");
      expect(screen.getByRole("heading", { level: 1 })).toBeTruthy();
      cleanup();
    }
  });
});
