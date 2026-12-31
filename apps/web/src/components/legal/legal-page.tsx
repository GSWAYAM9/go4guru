import Link from "next/link";
import type { ReactNode } from "react";

export const LEGAL_ENTITY = "GO4GURU Inc.";
export const SUPPORT_EMAIL = "go4guru.notes@gmail.com";
export const SUPPORT_PHONE = "+91 87542 55117";
export const SUPPORT_PHONE_HREF = "tel:+918754255117";
export const INDIA_ADDRESS = [
  "198, Virudhunagar Main Road",
  "Aruppukottai 626101",
  "Tamil Nadu, India",
] as const;
export const LEGAL_UPDATED = "31 December 2026";

export const LEGAL_LINKS = [
  { href: "/contact", label: "Contact us" },
  { href: "/refund-policy", label: "Refund & cancellation" },
  { href: "/terms", label: "Terms & conditions" },
  { href: "/privacy", label: "Privacy policy" },
] as const;

/** Shared body for the public policy pages (the app shell adds header and footer links) Razorpay and students rely on (ADR-042). */
export function LegalPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-[#0A48CD]">{title}</h1>
        <p className="mt-2 text-xs text-slate-500">Last updated: {LEGAL_UPDATED}</p>
        <p className="mt-5 text-base leading-relaxed text-slate-700">{intro}</p>
        <div className="legal-body mt-6 space-y-6 text-sm leading-relaxed text-slate-700 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-slate-900 [&_li]:ml-5 [&_li]:list-disc [&_a]:font-semibold [&_a]:text-[#1565E8] [&_a]:underline">
          {children}
        </div>
      </article>
    </main>
  );
}

export function LegalFooterLinks({ className = "" }: { className?: string }) {
  return (
    <nav aria-label="Policies" className={`flex flex-wrap gap-x-5 gap-y-2 text-xs ${className}`}>
      {LEGAL_LINKS.map((l) => (
        <Link key={l.href} href={l.href} className="text-slate-500 hover:text-[#1565E8] hover:underline">
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

export function SupportEmail() {
  return <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;
}
