/** Credits page (ADR-030): balance, plans, top-ups, history and the Razorpay checkout flow. */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    token: "ba-token",
    user: { email: "asha@example.com", display_name: "Asha" },
    initializing: false,
  }),
}));

import { CreditsStudio } from "@/components/credits/credits-studio";
import { resetCreditBalanceForTests } from "@/lib/credit-balance";

const SUMMARY = {
  metered: true,
  balance: 170,
  plan_credits: 170,
  top_up_credits: 0,
  plan_code: "student_free",
  plan_name: "Free",
  plan_paid_until: null,
  next_refill_at: "2027-01-06T10:00:00Z",
  next_refill_credits: 50,
  spent_today: 30,
  daily_cap: 600,
  payments_enabled: true,
};

type Call = { path: string; method: string; body: unknown };
let calls: Call[] = [];
let summary: Record<string, unknown>;

beforeEach(() => {
  resetCreditBalanceForTests();
  calls = [];
  summary = { ...SUMMARY };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = new URL(String(input), "http://localhost");
      const body = init?.body ? JSON.parse(String(init.body)) : null;
      calls.push({ path: url.pathname, method: init?.method ?? "GET", body });
      const json = (data: unknown, status = 200) =>
        new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
      if (url.pathname === "/api/v1/billing/credits/me") return json(summary);
      if (url.pathname === "/api/v1/billing/credits/history") {
        return json([
          { id: "t2", kind: "charge", action: "whiteboard_lesson_step", credits: -30, shortfall: 0, uses: 3, created_at: "2026-12-07T09:00:00Z" },
          { id: "t1", kind: "grant", action: "free_signup", credits: 200, shortfall: 0, uses: 1, created_at: "2026-12-07T08:00:00Z" },
        ]);
      }
      if (url.pathname === "/api/v1/billing/checkout/orders") {
        return json(
          {
            order_id: "order_X1",
            key_id: "rzp_test_key",
            amount_paise: 29900,
            currency: "INR",
            product_code: body.product_code,
            billing_cycle: body.billing_cycle,
            description: "500 credit top-up",
          },
          201
        );
      }
      if (url.pathname === "/api/v1/billing/checkout/verify") {
        // Like the real server: the purchase is recorded, so later reads show it too.
        summary = { ...summary, balance: 670, top_up_credits: 500 };
        return json(summary);
      }
      return json({}, 404);
    })
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (window as unknown as { Razorpay?: unknown }).Razorpay;
});

describe("CreditsStudio", () => {
  it("shows the balance, plan, refill and history", async () => {
    render(<CreditsStudio />);
    expect((await screen.findByTestId("credit-balance")).textContent).toBe("170");
    expect(screen.getByText("Free plan")).toBeTruthy();
    expect(screen.getByText("50 credits")).toBeTruthy();
    expect(screen.getByText("Welcome credits")).toBeTruthy();
    expect(screen.getByText("Whiteboard lesson step (replayed 2×, free)")).toBeTruthy();
    expect(screen.getByText(/Used today: 30 of 600 credits/)).toBeTruthy();
    // The summary (which records the welcome credits on a first visit) loads before history.
    const order = calls.map((c) => c.path);
    expect(order.indexOf("/api/v1/billing/credits/me")).toBeLessThan(
      order.indexOf("/api/v1/billing/credits/history")
    );
  });

  it("disables buying when payments are not configured", async () => {
    summary = { ...SUMMARY, payments_enabled: false };
    render(<CreditsStudio />);
    await screen.findByText(/Online payment is not available yet/);
    for (const button of screen.getAllByRole("button", { name: /Get |credits for ₹/ })) {
      expect((button as HTMLButtonElement).disabled).toBe(true);
    }
  });

  it("buys a top-up through Razorpay Checkout and shows the new balance", async () => {
    let options: Record<string, unknown> | null = null;
    class FakeRazorpay {
      constructor(opts: Record<string, unknown>) {
        options = opts;
      }
      on() {}
      open() {
        void (options!.handler as (p: unknown) => Promise<void>)({
          razorpay_order_id: "order_X1",
          razorpay_payment_id: "pay_X1",
          razorpay_signature: "sig",
        });
      }
    }
    (window as unknown as { Razorpay: unknown }).Razorpay = FakeRazorpay;

    render(<CreditsStudio />);
    fireEvent.click(await screen.findByRole("button", { name: "500 credits for ₹299" }));

    await screen.findByText(/Payment received\. 500 credits is now on your account\./);
    expect(screen.getByTestId("credit-balance").textContent).toBe("670");
    const order = calls.find((c) => c.path === "/api/v1/billing/checkout/orders");
    expect(order?.body).toEqual({ product_code: "topup_500", billing_cycle: null });
    expect(options!.key).toBe("rzp_test_key");
    expect(options!.order_id).toBe("order_X1");
    const verify = calls.find((c) => c.path === "/api/v1/billing/checkout/verify");
    expect(verify?.body).toEqual({
      razorpay_order_id: "order_X1",
      razorpay_payment_id: "pay_X1",
      razorpay_signature: "sig",
    });
  });

  it("orders the yearly plan when yearly billing is chosen", async () => {
    (window as unknown as { Razorpay: unknown }).Razorpay = class {
      on() {}
      open() {}
    };
    render(<CreditsStudio />);
    fireEvent.click(await screen.findByRole("button", { name: "Pay for a year" }));
    expect(await screen.findByText("₹16,188")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Get Scholar" }));
    await waitFor(() =>
      expect(calls.find((c) => c.path === "/api/v1/billing/checkout/orders")?.body).toEqual({
        product_code: "student_scholar",
        billing_cycle: "yearly",
      })
    );
  });

  it("explains that institution and staff accounts do not use credits", async () => {
    summary = { ...SUMMARY, metered: false };
    render(<CreditsStudio />);
    await screen.findByText("Your account does not use credits");
    expect(screen.queryByTestId("credit-balance")).toBeNull();
  });
});
