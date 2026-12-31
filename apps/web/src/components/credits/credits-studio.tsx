"use client";

import { EmptyState, ErrorBanner, LoadingCard } from "@go4guru/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ApiClientError,
  createCheckoutOrder,
  getMyCreditHistory,
  getMyCredits,
  verifyCheckoutPayment,
  type CheckoutOrder,
  type CreditSummary,
  type CreditTransaction,
} from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import {
  CREDIT_PRICES,
  CREDITS_PER_LESSON,
  PRICING_TIERS,
  TOP_UPS,
  TOP_UP_VALIDITY_DAYS,
  formatCredits,
  lessonAllowanceLabel,
} from "@/lib/landing-data";
import { setCreditSummary, useCreditBalance } from "@/lib/credit-balance";
import { describeCreditEntry, loadRazorpayCheckout } from "@/lib/credits-ui";

type Cycle = "monthly" | "yearly";

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatInr(rupees: number): string {
  return `₹${rupees.toLocaleString("en-IN")}`;
}

export function CreditsStudio() {
  const router = useRouter();
  const { token, user, initializing } = useAuth();
  const [summary, setSummary] = useState<CreditSummary | null>(null);
  const [history, setHistory] = useState<CreditTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyProduct, setBusyProduct] = useState<string | null>(null);
  const [cycle, setCycle] = useState<Cycle>("monthly");

  const load = useCallback(async (authToken: string) => {
    // Summary first: on a student's first visit it creates the account and records the
    // welcome credits, which the history must then include.
    const s = await getMyCredits(authToken);
    const h = await getMyCreditHistory(authToken, 30);
    setSummary(s);
    setHistory(h);
  }, []);

  useEffect(() => {
    if (initializing) return;
    if (!token) {
      router.push("/login");
      return;
    }
    let cancelled = false;
    setLoading(true);
    load(token)
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiClientError ? err.message : "Could not load your credits.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initializing, token, router, load]);

  // Follow the shared live balance: when it changes, reload this page's details too.
  const liveCredits = useCreditBalance();
  const liveBalance = liveCredits?.balance;
  useEffect(() => {
    if (!token || liveBalance === undefined || !summary || liveBalance === summary.balance) return;
    void load(token).catch(() => undefined);
    // Only the live balance should trigger this; the page summary is what it updates.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveBalance]);

  async function buy(productCode: string, billingCycle: Cycle | null, label: string) {
    if (!token) return;
    setError(null);
    setNotice(null);
    setBusyProduct(productCode);
    let order: CheckoutOrder;
    try {
      order = await createCheckoutOrder(token, productCode, billingCycle);
    } catch (err) {
      setBusyProduct(null);
      setError(err instanceof ApiClientError ? err.message : "Could not start the payment.");
      return;
    }
    try {
      const Razorpay = await loadRazorpayCheckout();
      const checkout = new Razorpay({
        key: order.key_id,
        order_id: order.order_id,
        amount: order.amount_paise,
        currency: order.currency,
        name: "Nilaa AI",
        description: order.description,
        prefill: { email: user?.email ?? undefined, name: user?.display_name ?? undefined },
        theme: { color: "#0A48CD" },
        handler: async (payment) => {
          try {
            const updated = await verifyCheckoutPayment(token, payment);
            setSummary(updated);
            setCreditSummary(updated);
            setHistory(await getMyCreditHistory(token, 30));
            setNotice(`Payment received. ${label} is now on your account.`);
          } catch (err) {
            setError(
              err instanceof ApiClientError
                ? err.message
                : "Your payment went through but we could not confirm it yet. Refresh this page in a minute."
            );
          } finally {
            setBusyProduct(null);
          }
        },
        modal: { ondismiss: () => setBusyProduct(null) },
      });
      checkout.on("payment.failed", () => {
        setError("The payment did not go through. No money was taken for this attempt.");
        setBusyProduct(null);
      });
      checkout.open();
    } catch {
      setBusyProduct(null);
      setError("Could not open the payment window. Check your connection and try again.");
    }
  }

  const paymentsEnabled = Boolean(summary?.payments_enabled);
  const currentPlan = summary?.plan_code ?? null;

  return (
    <main id="main-content" className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <header className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-bold text-slate-900">Credits &amp; plan</h1>
        <p className="mt-1 text-sm text-slate-600">
          Lessons, doubts, practice and mock tests use credits. A full 30-minute whiteboard
          lesson uses {CREDITS_PER_LESSON} credits.
        </p>
      </header>

      {error ? <ErrorBanner title="Something went wrong" message={error} /> : null}
      {notice ? (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          {notice}
        </p>
      ) : null}
      {loading ? <LoadingCard message="Loading your credits..." /> : null}

      {!loading && summary && !summary.metered ? (
        <EmptyState
          title="Your account does not use credits"
          description="Credits apply to individual student accounts. School, teacher and parent accounts are covered by their institution."
        />
      ) : null}

      {!loading && summary?.metered ? (
        <>
          <section aria-labelledby="balance-heading" className="grid gap-4 sm:grid-cols-3">
            <h2 id="balance-heading" className="sr-only">
              Your balance
            </h2>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Credits left
              </p>
              <p
                className="mt-1 text-4xl font-extrabold text-[#0A48CD] tabular-nums"
                data-testid="credit-balance"
              >
                {summary.balance.toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-600 tabular-nums">
                {summary.plan_credits.toLocaleString("en-IN")} plan ·{" "}
                {summary.top_up_credits.toLocaleString("en-IN")} top-up
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Plan</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">{summary.plan_name}</p>
              <p className="mt-1 text-xs text-slate-600">
                {summary.plan_paid_until
                  ? `Paid until ${formatDate(summary.plan_paid_until)}`
                  : "Free plan"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Next refill
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">
                {formatCredits(summary.next_refill_credits)}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                On {formatDate(summary.next_refill_at)}. Unused plan credits do not roll over.
              </p>
            </div>
          </section>

          <p className="text-xs text-slate-500 tabular-nums">
            Used today: {summary.spent_today.toLocaleString("en-IN")} of{" "}
            {summary.daily_cap.toLocaleString("en-IN")} credits (daily limit, resets at
            midnight IST).
          </p>

          {!paymentsEnabled ? (
            <p
              role="status"
              className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
            >
              Online payment is not available yet, so plans and top-ups cannot be bought here
              for now.
            </p>
          ) : null}

          <section aria-labelledby="plans-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="plans-heading" className="text-lg font-bold text-slate-900">
                Plans
              </h2>
              <div
                className="inline-flex gap-1 rounded-lg border border-slate-200 bg-white p-1"
                role="group"
                aria-label="Billing period"
              >
                {(["monthly", "yearly"] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={cycle === value}
                    onClick={() => setCycle(value)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                      cycle === value ? "bg-[#1565E8] text-white" : "text-slate-600"
                    }`}
                  >
                    {value === "monthly" ? "Pay monthly" : "Pay for a year"}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {PRICING_TIERS.map((tier) => {
                const total = cycle === "monthly" ? tier.monthlyInr : tier.yearlyMonthlyInr * 12;
                const isCurrent = currentPlan === tier.planCode;
                const label = `${tier.name} (${cycle === "monthly" ? "1 month" : "1 year"})`;
                return (
                  <div
                    key={tier.id}
                    className={`flex flex-col justify-between rounded-xl border bg-white p-5 ${
                      tier.highlighted ? "border-[#1565E8]" : "border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-lg font-bold text-[#0A48CD]">{tier.name}</h3>
                        {isCurrent ? (
                          <span className="text-xs font-semibold text-emerald-700">
                            Current plan
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 text-2xl font-extrabold text-slate-900 tabular-nums">
                        {formatInr(total)}
                        <span className="text-sm font-medium text-slate-500">
                          {cycle === "monthly" ? " / month" : " / year"}
                        </span>
                      </p>
                      <p className="mt-2 text-sm font-semibold text-slate-800 tabular-nums">
                        {formatCredits(tier.monthlyCredits)} a month
                      </p>
                      <p className="text-xs text-slate-600">{lessonAllowanceLabel(tier)}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!paymentsEnabled || busyProduct !== null}
                      onClick={() => void buy(tier.planCode, cycle, label)}
                      className="mt-4 rounded-lg bg-[#1565E8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0A48CD] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {busyProduct === tier.planCode
                        ? "Opening payment..."
                        : isCurrent
                          ? `Renew ${tier.name}`
                          : `Get ${tier.name}`}
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-slate-500">
              Plans are paid in advance for 1 month or 1 year and do not renew automatically.
              Credits are added every 30 days while the plan is paid. Buying a different plan
              starts it straight away. All purchases are final; see our{" "}
              <Link href="/refund-policy" className="font-semibold text-[#1565E8] hover:underline">
                refund policy
              </Link>{" "}
              and{" "}
              <Link href="/terms" className="font-semibold text-[#1565E8] hover:underline">
                terms
              </Link>
              .
            </p>
          </section>

          <section aria-labelledby="topups-heading" className="space-y-3">
            <h2 id="topups-heading" className="text-lg font-bold text-slate-900">
              Top-ups
            </h2>
            <p className="text-xs text-slate-600">
              Top-up credits last {TOP_UP_VALIDITY_DAYS} days and are used after your plan
              credits.
            </p>
            <div className="flex flex-wrap gap-3">
              {TOP_UPS.map((topUp) => (
                <button
                  key={topUp.id}
                  type="button"
                  disabled={!paymentsEnabled || busyProduct !== null}
                  onClick={() =>
                    void buy(topUp.id, null, formatCredits(topUp.credits))
                  }
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#0A48CD] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busyProduct === topUp.id
                    ? "Opening payment..."
                    : `${formatCredits(topUp.credits)} for ${formatInr(topUp.priceInr)}`}
                </button>
              ))}
            </div>
          </section>

          <section aria-labelledby="history-heading" className="space-y-3">
            <h2 id="history-heading" className="text-lg font-bold text-slate-900">
              Recent activity
            </h2>
            {history.length === 0 ? (
              <EmptyState
                title="No activity yet"
                description="Credits you receive and use will appear here."
              />
            ) : (
              <table className="w-full text-sm">
                <caption className="sr-only">Credits received and used</caption>
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th scope="col" className="py-2 font-semibold">
                      Date
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                      What
                    </th>
                    <th scope="col" className="py-2 text-right font-semibold">
                      Credits
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((entry) => (
                    <tr key={entry.id} className="border-b border-slate-100">
                      <td className="py-2 text-slate-600">{formatDate(entry.created_at)}</td>
                      <td className="py-2 text-slate-800">{describeCreditEntry(entry)}</td>
                      <td
                        className={`py-2 text-right font-semibold tabular-nums ${
                          entry.credits >= 0 ? "text-emerald-700" : "text-slate-900"
                        }`}
                      >
                        {entry.credits >= 0 ? `+${entry.credits}` : entry.credits}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section aria-labelledby="prices-heading" className="space-y-3">
            <h2 id="prices-heading" className="text-lg font-bold text-slate-900">
              What credits buy
            </h2>
            <table className="w-full max-w-md text-sm">
              <caption className="sr-only">Credits used per action</caption>
              <tbody>
                {CREDIT_PRICES.map((price) => (
                  <tr key={price.action} className="border-b border-slate-100">
                    <th scope="row" className="py-1.5 text-left font-normal text-slate-700">
                      {price.label}
                    </th>
                    <td className="py-1.5 text-right font-semibold tabular-nums">
                      {price.credits}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-slate-500">
              Credits are only used when a lesson step, answer or test is delivered. Replaying a
              lesson step you already watched is free.{" "}
              <Link href="/#plans" className="text-[#1D4ED8] underline-offset-4 hover:underline">
                Compare plans
              </Link>
            </p>
          </section>
        </>
      ) : null}
    </main>
  );
}
