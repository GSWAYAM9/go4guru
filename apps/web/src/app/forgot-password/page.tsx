"use client";

import { ErrorBanner } from "@go4guru/ui";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [previewResetUrl, setPreviewResetUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setPreviewResetUrl(null);

    const normalized = email.trim().toLowerCase();
    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      const res = await authClient.requestPasswordReset({
        email: normalized,
        redirectTo,
      });

      if (res.error) {
        setError(
          res.error.message ||
            "Unable to start password reset right now. Please try again."
        );
        return;
      }

      setSent(true);

      // In preview/dev environments without RESEND_API_KEY, surface the scoped reset link
      try {
        const metaRes = await fetch("/api/auth-meta", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "preview_reset_link",
            email: normalized,
          }),
        });
        if (metaRes.ok) {
          const data = (await metaRes.json()) as {
            previewResetUrl?: string | null;
          };
          if (data.previewResetUrl) {
            setPreviewResetUrl(data.previewResetUrl);
          }
        }
      } catch {
        // Ignore preview helper failure
      }
    } catch {
      setError("Network error while requesting a password reset.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main id="main-content" className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A48CD]">
          Reset your password
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Enter the email linked to your Nilaa AI account and we&apos;ll send a
          one-time reset link.
        </p>

        {error ? (
          <div className="mt-4">
            <ErrorBanner title="Password Reset Error" message={error} />
          </div>
        ) : null}

        {sent ? (
          <div className="mt-6 space-y-4">
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
            >
              If an account exists for <strong>{email}</strong>, a password
              reset link has been issued.
            </div>

            {previewResetUrl ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                <p className="font-semibold">
                  Preview Delivery Link (no email provider configured)
                </p>
                <p className="mt-1 text-xs text-amber-900">
                  Configure <code className="font-mono">RESEND_API_KEY</code> to
                  deliver reset links by email. You can continue testing now:
                </p>
                <a
                  href={previewResetUrl}
                  className="mt-3 inline-block rounded-lg bg-[#1565E8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0A48CD]"
                >
                  Open Password Reset Link
                </a>
              </div>
            ) : null}

            <Link
              href="/login"
              className="block text-center text-sm font-semibold text-[#1D4ED8] hover:underline"
            >
              Back to Sign In
            </Link>
          </div>
        ) : (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="mt-6 space-y-4"
          >
            <div>
              <label
                htmlFor="forgot-email"
                className="block text-sm font-medium text-slate-800"
              >
                Email Address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#1565E8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0A48CD] disabled:opacity-60"
            >
              {submitting ? "Sending Reset Link..." : "Send Password Reset Link"}
            </button>

            <p className="text-center text-sm text-slate-600">
              Remembered it?{" "}
              <Link
                href="/login"
                className="font-semibold text-[#1D4ED8] hover:underline"
              >
                Back to Sign In
              </Link>
            </p>
          </form>
        )}
      </div>
    </main>
  );
}
