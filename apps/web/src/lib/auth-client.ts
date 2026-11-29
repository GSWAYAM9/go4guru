"use client";

import { dashClient } from "@better-auth/infra/client";
import { adminClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import { ac, roles } from "./auth-permissions";

export const authClient = createAuthClient({
  plugins: [
    adminClient({
      ac,
      roles,
    }),
    dashClient(),
  ],
});

export const {
  signIn,
  signUp,
  signOut,
  useSession,
  getSession,
  requestPasswordReset,
  resetPassword,
  sendVerificationEmail,
  verifyEmail,
  listSessions,
  revokeSession,
  revokeOtherSessions,
  listAccounts,
  linkSocial,
  unlinkAccount,
} = authClient;

export function isEmbeddedIframe(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function startGoogleAuthFlow(options: {
  mode: "signin" | "link";
  callbackURL: string;
}): Promise<{ openedPopup: boolean; error?: string }> {
  const inIframe = isEmbeddedIframe();
  const completionPath =
    options.mode === "link"
      ? "/auth/oauth-complete?linked=1"
      : `/auth/oauth-complete?next=${encodeURIComponent(options.callbackURL)}`;

  if (options.mode === "link") {
    if (inIframe) {
      const res = await authClient.linkSocial({
        provider: "google",
        callbackURL: completionPath,
        disableRedirect: true,
      });
      if (res.error) {
        return { openedPopup: false, error: res.error.message || "Unable to start Google linking." };
      }
      const providerUrl = (res.data as { url?: string } | null)?.url;
      if (!providerUrl) {
        return { openedPopup: false, error: "Google OAuth URL was not returned. Check GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET." };
      }
      const popup = window.open(providerUrl, "go4guru_google_oauth", "width=540,height=680");
      if (!popup) {
        return { openedPopup: false, error: "Popup blocked by browser. Allow popups to link your Google account." };
      }
      return { openedPopup: true };
    }

    const res = await authClient.linkSocial({
      provider: "google",
      callbackURL: options.callbackURL,
    });
    if (res.error) {
      return { openedPopup: false, error: res.error.message || "Unable to link Google account." };
    }
    return { openedPopup: false };
  }

  if (inIframe) {
    const res = await authClient.signIn.social({
      provider: "google",
      callbackURL: completionPath,
      disableRedirect: true,
    });
    if (res.error) {
      return { openedPopup: false, error: res.error.message || "Unable to start Google Sign-In." };
    }
    const providerUrl = (res.data as { url?: string } | null)?.url;
    if (!providerUrl) {
      return { openedPopup: false, error: "Google OAuth URL was not returned. Check GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET." };
    }
    const popup = window.open(providerUrl, "go4guru_google_oauth", "width=540,height=680");
    if (!popup) {
      return { openedPopup: false, error: "Popup blocked by browser. Please allow popups for Google Sign-In." };
    }
    return { openedPopup: true };
  }

  const res = await authClient.signIn.social({
    provider: "google",
    callbackURL: options.callbackURL,
  });
  if (res.error) {
    return { openedPopup: false, error: res.error.message || "Unable to start Google Sign-In." };
  }
  return { openedPopup: false };
}
