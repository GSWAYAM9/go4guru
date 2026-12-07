/**
 * Client helper: turn a credit refusal from an AI route into the message to show (ADR-030).
 * Returns null for any other response, so callers keep their normal handling.
 */
const CREDIT_CODES = new Set([
  "INSUFFICIENT_CREDITS",
  "DAILY_CAP_REACHED",
  "REPEAT_LIMIT",
  "CREDITS_UNAVAILABLE",
]);

export async function readCreditRefusal(resp: Response): Promise<string | null> {
  if (resp.status !== 402 && resp.status !== 429 && resp.status !== 503) return null;
  const data = (await resp
    .clone()
    .json()
    .catch(() => null)) as { code?: string; error?: string } | null;
  if (!data?.code || !CREDIT_CODES.has(data.code)) return null;
  return data.error || "You don't have enough credits for this.";
}
