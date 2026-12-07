/**
 * Live credit balance (ADR-030): the header chip shows the server balance, refreshes after
 * any action that may use credits, shows the change, and hides for unmetered accounts.
 */
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth-context", () => ({ useAuth: () => ({ token: "ba-token" }) }));

import { CreditBalanceChip } from "@/components/credits/credit-balance-chip";
import { startPracticeSession } from "@/lib/api-client";
import { notifyCreditsChanged, resetCreditBalanceForTests } from "@/lib/credit-balance";

let balances: number[];
let metered = true;
let summaryCalls = 0;

function summary(balance: number) {
  return {
    metered,
    balance,
    plan_credits: balance,
    top_up_credits: 0,
    plan_code: "student_free",
    plan_name: "Free",
    plan_paid_until: null,
    next_refill_at: null,
    next_refill_credits: 50,
    spent_today: 0,
    daily_cap: 600,
    payments_enabled: false,
  };
}

beforeEach(() => {
  resetCreditBalanceForTests();
  balances = [200];
  metered = true;
  summaryCalls = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/api/v1/billing/credits/me")) {
        const value = balances[Math.min(summaryCalls, balances.length - 1)];
        summaryCalls += 1;
        return Response.json(summary(value));
      }
      if (url.endsWith("/api/v1/practice/sessions")) {
        return Response.json({ id: "s1", questions: [] }, { status: 201 });
      }
      return Response.json({}, { status: 404 });
    })
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("CreditBalanceChip", () => {
  it("shows the balance from the server and links to the Credits page", async () => {
    render(<CreditBalanceChip />);
    expect((await screen.findByTestId("credit-chip-balance")).textContent).toBe("200");
    expect(screen.getByTestId("credit-chip").getAttribute("href")).toBe("/credits");
  });

  it("refreshes and shows the change after credits are used", async () => {
    balances = [200, 170];
    render(<CreditBalanceChip />);
    await screen.findByText("200");
    act(() => notifyCreditsChanged(0));
    await waitFor(() => expect(screen.getByTestId("credit-chip-balance").textContent).toBe("170"));
    expect(screen.getByRole("status").textContent).toBe("-30");
  });

  it("refreshes after any change request made through the API client", async () => {
    balances = [200, 197];
    render(<CreditBalanceChip />);
    await screen.findByText("200");
    await startPracticeSession("ba-token", { limit: 10 } as never);
    await waitFor(
      () => expect(screen.getByTestId("credit-chip-balance").textContent).toBe("197"),
      { timeout: 2000 }
    );
  });

  it("refreshes when the student comes back to the tab", async () => {
    balances = [200, 120];
    render(<CreditBalanceChip />);
    await screen.findByText("200");
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    await waitFor(() => expect(screen.getByTestId("credit-chip-balance").textContent).toBe("120"));
  });

  it("warns when the balance is too low for a lesson step", async () => {
    balances = [12];
    render(<CreditBalanceChip />);
    const chip = await screen.findByTestId("credit-chip");
    expect(chip.className).toContain("amber");
  });

  it("is hidden for accounts that do not use credits", async () => {
    metered = false;
    render(<CreditBalanceChip />);
    await waitFor(() => expect(summaryCalls).toBeGreaterThan(0));
    expect(screen.queryByTestId("credit-chip")).toBeNull();
  });
});
