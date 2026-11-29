"use client";

import { ErrorBanner } from "@go4guru/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { authClient } from "@/lib/auth-client";
import { useAuth } from "@/lib/auth-context";
import {
  getDefaultRedirectForRole,
  sanitizeCallbackUrl,
} from "@/lib/auth-helpers";

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshSession, user } = useAuth();

  const nextParam = searchParams.get("next");
  const resetSuccess = searchParams.get("reset") === "success";
  const verifiedSuccess = searchParams.get("verified") === "1";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [googleConfigured, setGoogleConfigured] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(
    null
  );

  useEffect(() => {
    let active = true;
    fetch("/api/auth-meta")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { googleConfigured?: boolean } | null) => {
        if (active && data) {
          setGoogleConfigured(Boolean(data.googleConfigured));
        }
      })
      .catch(() => {
        if (active) setGoogleConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function resolvePostSignInDestination(
    roles: string[] | undefined
  ): Promise<string> {
    const defaultDest = roles ? getDefaultRedirectForRole(roles) : "/dashboard";
    const explicitNext =
      nextParam && sanitizeCallbackUrl(nextParam, defaultDest) !== "/dashboard"
        ? sanitizeCallbackUrl(nextParam, defaultDest)
        : null;

    if (explicitNext) {
      return explicitNext;
    }

    const userRoles = roles ?? ["student"];
    const needsLearnerOnboarding = userRoles.every(
      (r) => r === "student" || r === "parent"
    );

    if (needsLearnerOnboarding) {
      try {
        const res = await fetch("/api/onboarding", { cache: "no-store" });
        if (res.ok) {
          const payload = (await res.json()) as { completed?: boolean };
          if (!payload.completed) {
            return "/onboarding";
          }
        }
      } catch {
        // Fall through to default workspace if check fails
      }
    }

    return defaultDest;
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await authClient.signIn.email({
        email: email.trim().toLowerCase(),
        password,
        rememberMe,
      });

      if (res.error) {
        setError({
          code: res.error.code || "INVALID_CREDENTIALS",
          message:
            res.error.message ||
            "Invalid email or password. Please check your credentials and try again.",
        });
        return;
      }

      const signedInUser = await refreshSession();
      const destination = await resolvePostSignInDestination(
        signedInUser?.roles
      );
      router.push(destination);
    } catch {
      setError({
        code: "NETWORK_ERROR",
        message: "Unable to reach the Better Auth server. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  }

  const googleCallback = sanitizeCallbackUrl(nextParam, "/dashboard");

  return (
    <main id="main-content" className="mx-auto max-w-md px-4 py-12 sm:py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="mb-6">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/image_2e20d262.png"
              alt="Go4Guru"
              referrerPolicy="no-referrer"
              className="h-7 w-16 rounded bg-[#090B46] object-cover object-center"
            />
            <span className="font-display text-lg font-bold text-[#0B104A]">
              Go4Guru
            </span>
          </div>
          <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-[#0B104A]">
            Sign in to Go4Guru
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Access your live whiteboard sessions, exam prep tracks, and saved
            study progress.
          </p>
        </div>

        {resetSuccess ? (
          <div
            role="status"
            className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
          >
            Your password has been reset. Sign in with your new password below.
          </div>
        ) : null}

        {verifiedSuccess ? (
          <div
            role="status"
            className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900"
          >
            Email verified successfully. You can continue to your account.
          </div>
        ) : null}

        {user ? (
          <div className="mb-4 rounded-lg border border-indigo-200 bg-indigo-50 p-3.5 text-sm text-[#0B104A]">
            Signed in as <strong>{user.email}</strong>.{" "}
            <Link
              href={getDefaultRedirectForRole(user.roles)}
              className="font-semibold text-[#1D4ED8] underline"
            >
              Open workspace
            </Link>{" "}
            or{" "}
            <Link
              href="/account"
              className="font-semibold text-[#1D4ED8] underline"
            >
              manage sessions
            </Link>
            .
          </div>
        ) : null}

        {error ? (
          <div className="mb-4">
            <ErrorBanner
              title={`Sign-In Error (${error.code})`}
              message={error.message}
            />
          </div>
        ) : null}

        <GoogleAuthButton
          mode="signin"
          callbackURL={googleCallback}
          googleConfigured={googleConfigured}
          onSuccess={() => {
            void refreshSession().then(async (signedInUser) => {
              const destination = await resolvePostSignInDestination(
                signedInUser?.roles
              );
              router.push(destination);
            });
          }}
          onError={(message) =>
            setError({ code: "GOOGLE_OAUTH_ERROR", message })
          }
        />

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          <span>or sign in with email</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <form onSubmit={(e) => void handleLogin(e)} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-sm font-medium text-slate-800"
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="login-password"
                className="block text-sm font-medium text-slate-800"
              >
                Password
              </label>
              <Link
                href="/forgot-password"
                className="text-xs font-medium text-[#1D4ED8] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#0B104A] focus:ring-[#1D4ED8]"
            />
            <span>Keep me signed in on this device</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#0B104A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#17217A] disabled:opacity-60"
          >
            {submitting ? "Signing In..." : "Sign In"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          New to Go4Guru?{" "}
          <Link
            href="/register"
            className="font-semibold text-[#1D4ED8] hover:underline"
          >
            Start free
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-md px-4 py-16 text-center text-sm text-slate-600">
          Loading sign-in...
        </main>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
