"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { sanitizeCallbackUrl } from "@/lib/auth-helpers";

function OAuthCompleteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    let active = true;

    async function finishOAuth() {
      const rawNext = searchParams.get("next");
      const isLinking = searchParams.get("linked") === "1";
      let target = sanitizeCallbackUrl(
        rawNext,
        isLinking ? "/account" : "/dashboard"
      );

      if (!isLinking && (!rawNext || target === "/dashboard")) {
        try {
          const res = await fetch("/api/onboarding", { cache: "no-store" });
          if (res.ok) {
            const payload = (await res.json()) as { completed?: boolean };
            if (!payload.completed) {
              target = "/onboarding";
            }
          }
        } catch {
          // Keep default target if check fails
        }
      }

      if (!active) return;

      if (window.opener && window.opener !== window) {
        try {
          window.opener.postMessage(
            { type: "OAUTH_AUTH_SUCCESS", next: target },
            "*"
          );
        } catch {
          // Fallback if opener is unavailable
        }
        window.close();
        return;
      }

      router.replace(target);
    }

    void finishOAuth();
    return () => {
      active = false;
    };
  }, [router, searchParams]);

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 text-center">
      <h1 className="font-display text-2xl font-bold text-[#0B104A]">
        Authentication Complete
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Returning to Nilaa AI. This window will close automatically.
      </p>
    </main>
  );
}

export default function OAuthCompletePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-md px-4 py-16 text-center text-sm text-slate-600">
          Completing sign-in...
        </main>
      }
    >
      <OAuthCompleteContent />
    </Suspense>
  );
}
