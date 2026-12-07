"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useCreditBalance } from "@/lib/credit-balance";

/** Credits for one whiteboard lesson step: below this the student cannot start a step. */
const LOW_BALANCE = 30;

/**
 * Live credit balance shown in page headers (ADR-030). Links to the Credits page, turns amber
 * when low and red at zero, and briefly shows how many credits the last action used.
 * Hidden for accounts that do not use credits (institution, staff and parent accounts).
 */
export function CreditBalanceChip({ className = "" }: { className?: string }) {
  const credits = useCreditBalance();
  const previous = useRef<number | null>(null);
  const [delta, setDelta] = useState<number | null>(null);

  useEffect(() => {
    if (!credits?.metered) return;
    const before = previous.current;
    previous.current = credits.balance;
    if (before === null || before === credits.balance) return;
    setDelta(credits.balance - before);
    const timer = setTimeout(() => setDelta(null), 4000);
    return () => clearTimeout(timer);
  }, [credits?.metered, credits?.balance]);

  if (!credits?.metered) return null;

  const balance = credits.balance;
  const tone =
    balance <= 0
      ? "border-rose-300 bg-rose-50 text-rose-800"
      : balance < LOW_BALANCE
        ? "border-amber-300 bg-amber-50 text-amber-900"
        : "border-slate-200 bg-white text-[#0B104A]";

  return (
    <Link
      href="/credits"
      data-testid="credit-chip"
      aria-label={`${balance.toLocaleString("en-IN")} credits left. Open Credits & Plan.`}
      title="Credits left — open Credits & Plan"
      className={`relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold tabular-nums transition-colors hover:bg-slate-50 ${tone} ${className}`}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.9">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M9.5 9.5c.4-1 1.4-1.6 2.5-1.6 1.5 0 2.6.9 2.6 2.1 0 2.6-5 1.6-5 4.1 0 1.2 1.1 2 2.6 2 1.1 0 2-.5 2.5-1.4M12 6.5v1.4M12 16.1v1.4" />
      </svg>
      <span data-testid="credit-chip-balance">{balance.toLocaleString("en-IN")}</span>
      <span className="hidden text-xs font-medium opacity-75 sm:inline">credits</span>
      {delta !== null ? (
        <span
          role="status"
          className={`absolute -bottom-6 right-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-bold shadow-sm ${
            delta < 0 ? "bg-slate-900 text-white" : "bg-emerald-600 text-white"
          }`}
        >
          {delta > 0 ? `+${delta}` : delta}
        </span>
      ) : null}
    </Link>
  );
}
