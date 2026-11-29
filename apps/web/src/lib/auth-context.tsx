"use client";

import type { AuthTokenResponse, UserSummary } from "@go4guru/contracts";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { logoutAccount, refreshAuthSession } from "@/lib/api-client";
import { authClient } from "@/lib/auth-client";
import { parseUserRoles } from "@/lib/auth-helpers";

interface AuthContextValue {
  token: string | null;
  user: UserSummary | null;
  emailVerified: boolean;
  userImage: string | null;
  sessionId: string | null;
  authProvider: "better-auth" | "legacy" | null;
  mfaRequired: boolean;
  initializing: boolean;
  setSession: (resp: AuthTokenResponse) => void;
  refreshSession: () => Promise<UserSummary | null>;
  clearSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const LEGACY_SESSION_KEY = "go4guru_access_session_v1";

interface BetterAuthSessionUser {
  id: string;
  email: string;
  name?: string | null;
  role?: string | null;
  emailVerified?: boolean;
  image?: string | null;
  dobYear?: number | null;
}

function mapBetterAuthUser(baUser: BetterAuthSessionUser): UserSummary {
  const roles = parseUserRoles(baUser.role);
  const currentYear = new Date().getFullYear();
  const isMinor =
    typeof baUser.dobYear === "number" && baUser.dobYear > 1900
      ? currentYear - baUser.dobYear < 18
      : false;

  return {
    id: baUser.id,
    email: baUser.email,
    display_name: baUser.name?.trim() || baUser.email.split("@")[0] || "Learner",
    roles,
    permissions: [],
    is_minor: isMinor,
    mfa_enabled: false,
    mfa_verified: true,
    status: "active",
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserSummary | null>(null);
  const [emailVerified, setEmailVerified] = useState<boolean>(false);
  const [userImage, setUserImage] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [authProvider, setAuthProvider] = useState<
    "better-auth" | "legacy" | null
  >(null);
  const [mfaRequired, setMfaRequired] = useState<boolean>(false);
  const [initializing, setInitializing] = useState<boolean>(true);

  const setSession = useCallback((resp: AuthTokenResponse) => {
    setToken(resp.access_token);
    setUser(resp.user);
    setEmailVerified(true);
    setUserImage(null);
    setSessionId(null);
    setAuthProvider("legacy");
    setMfaRequired(resp.mfa_required);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(LEGACY_SESSION_KEY);
      } catch {
        // Ignore restricted storage environments
      }
    }
  }, []);

  const refreshSession = useCallback(async (): Promise<UserSummary | null> => {
    try {
      const res = await authClient.getSession({
        query: { disableCookieCache: true },
      });
      const data = res?.data as
        | {
            user?: BetterAuthSessionUser;
            session?: { id?: string; token?: string };
          }
        | null
        | undefined;

      if (data?.user) {
        const mapped = mapBetterAuthUser(data.user);
        setUser(mapped);
        setToken(data.session?.token || data.session?.id || "better-auth-session");
        setEmailVerified(Boolean(data.user.emailVerified));
        setUserImage(data.user.image ?? null);
        setSessionId(data.session?.id ?? null);
        setAuthProvider("better-auth");
        setMfaRequired(false);
        return mapped;
      }
    } catch {
      // Better Auth session endpoint unavailable (e.g., unit test jsdom)
    }

    // Fallback to legacy FastAPI refresh cookie if running alongside the Python API
    try {
      const refreshed = await refreshAuthSession();
      setSession(refreshed);
      return refreshed.user;
    } catch {
      setToken(null);
      setUser(null);
      setEmailVerified(false);
      setUserImage(null);
      setSessionId(null);
      setAuthProvider(null);
      setMfaRequired(false);
      return null;
    }
  }, [setSession]);

  const clearSession = useCallback(async () => {
    const activeToken = token;
    const provider = authProvider;

    setToken(null);
    setUser(null);
    setEmailVerified(false);
    setUserImage(null);
    setSessionId(null);
    setAuthProvider(null);
    setMfaRequired(false);

    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(LEGACY_SESSION_KEY);
      } catch {
        // Ignore restricted storage environments
      }
    }

    if (provider === "better-auth" || !provider) {
      try {
        await authClient.signOut();
      } catch {
        // Best-effort Better Auth sign out
      }
    }

    if (provider === "legacy" && activeToken) {
      try {
        await logoutAccount(activeToken);
      } catch {
        // Best-effort legacy API logout
      }
    }
  }, [authProvider, token]);

  useEffect(() => {
    let active = true;
    async function restore() {
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.removeItem(LEGACY_SESSION_KEY);
        } catch {
          // Ignore restricted storage environments
        }
      }
      await refreshSession();
      if (active) {
        setInitializing(false);
      }
    }
    void restore();
    return () => {
      active = false;
    };
  }, [refreshSession]);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        emailVerified,
        userImage,
        sessionId,
        authProvider,
        mfaRequired,
        initializing,
        setSession,
        refreshSession,
        clearSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }
  return ctx;
}
