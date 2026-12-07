import { NextResponse } from "next/server";
import type { SignedInSession } from "@/lib/require-session";

/**
 * Server-side credit metering for the web app's AI routes (ADR-030).
 *
 * The ledger lives in the API's billing module. These helpers call it with the signed-in
 * student's own session token, so they can only ever check or spend that student's credits.
 * Pattern: `checkCredits` before the AI call (refuse with 402/429), then `chargeCredits` once
 * the work succeeded (failed AI calls are never charged).
 *
 * Fails closed: if the credit service cannot be reached, the AI route is refused (503).
 * Metering can only be switched off explicitly with CREDITS_METERING=off (local development).
 */

export type CreditAction =
  | "whiteboard_lesson_step"
  | "voice_doubt"
  | "hard_doubt"
  | "mock_test"
  | "photo_doubt"
  | "chat_message"
  | "practice_set"
  | "read_aloud";

export interface CreditCheckResult {
  metered: boolean;
  allowed: boolean;
  cost: number;
  balance: number;
  reason: string | null;
}

const LESSON_SESSION_ID = /^wb-[a-z0-9-]{4,48}$/;

export function isValidLessonSessionId(value: unknown): value is string {
  return typeof value === "string" && LESSON_SESSION_ID.test(value);
}

export function lessonStepRef(lessonSessionId: string, stepIndex: number): string {
  return `lesson:${lessonSessionId}:${stepIndex}`;
}

function meteringDisabled(): boolean {
  return process.env.CREDITS_METERING?.trim().toLowerCase() === "off";
}

function apiOrigin(): string | null {
  const origin = process.env.API_ORIGIN?.trim().replace(/\/+$/, "");
  return origin ? origin : null;
}

class CreditServiceError extends Error {}

async function callBilling<T>(
  session: SignedInSession,
  path: string,
  body: Record<string, unknown>
): Promise<T> {
  const origin = apiOrigin();
  if (!origin) throw new CreditServiceError("API_ORIGIN is not configured.");
  const token = session.session?.token;
  if (!token) throw new CreditServiceError("Session has no token.");
  let response: Response;
  try {
    response = await fetch(`${origin}/api/v1/billing/credits/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new CreditServiceError("Credit service unreachable.");
  }
  if (!response.ok) {
    throw new CreditServiceError(`Credit service replied ${response.status}.`);
  }
  return (await response.json()) as T;
}

const UNMETERED: CreditCheckResult = {
  metered: false,
  allowed: true,
  cost: 0,
  balance: 0,
  reason: null,
};

/**
 * Returns `null` when the action may go ahead, or the response the route must return.
 */
export async function checkCredits(
  session: SignedInSession,
  action: CreditAction,
  ref?: string
): Promise<{ result: CreditCheckResult; denied: NextResponse | null }> {
  if (meteringDisabled()) return { result: UNMETERED, denied: null };
  let result: CreditCheckResult;
  try {
    result = await callBilling<CreditCheckResult>(session, "check", ref ? { action, ref } : { action });
  } catch (error) {
    console.error("[credits] check failed:", (error as Error).message);
    return {
      result: UNMETERED,
      denied: NextResponse.json(
        {
          error: "We could not check your credits just now. Please try again in a moment.",
          code: "CREDITS_UNAVAILABLE",
        },
        { status: 503, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }
  if (result.allowed) return { result, denied: null };
  return { result, denied: creditDeniedResponse(result) };
}

export function creditDeniedResponse(result: CreditCheckResult): NextResponse {
  const reason = result.reason ?? "INSUFFICIENT_CREDITS";
  const status = reason === "INSUFFICIENT_CREDITS" ? 402 : 429;
  const error =
    reason === "INSUFFICIENT_CREDITS"
      ? `You need ${result.cost} credits for this and have ${result.balance}. Buy a top-up or upgrade your plan on the Credits page.`
      : reason === "DAILY_CAP_REACHED"
        ? "You have reached today's credit limit. It resets at midnight (IST)."
        : "This item has been replayed too many times.";
  return NextResponse.json(
    { error, code: reason, cost: result.cost, balance: result.balance },
    { status, headers: { "Cache-Control": "no-store" } }
  );
}

/**
 * Charge after the work succeeded. Never throws: the student already has the result, so a
 * failed charge is logged rather than turned into an error for them.
 */
export async function chargeCredits(
  session: SignedInSession,
  action: CreditAction,
  ref: string
): Promise<{ charged: number; balance: number } | null> {
  if (meteringDisabled()) return null;
  try {
    return await callBilling<{ charged: number; balance: number }>(session, "charge", {
      action,
      ref,
    });
  } catch (error) {
    console.error("[credits] charge failed:", action, (error as Error).message);
    return null;
  }
}
