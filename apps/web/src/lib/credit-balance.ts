"use client";

import { useEffect, useSyncExternalStore } from "react";
import { getMyCredits, type CreditSummary } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";

/**
 * One shared, live credit balance for the whole app (ADR-030).
 *
 * Every place that shows the balance reads this store, so they always agree. It refreshes:
 * - when a page first needs it;
 * - shortly after any action that can use credits (`notifyCreditsChanged`), which the API
 *   client calls after every successful change request and the whiteboard calls after each
 *   lesson step, doubt or refusal;
 * - when the student returns to the tab, and once a minute while the tab is visible.
 * The server is always the source of truth: the store never subtracts credits itself.
 */

type Listener = () => void;

let summary: CreditSummary | null = null;
let currentToken: string | null = null;
let inFlight: Promise<void> | null = null;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): CreditSummary | null {
  return summary;
}

function getServerSnapshot(): CreditSummary | null {
  return null;
}

export async function refreshCreditBalance(): Promise<void> {
  const token = currentToken;
  if (!token) return;
  if (inFlight) return inFlight;
  inFlight = getMyCredits(token)
    .then((next) => {
      if (token === currentToken) {
        summary = next;
        emit();
      }
    })
    .catch(() => {
      // Keep showing the last known balance; the next refresh tries again.
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

/** Call after anything that may have used or added credits. Bursts are merged. */
export function notifyCreditsChanged(delayMs = 400): void {
  if (typeof window === "undefined") return;
  if (pendingTimer) clearTimeout(pendingTimer);
  pendingTimer = setTimeout(() => {
    pendingTimer = null;
    void refreshCreditBalance();
  }, delayMs);
}

/** Use a summary the server just returned (e.g. after a purchase) without another request. */
export function setCreditSummary(next: CreditSummary): void {
  summary = next;
  emit();
}

/** Event the API client fires after successful change requests (see api-client.ts). */
export const CREDITS_CHANGED_EVENT = "go4guru:credits-changed";

let eventListenerInstalled = false;
function installEventListener() {
  if (eventListenerInstalled || typeof window === "undefined") return;
  eventListenerInstalled = true;
  window.addEventListener(CREDITS_CHANGED_EVENT, () => notifyCreditsChanged());
}

const POLL_MS = 60_000;

/** The signed-in student's live balance, or null while loading / when not signed in. */
export function useCreditBalance(): CreditSummary | null {
  const { token } = useAuth();

  useEffect(() => {
    installEventListener();
    if (token !== currentToken) {
      currentToken = token;
      summary = null;
      emit();
    }
    if (!token) return;
    void refreshCreditBalance();

    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshCreditBalance();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refreshCreditBalance();
    }, POLL_MS);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      clearInterval(timer);
    };
  }, [token]);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Test helper: forget everything between tests. */
export function resetCreditBalanceForTests(): void {
  summary = null;
  currentToken = null;
  inFlight = null;
  if (pendingTimer) clearTimeout(pendingTimer);
  pendingTimer = null;
  listeners.clear();
}
