"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CREDIT_PRICES,
  CREDITS_PER_LESSON,
  FAQ_ITEMS,
  FREE_PLAN,
  PRICING_TIERS,
  TOP_UPS,
  TOP_UP_VALIDITY_DAYS,
  computeYearlySavingsPercent,
  formatAlternatePriceNote,
  formatCredits,
  formatPlanPrice,
  formatTopUpPrice,
  lessonAllowanceLabel,
  type BillingCycle,
  type PricingCurrency,
} from "@/lib/landing-data";

export function PricingSection() {
  const [currency, setCurrency] = useState<PricingCurrency>("USD");
  const [cycle, setCycle] = useState<BillingCycle>("monthly");

  const maxSavings = Math.max(
    ...PRICING_TIERS.map((tier) => computeYearlySavingsPercent(tier, currency))
  );

  return (
    <div className="space-y-8">
      {/* Controls row: Currency (USA / India) & Cadence */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
          role="group"
          aria-label="Select pricing currency"
        >
          {(["USD", "INR"] as const).map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={currency === code}
              onClick={() => setCurrency(code)}
              className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                currency === code
                  ? "bg-[#1565E8] text-white"
                  : "text-slate-600 hover:text-[#0A48CD]"
              }`}
            >
              {code === "USD" ? "USA · USD ($)" : "India · INR (₹)"}
            </button>
          ))}
        </div>

        <div
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1"
          role="group"
          aria-label="Select billing cycle"
        >
          <button
            type="button"
            aria-pressed={cycle === "monthly"}
            onClick={() => setCycle("monthly")}
            className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              cycle === "monthly"
                ? "bg-[#1565E8] text-white"
                : "text-slate-600 hover:text-[#0A48CD]"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            aria-pressed={cycle === "yearly"}
            onClick={() => setCycle("yearly")}
            className={`whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              cycle === "yearly"
                ? "bg-[#1565E8] text-white"
                : "text-slate-600 hover:text-[#0A48CD]"
            }`}
          >
            Pay yearly (up to {maxSavings}% less)
          </button>
        </div>
      </div>

      {/* Free account */}
      <div className="flex flex-col justify-between gap-5 rounded-xl border border-dashed border-slate-300 p-6 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h3 className="text-lg font-bold text-[#0A48CD]">Free account</h3>
          <p className="text-sm font-semibold text-slate-900">
            {formatCredits(FREE_PLAN.signupCredits)} at sign-up, then{" "}
            {formatCredits(FREE_PLAN.monthlyCredits)} a month
          </p>
          <p className="text-sm text-slate-600">
            {FREE_PLAN.features.join(" · ")}. No payment details asked at sign-up.
          </p>
        </div>
        <Link
          href="/register"
          className="inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-md bg-[#1565E8] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A48CD]"
        >
          Create a free account
        </Link>
      </div>

      {/* 3 Paid Tiers */}
      <div className="grid gap-6 md:grid-cols-3">
        {PRICING_TIERS.map((tier) => {
          const priceLabel = formatPlanPrice(tier, currency, cycle);
          const altNote = formatAlternatePriceNote(tier, currency, cycle);
          return (
            <div
              key={tier.id}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-6 ${
                tier.highlighted
                  ? "border-[#1565E8] shadow-[0_20px_48px_-28px_rgba(10,72,205,0.22)]"
                  : "border-slate-200"
              }`}
            >
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-2xl font-extrabold text-[#0A48CD]">
                    {tier.name}
                  </h3>
                  {tier.highlighted ? (
                    <span className="text-xs font-semibold text-[#1D4ED8]">
                      Most popular
                    </span>
                  ) : null}
                </div>
                <p className="mt-1.5 text-sm text-slate-600">{tier.tagline}</p>

                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="text-4xl font-extrabold tracking-tight text-[#0A48CD] tabular-nums">
                    {priceLabel}
                  </span>
                  <span className="text-sm text-slate-500">/ month</span>
                </div>
                <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                  {altNote}
                </p>

                <div className="my-5 border-t border-slate-100" />

                <p className="text-sm font-semibold text-slate-900 tabular-nums">
                  {formatCredits(tier.monthlyCredits)} a month
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  {lessonAllowanceLabel(tier)}
                </p>
                <ul className="mt-3 space-y-1.5">
                  {tier.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex gap-2 text-xs leading-relaxed text-slate-600"
                    >
                      <span aria-hidden="true" className="text-[#1D4ED8]">
                        ✓
                      </span>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6">
                <Link
                  href={tier.ctaHref}
                  className={`inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                    tier.highlighted
                      ? "bg-[#1565E8] text-white hover:bg-[#0A48CD]"
                      : "border border-slate-300 bg-white text-[#0A48CD] hover:bg-slate-50"
                  }`}
                >
                  <span>Get {tier.name}</span>
                </Link>
              </div>
            </div>
          );
        })}
      </div>

      {/* Top-ups and what credits buy */}
      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-bold text-[#0A48CD]">Need more credits?</h3>
          <p className="mt-1 text-xs text-slate-600">
            Top-ups work with every plan, last {TOP_UP_VALIDITY_DAYS} days and are
            used after your plan credits.
          </p>
          <ul className="mt-4 space-y-2">
            {TOP_UPS.map((topUp) => (
              <li
                key={topUp.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-2.5 text-sm"
              >
                <span className="font-semibold text-slate-900 tabular-nums">
                  {formatCredits(topUp.credits)}
                </span>
                <span className="font-bold text-[#0A48CD] tabular-nums">
                  {formatTopUpPrice(topUp, currency)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="text-base font-bold text-[#0A48CD]">What credits buy</h3>
          <p className="mt-1 text-xs text-slate-600">
            A full 30-minute whiteboard lesson uses {CREDITS_PER_LESSON} credits.
            Plan credits refill each billing date and do not roll over.
          </p>
          <table className="mt-4 w-full text-sm">
            <caption className="sr-only">Credits used per action</caption>
            <tbody>
              {CREDIT_PRICES.map((price) => (
                <tr key={price.action} className="border-b border-slate-100 last:border-0">
                  <th scope="row" className="py-1.5 text-left font-normal text-slate-700">
                    {price.label}
                  </th>
                  <td className="py-1.5 text-right font-semibold text-slate-900 tabular-nums">
                    {price.credits}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
        <p>
          Showing {currency === "USD" ? "US Dollar ($)" : "Indian Rupee (₹)"}{" "}
          estimates for individual families. Institutional plans are managed in
          the{" "}
          <Link
            href="/institution"
            className="font-medium text-[#1D4ED8] underline-offset-4 hover:underline"
          >
            School &amp; Institution Portal
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

export function FaqAccordion() {
  const [openId, setOpenId] = useState<string>(FAQ_ITEMS[0].id);

  return (
    <div className="divide-y divide-slate-200 border-y border-slate-200">
      {FAQ_ITEMS.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id} className="py-5">
            <button
              type="button"
              aria-expanded={isOpen}
              onClick={() => setOpenId(isOpen ? "" : item.id)}
              className="flex w-full items-center justify-between gap-4 text-left"
            >
              <span className="text-base font-semibold text-[#0A48CD]">
                {item.question}
              </span>
              <span
                aria-hidden="true"
                className="shrink-0 font-mono text-lg text-slate-500"
              >
                {isOpen ? "−" : "+"}
              </span>
            </button>
            {isOpen ? (
              <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600">
                {item.answer}
              </p>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
