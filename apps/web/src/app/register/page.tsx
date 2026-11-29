"use client";

import { ErrorBanner } from "@go4guru/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { authClient } from "@/lib/auth-client";
import { useAuth } from "@/lib/auth-context";
import { validatePasswordPolicy } from "@/lib/auth-helpers";
import {
  VALID_NAME_ERROR,
  validateLettersOnlyName,
} from "@/lib/onboarding-logic";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshSession } = useAuth();

  const [displayName, setDisplayName] = useState("");
  const [nameTouched, setNameTouched] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [dobYear, setDobYear] = useState("2010");
  const [role, setRole] = useState<"student" | "parent">("student");
  const [googleConfigured, setGoogleConfigured] = useState<boolean | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(
    null
  );

  const nameValidation = validateLettersOnlyName(displayName);
  const showNameError =
    (nameTouched || displayName.trim().length > 0) && !nameValidation.valid;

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

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNameTouched(true);

    const nameCheck = validateLettersOnlyName(displayName);
    if (!nameCheck.valid) {
      setError({
        code: "INVALID_NAME",
        message: nameCheck.message ?? VALID_NAME_ERROR,
      });
      return;
    }

    const policy = validatePasswordPolicy(password);
    if (!policy.valid) {
      setError({
        code: "WEAK_PASSWORD",
        message: policy.message || "Please choose a stronger password.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const parsedYear = dobYear.trim() ? Number.parseInt(dobYear, 10) : undefined;
      const res = await authClient.signUp.email({
        name: nameCheck.normalized,
        email: email.trim().toLowerCase(),
        password,
        callbackURL: "/verify-email?verified=1",
        ...(parsedYear && Number.isFinite(parsedYear)
          ? { dobYear: parsedYear }
          : {}),
      } as Parameters<typeof authClient.signUp.email>[0]);

      if (res.error) {
        setError({
          code: res.error.code || "REGISTRATION_FAILED",
          message:
            res.error.message ||
            "Could not create your account. That email may already be registered.",
        });
        return;
      }

      if (role === "parent") {
        await fetch("/api/auth-meta", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "set_self_role", role: "parent" }),
        });
      }

      await refreshSession();
      router.push("/onboarding");
    } catch {
      setError({
        code: "NETWORK_ERROR",
        message: "Unable to reach the Better Auth registration server.",
      });
    } finally {
      setSubmitting(false);
    }
  }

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
            Start free with Go4Guru
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Create your free student or parent account for Classes 6–12
            tutoring, CBSE, JEE, NEET &amp; SAT prep.
          </p>
        </div>

        {error ? (
          <div className="mb-4">
            <ErrorBanner
              title={`Registration Failed (${error.code})`}
              message={error.message}
            />
          </div>
        ) : null}

        <GoogleAuthButton
          mode="signup"
          callbackURL="/onboarding"
          googleConfigured={googleConfigured}
          onSuccess={() => router.push("/onboarding")}
          onError={(message) =>
            setError({ code: "GOOGLE_OAUTH_ERROR", message })
          }
        />

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          <span>or register with email</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div>
            <label
              htmlFor="reg-name"
              className="block text-sm font-medium text-slate-800"
            >
              Full Name
            </label>
            <input
              id="reg-name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              onBlur={() => setNameTouched(true)}
              aria-invalid={showNameError}
              aria-describedby={showNameError ? "reg-name-error" : undefined}
              placeholder="Aarav Sharma"
              className={`mt-1 w-full rounded-lg border px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 ${
                showNameError
                  ? "border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-500/20"
                  : "border-slate-300 focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/20"
              }`}
            />
            {showNameError ? (
              <p
                id="reg-name-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-700"
              >
                {VALID_NAME_ERROR}
              </p>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="reg-email"
              className="block text-sm font-medium text-slate-800"
            >
              Email Address
            </label>
            <input
              id="reg-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="aarav@example.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>

          <div>
            <label
              htmlFor="reg-password"
              className="block text-sm font-medium text-slate-800"
            >
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters with letters & numbers"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="reg-dob"
                className="block text-sm font-medium text-slate-800"
              >
                Birth Year
              </label>
              <input
                id="reg-dob"
                type="number"
                min={1940}
                max={2025}
                value={dobYear}
                onChange={(e) => setDobYear(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
            </div>

            <div>
              <label
                htmlFor="reg-role"
                className="block text-sm font-medium text-slate-800"
              >
                Account Role
              </label>
              <select
                id="reg-role"
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as "student" | "parent")
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              >
                <option value="student">Student</option>
                <option value="parent">Parent / Guardian</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#0B104A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#17217A] disabled:opacity-60"
          >
            {submitting ? "Creating Account..." : "Create Free Account"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already registered?{" "}
          <Link
            href="/login"
            className="font-semibold text-[#1D4ED8] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
