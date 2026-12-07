import type { CreditTransaction } from "@/lib/api-client";
import { CREDIT_PRICES } from "@/lib/landing-data";

const GRANT_LABELS: Record<string, string> = {
  free_signup: "Welcome credits",
  free_monthly: "Free monthly credits",
  plan: "Plan credits",
  topup: "Top-up",
  grant: "Credits added",
};

const ACTION_LABELS: Record<string, string> = {
  whiteboard_lesson_step: "Whiteboard lesson step",
  voice_doubt: "Spoken doubt",
  hard_doubt: "Step-by-step doubt",
  mock_test: "Mock test",
  photo_doubt: "Homework / photo doubt",
  chat_message: "Tutor chat message",
  practice_set: "Practice set",
  read_aloud: "Read-aloud audio",
};

/** A short, human label for one line of the credit history. */
export function describeCreditEntry(entry: CreditTransaction): string {
  if (entry.kind === "grant") return GRANT_LABELS[entry.action] ?? "Credits added";
  const label =
    ACTION_LABELS[entry.action] ??
    CREDIT_PRICES.find((p) => p.action === entry.action)?.label ??
    "Used";
  const replays = entry.uses > 1 ? ` (replayed ${entry.uses - 1}×, free)` : "";
  return `${label}${replays}`;
}

export interface RazorpayPayment {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill?: { email?: string; name?: string };
  theme?: { color?: string };
  handler: (payment: RazorpayPayment) => void | Promise<void>;
  modal?: { ondismiss?: () => void };
}

export interface RazorpayInstance {
  open: () => void;
  on: (event: "payment.failed", cb: (response: unknown) => void) => void;
}

export type RazorpayConstructor = new (options: RazorpayOptions) => RazorpayInstance;

const CHECKOUT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
let checkoutPromise: Promise<RazorpayConstructor> | null = null;

/** Load Razorpay's hosted Checkout script once (card/UPI details never touch our servers). */
export function loadRazorpayCheckout(): Promise<RazorpayConstructor> {
  const w = window as unknown as { Razorpay?: RazorpayConstructor };
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  if (!checkoutPromise) {
    checkoutPromise = new Promise<RazorpayConstructor>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = CHECKOUT_SRC;
      script.async = true;
      script.onload = () => {
        if (w.Razorpay) resolve(w.Razorpay);
        else reject(new Error("Razorpay Checkout did not load."));
      };
      script.onerror = () => {
        checkoutPromise = null;
        reject(new Error("Razorpay Checkout could not be loaded."));
      };
      document.head.appendChild(script);
    });
  }
  return checkoutPromise;
}
