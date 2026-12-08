"use client";

import { ErrorBanner } from "@go4guru/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { authClient } from "@/lib/auth-client";
import { validatePasswordPolicy } from "@/lib/auth-helpers";

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const urlError = searchParams.get("error");

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    urlError ? "This password reset link is invalid or has expired." : null
  );

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError("Missing reset token. Request a fresh password reset link.");
      return;
    }

    const policy = validatePasswordPolicy(newPassword);
    if (!policy.valid) {
      setError(policy.message || "Please choose a stronger password.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await authClient.resetPassword({
        newPassword,
        token,
      });

      if (res.error) {
        setError(
          res.error.message ||
            "Reset link expired or invalid. Please request a new reset email."
        );
        return;
      }

      router.push("/login?reset=success");
    } catch {
      setError("Unable to update password right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main id="main-content" className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0A48CD]">
          Choose a new password
        </h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Use at least 8 characters including letters and numbers.
        </p>

        {error ? (
          <div className="mt-4">
            <ErrorBanner title="Password Reset Error" message={error} />
          </div>
        ) : null}

        {!token ? (
          <div className="mt-6 space-y-4 text-sm text-slate-600">
            <p>
              No valid reset token was found in this URL. Request a new password
              reset link below.
            </p>
            <Link
              href="/forgot-password"
              className="inline-block rounded-lg bg-[#1565E8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0A48CD]"
            >
              Request New Reset Link
            </Link>
          </div>
        ) : (
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="mt-6 space-y-4"
          >
            <div>
              <label
                htmlFor="reset-password"
                className="block text-sm font-medium text-slate-800"
              >
                New Password
              </label>
              <input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
            </div>

            <div>
              <label
                htmlFor="reset-confirm"
                className="block text-sm font-medium text-slate-800"
              >
                Confirm New Password
              </label>
              <input
                id="reset-confirm"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#1565E8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0A48CD] disabled:opacity-60"
            >
              {submitting ? "Updating Password..." : "Update Password"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-md px-4 py-16 text-center text-sm text-slate-600">
          Loading password reset...
        </main>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
