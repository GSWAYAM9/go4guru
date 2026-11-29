"use client";

import { useEffect, useState } from "react";
import { startGoogleAuthFlow } from "@/lib/auth-client";
import { useAuth } from "@/lib/auth-context";

interface GoogleAuthButtonProps {
  mode: "signin" | "signup" | "link";
  callbackURL: string;
  googleConfigured: boolean | null;
  onSuccess?: () => void;
  onError?: (message: string) => void;
}

export function GoogleAuthButton({
  mode,
  callbackURL,
  googleConfigured,
  onSuccess,
  onError,
}: GoogleAuthButtonProps) {
  const { refreshSession } = useAuth();
  const [pending, setPending] = useState(false);

  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      const origin = event.origin;
      const isTrusted =
        origin === window.location.origin ||
        origin.endsWith(".run.app") ||
        origin.endsWith(".ai.studio") ||
        origin.includes("localhost") ||
        origin.includes("127.0.0.1");
      if (!isTrusted) return;
      if (event.data?.type === "OAUTH_AUTH_SUCCESS") {
        void refreshSession().then(() => {
          setPending(false);
          onSuccess?.();
        });
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onSuccess, refreshSession]);

  async function handleClick() {
    if (googleConfigured === false) {
      onError?.(
        "Google Sign-In requires GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to be set in your environment variables."
      );
      return;
    }

    setPending(true);
    try {
      const result = await startGoogleAuthFlow({
        mode: mode === "link" ? "link" : "signin",
        callbackURL,
      });
      if (result.error) {
        setPending(false);
        onError?.(result.error);
      } else if (!result.openedPopup) {
        // Browser is redirecting to Google OAuth
      }
    } catch {
      setPending(false);
      onError?.("Unable to start Google authentication right now.");
    }
  }

  const label =
    mode === "link"
      ? "Link Google Account"
      : mode === "signup"
        ? "Sign up with Google"
        : "Continue with Google";

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={pending}
        className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.14-4.06 1.14-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l4-3.1z"
          />
          <path
            fill="#EA4335"
            d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.62l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z"
          />
        </svg>
        <span>{pending ? "Connecting to Google..." : label}</span>
      </button>
    </div>
  );
}
