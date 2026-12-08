"use client";

import { ErrorBanner } from "@go4guru/ui";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { authClient } from "@/lib/auth-client";
import { useAuth } from "@/lib/auth-context";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const verifiedFlag = searchParams.get("verified") === "1";

  const { user, emailVerified, refreshSession } = useAuth();
  const [status, setStatus] = useState<
    "idle" | "verifying" | "verified" | "error"
  >(verifiedFlag || emailVerified ? "verified" : "idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resending, setResending] = useState(false);
  const [resentNote, setResentNote] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    setStatus("verifying");
    authClient
      .verifyEmail({ query: { token } })
      .then(async (res) => {
        if (!active) return;
        if (res.error) {
          setStatus("error");
          setErrorMessage(
            res.error.message ||
              "Verification link is invalid or expired. Request a new link below."
          );
          return;
        }
        await refreshSession();
        setStatus("verified");
      })
      .catch(() => {
        if (active) {
          setStatus("error");
          setErrorMessage("Could not verify your email right now.");
        }
      });
    return () => {
      active = false;
    };
  }, [refreshSession, token]);

  async function handleResend() {
    if (!user?.email) return;
    setResending(true);
    setResentNote(null);
    setErrorMessage(null);
    try {
      const res = await authClient.sendVerificationEmail({
        email: user.email,
        callbackURL: `${window.location.origin}/verify-email?verified=1`,
      });
      if (res.error) {
        setErrorMessage(
          res.error.message || "Unable to send verification email."
        );
        return;
      }
      setResentNote(`Verification link issued for ${user.email}.`);

      const metaRes = await fetch("/api/auth-meta");
      if (metaRes.ok) {
        const meta = (await metaRes.json()) as {
          pendingVerificationUrl?: string | null;
        };
        if (meta.pendingVerificationUrl) {
          setPreviewUrl(meta.pendingVerificationUrl);
        }
      }
    } catch {
      setErrorMessage("Network error while sending verification email.");
    } finally {
      setResending(false);
    }
  }

  return (
    <main id="main-content" className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#0B104A]">
          Email Verification
        </h1>

        {status === "verifying" ? (
          <p className="mt-4 text-sm text-slate-600">
            Verifying your Nilaa AI email address...
          </p>
        ) : null}

        {status === "verified" || emailVerified ? (
          <div className="mt-5 space-y-4">
            <div
              role="status"
              className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
            >
              Your email address is verified. Full Nilaa AI account access is
              active.
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/account"
                className="rounded-lg bg-[#0B104A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#17217A]"
              >
                Open Account &amp; Security
              </Link>
              <Link
                href="/dashboard"
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Go to Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {errorMessage ? (
              <ErrorBanner title="Verification Error" message={errorMessage} />
            ) : (
              <p className="text-sm text-slate-600">
                Verify your email address to protect your Nilaa AI account and
                enable recovery notifications.
              </p>
            )}

            {resentNote ? (
              <div
                role="status"
                className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900"
              >
                {resentNote}
              </div>
            ) : null}

            {previewUrl ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
                <p className="font-semibold">Preview Verification Link</p>
                <a
                  href={previewUrl}
                  className="mt-2 inline-block rounded-lg bg-[#0B104A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#17217A]"
                >
                  Verify Email Now
                </a>
              </div>
            ) : null}

            {user ? (
              <button
                type="button"
                disabled={resending}
                onClick={() => void handleResend()}
                className="w-full rounded-lg bg-[#0B104A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#17217A] disabled:opacity-60"
              >
                {resending
                  ? "Sending Verification Email..."
                  : "Send Verification Email"}
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-block rounded-lg bg-[#0B104A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#17217A]"
              >
                Sign In to Resend Verification
              </Link>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-md px-4 py-16 text-center text-sm text-slate-600">
          Loading email verification...
        </main>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
