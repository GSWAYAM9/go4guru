"use client";

import { ErrorBanner, LoadingCard } from "@go4guru/ui";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import { GoogleAuthButton } from "@/components/auth/google-auth-button";
import { Go4GuruMark } from "@/components/whiteboard/go4guru-mark";
import {
  computeAccountSafetySummary,
  formatFriendlyExpiry,
  formatFriendlyIp,
  formatFriendlyNameSuggestion,
  getInitials,
  parseFriendlyDevice,
} from "@/lib/account-helpers";
import { authClient } from "@/lib/auth-client";
import { useAuth } from "@/lib/auth-context";
import {
  getDefaultRedirectForRole,
  getRoleDisplayLabel,
  isSelfRegistrationRoleAllowed,
} from "@/lib/auth-helpers";
import {
  ADMIN_ROLES,
  GO4GURU_ROLES,
  type Go4GuruRole,
} from "@/lib/auth-permissions";
import { validateLettersOnlyName } from "@/lib/onboarding-logic";

type AccountTab = "profile" | "security" | "devices" | "role" | "team";

interface SessionItem {
  id: string;
  token: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt?: string | Date;
  expiresAt?: string | Date;
}

interface LinkedAccountItem {
  id: string;
  providerId: string;
  accountId: string;
  createdAt?: string | Date;
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  role?: string | null;
  emailVerified?: boolean;
  banned?: boolean | null;
}

interface AuthMetaState {
  googleConfigured: boolean;
  emailDeliveryConfigured: boolean;
  dashConfigured: boolean;
  databaseMode: "postgres" | "sqlite";
  pendingVerificationUrl: string | null;
}

interface LearningProfileSummary {
  gradeLabel?: string;
  board?: string;
  subjects?: string[];
  schoolName?: string;
  city?: string;
  primaryLanguage?: string;
  exams?: string[];
}

export function AccountStudio() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const welcome = searchParams.get("welcome") === "1";
  const initialTabParam = searchParams.get("tab") as AccountTab | null;

  const {
    user,
    emailVerified,
    sessionId,
    initializing,
    refreshSession,
    clearSession,
  } = useAuth();

  const [activeTab, setActiveTab] = useState<AccountTab>(() => {
    if (
      initialTabParam === "profile" ||
      initialTabParam === "security" ||
      initialTabParam === "devices" ||
      initialTabParam === "role" ||
      initialTabParam === "team"
    ) {
      return initialTabParam;
    }
    return "profile";
  });

  const [meta, setMeta] = useState<AuthMetaState | null>(null);
  const [learningProfile, setLearningProfile] =
    useState<LearningProfileSummary | null>(null);
  const [sessions, setSessions] = useState<SessionItem[]>([]);
  const [accounts, setAccounts] = useState<LinkedAccountItem[]>([]);
  const [adminUsers, setAdminUsers] = useState<AdminUserRow[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Interactive name editor state
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);

  // Device technical details disclosure & admin search
  const [expandedDeviceIds, setExpandedDeviceIds] = useState<Set<string>>(
    () => new Set()
  );
  const [adminSearch, setAdminSearch] = useState("");
  const [confirmRoleSwitch, setConfirmRoleSwitch] = useState<
    "student" | "parent" | null
  >(null);

  const primaryRole = user?.roles[0] ?? "student";
  const isAdmin = Boolean(
    user?.roles.some((r) => ADMIN_ROLES.includes(r as Go4GuruRole))
  );

  const loadAccountData = useCallback(async () => {
    setLoadingData(true);
    setError(null);
    try {
      const [metaRes, onboardingRes, sessionsRes, accountsRes] =
        await Promise.all([
          fetch("/api/auth-meta", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
          fetch("/api/onboarding", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
          authClient.listSessions(),
          authClient.listAccounts(),
        ]);

      if (metaRes) {
        setMeta(metaRes as AuthMetaState);
      }
      if (onboardingRes && typeof onboardingRes === "object") {
        const payload = onboardingRes as {
          profile?: LearningProfileSummary | null;
        };
        if (payload.profile) {
          setLearningProfile(payload.profile);
        }
      }
      if (Array.isArray(sessionsRes.data)) {
        setSessions(sessionsRes.data as SessionItem[]);
      }
      if (Array.isArray(accountsRes.data)) {
        setAccounts(accountsRes.data as LinkedAccountItem[]);
      }

      if (isAdmin) {
        const usersRes = await authClient.admin.listUsers({
          query: { limit: 50 },
        });
        const rows = (usersRes.data as { users?: AdminUserRow[] } | null)?.users;
        if (Array.isArray(rows)) {
          setAdminUsers(rows);
        }
      }
    } catch {
      setError("We could not load your account details right now. Please try again.");
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (initializing) return;
    if (!user) {
      router.replace("/login?next=/account");
      return;
    }
    void loadAccountData();
  }, [initializing, user, router, loadAccountData]);

  const hasGoogleLinked = accounts.some((a) => a.providerId === "google");
  const hasPasswordLinked = accounts.some((a) => a.providerId === "credential");

  const suggestedCleanName = useMemo(
    () => (user ? formatFriendlyNameSuggestion(user.display_name) : null),
    [user]
  );

  const checkup = useMemo(
    () =>
      computeAccountSafetySummary({
        emailVerified,
        hasGoogleLinked,
        hasPasswordLinked,
        sessionCount: Math.max(1, sessions.length),
        displayName: user?.display_name ?? "",
      }),
    [emailVerified, hasGoogleLinked, hasPasswordLinked, sessions.length, user?.display_name]
  );

  const filteredAdminUsers = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    if (!q) return adminUsers;
    return adminUsers.filter(
      (row) =>
        row.name.toLowerCase().includes(q) ||
        row.email.toLowerCase().includes(q) ||
        (row.role ?? "student").toLowerCase().includes(q)
    );
  }, [adminSearch, adminUsers]);

  async function saveDisplayName(rawCandidate: string) {
    const validation = validateLettersOnlyName(rawCandidate);
    if (!validation.valid) {
      setNameError(
        validation.message ||
          "Please enter a valid name (letters only, no numbers or special characters)."
      );
      return;
    }
    setBusyAction("save-name");
    setError(null);
    setNotice(null);
    setNameError(null);
    try {
      const res = await fetch("/api/auth-meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_display_name",
          name: rawCandidate.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        name?: string;
      };
      if (!res.ok) {
        setNameError(data.error || "Could not update your display name.");
        return;
      }
      await refreshSession();
      setEditingName(false);
      setNotice(`Your display name is now ${data.name ?? rawCandidate.trim()}.`);
    } finally {
      setBusyAction(null);
    }
  }

  function handleNameFormSubmit(e: FormEvent) {
    e.preventDefault();
    void saveDisplayName(nameInput);
  }

  async function handleSendVerification() {
    if (!user?.email) return;
    setBusyAction("verify");
    setError(null);
    setNotice(null);
    try {
      const res = await authClient.sendVerificationEmail({
        email: user.email,
        callbackURL: `${window.location.origin}/verify-email?verified=1`,
      });
      if (res.error) {
        setError(res.error.message || "Could not send verification email.");
        return;
      }
      setNotice(`We sent a confirmation link to ${user.email}.`);
      await loadAccountData();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRevokeSession(sessionToken: string) {
    setBusyAction(`revoke-${sessionToken}`);
    setError(null);
    setNotice(null);
    try {
      const res = await authClient.revokeSession({ token: sessionToken });
      if (res.error) {
        setError(res.error.message || "Could not sign out that device.");
        return;
      }
      setNotice("That device has been signed out.");
      await loadAccountData();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleRevokeOtherSessions() {
    setBusyAction("revoke-others");
    setError(null);
    setNotice(null);
    try {
      const res = await authClient.revokeOtherSessions();
      if (res.error) {
        setError(res.error.message || "Could not sign out other devices.");
        return;
      }
      setNotice("All other devices have been signed out.");
      await loadAccountData();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleUnlinkAccount(providerLabel: string, accountId: string) {
    setBusyAction(`unlink-${accountId}`);
    setError(null);
    setNotice(null);
    try {
      const res = await authClient.unlinkAccount({ accountId });
      if (res.error) {
        setError(
          res.error.message ||
            "Add another sign-in option before disconnecting your only one."
        );
        return;
      }
      setNotice(`Disconnected ${providerLabel} from your account.`);
      await loadAccountData();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSelfRoleSwitch(nextRole: "student" | "parent") {
    setBusyAction(`role-${nextRole}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/auth-meta", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set_self_role", role: nextRole }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error || "Could not switch account mode right now.");
        return;
      }
      setConfirmRoleSwitch(null);
      await refreshSession();
      setNotice(
        `Switched your account mode to ${getRoleDisplayLabel(nextRole)}.`
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAdminSetRole(
    targetUserId: string,
    nextRole: Go4GuruRole
  ) {
    setBusyAction(`admin-role-${targetUserId}`);
    setError(null);
    setNotice(null);
    try {
      const res = await authClient.admin.setRole({
        userId: targetUserId,
        role: nextRole,
      });
      if (res.error) {
        setError(res.error.message || "Could not update user role.");
        return;
      }
      setNotice(`Role updated to ${getRoleDisplayLabel(nextRole)}.`);
      await loadAccountData();
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSignOut() {
    await clearSession();
    router.push("/login");
  }

  function toggleDeviceDetails(id: string) {
    setExpandedDeviceIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  if (initializing || !user) {
    return (
      <main
        id="main-content"
        className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12"
      >
        <div className="w-full max-w-md">
          <LoadingCard message="Opening your account settings..." />
        </div>
      </main>
    );
  }

  const workspaceHref = getDefaultRedirectForRole(user.roles);

  const navTabs: Array<{
    id: AccountTab;
    label: string;
    helper: string;
    count?: number;
  }> = [
    {
      id: "profile",
      label: "Profile & Learning",
      helper: "Name, email & study setup",
    },
    {
      id: "security",
      label: "Sign-In & Security",
      helper: "Google, password & checkup",
    },
    {
      id: "devices",
      label: "Your Devices",
      helper: "Signed-in browsers",
      count: sessions.length,
    },
    {
      id: "role",
      label: "Account Mode",
      helper: getRoleDisplayLabel(primaryRole),
    },
    ...(isAdmin
      ? [
          {
            id: "team" as const,
            label: "Team Directory",
            helper: "Assign roles",
            count: adminUsers.length,
          },
        ]
      : []),
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Clean 3-Zone Top Header Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/90 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          <Link
            href={workspaceHref}
            className="inline-flex shrink-0 items-center gap-2.5 font-display text-base font-bold tracking-tight text-[#0B104A] whitespace-nowrap"
          >
            <Go4GuruMark className="h-7 w-7" />
            <span>Go4Guru</span>
          </Link>

          <nav
            aria-label="Workspace shortcuts"
            className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex"
          >
            <Link
              href={workspaceHref}
              className="whitespace-nowrap shrink-0 transition hover:text-[#0B104A]"
            >
              Dashboard
            </Link>
            <Link
              href="/whiteboard"
              className="whitespace-nowrap shrink-0 transition hover:text-[#0B104A]"
            >
              Whiteboard
            </Link>
            <Link
              href="/practice"
              className="whitespace-nowrap shrink-0 transition hover:text-[#0B104A]"
            >
              Practice
            </Link>
            <Link
              href="/languages"
              className="whitespace-nowrap shrink-0 transition hover:text-[#0B104A]"
            >
              Languages
            </Link>
          </nav>

          <Link
            href={workspaceHref}
            className="shrink-0 whitespace-nowrap rounded-lg bg-[#0B104A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#17217A]"
          >
            Back to Workspace
          </Link>
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10"
      >
        {/* Friendly Identity Banner (Single Elevation, Zero Pills) */}
        <section className="flex flex-col justify-between gap-5 border-b border-slate-200 pb-7 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div
              aria-hidden="true"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#0B104A] font-display text-lg font-bold text-white"
            >
              {getInitials(user.display_name)}
            </div>
            <div className="min-w-0">
              <h1 className="truncate font-display text-2xl font-bold tracking-tight text-[#0B104A] sm:text-[26px]">
                {user.display_name}
              </h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-slate-600">
                <span className="truncate">{user.email}</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span>{getRoleDisplayLabel(primaryRole)}</span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <span
                  className={
                    emailVerified
                      ? "font-medium text-emerald-700"
                      : "font-medium text-amber-700"
                  }
                >
                  {emailVerified ? "Email verified" : "Email not verified yet"}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="self-start whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-400 hover:text-[#0B104A] sm:self-center"
          >
            Sign out
          </button>
        </section>

        {/* Feedback Banners */}
        <div className="mt-6 space-y-3">
          {welcome ? (
            <div
              role="status"
              className="rounded-xl border border-[#1D4ED8]/20 bg-[#EEF2FF] px-4 py-3.5 text-sm text-[#0B104A]"
            >
              Welcome to Go4Guru, <strong>{user.display_name}</strong>. Your
              account is ready — personalize your profile below or jump straight
              into your{" "}
              <Link
                href={workspaceHref}
                className="font-semibold text-[#1D4ED8] underline underline-offset-2"
              >
                learning dashboard
              </Link>
              .
            </div>
          ) : null}

          {notice ? (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
            >
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                aria-label="Dismiss notice"
                className="text-xs font-semibold text-emerald-800 hover:underline"
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {error ? (
            <ErrorBanner title="Something went wrong" message={error} />
          ) : null}
        </div>

        {/* Mobile Segmented Tab Bar */}
        <div
          role="tablist"
          aria-label="Account sections"
          className="mt-6 grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/70 p-1.5 sm:flex sm:flex-wrap lg:hidden"
        >
          {navTabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-white text-[#0B104A] shadow-xs"
                    : "text-slate-600 hover:text-[#0B104A]"
                }`}
              >
                <span className="truncate">{tab.label}</span>
                {typeof tab.count === "number" ? (
                  <span className="font-mono tabular-nums text-slate-400">
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {/* Desktop 2-Column Workspace */}
        <div className="mt-7 grid items-start gap-8 lg:grid-cols-[232px_minmax(0,1fr)]">
          {/* Left Settings Rail (Desktop) */}
          <nav
            aria-label="Account settings navigation"
            className="hidden space-y-1 lg:block"
          >
            {navTabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-left transition ${
                    active
                      ? "bg-white font-semibold text-[#0B104A] shadow-xs ring-1 ring-slate-200"
                      : "text-slate-600 hover:bg-white/70 hover:text-[#0B104A]"
                  }`}
                >
                  <div>
                    <p className="text-sm">{tab.label}</p>
                    <p className="mt-0.5 text-xs font-normal text-slate-500">
                      {tab.helper}
                    </p>
                  </div>
                  {typeof tab.count === "number" ? (
                    <span className="font-mono text-xs font-semibold text-slate-400 tabular-nums">
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          {/* Right Focused Content Panel */}
          <div className="space-y-6">
            {/* TAB 1: PROFILE & LEARNING */}
            {activeTab === "profile" ? (
              <>
                <section className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0B104A]">
                        Personal details
                      </h2>
                      <p className="mt-0.5 text-sm text-slate-600">
                        This is how Go4Guru greets you on your dashboard and live
                        whiteboard.
                      </p>
                    </div>
                  </div>

                  {/* Friendly 1-click suggestion when Google pulled roll-number name */}
                  {suggestedCleanName && !editingName ? (
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#EEF2FF]/70 px-4 py-3 text-sm">
                      <p className="text-[#0B104A]">
                        Want a friendlier display name? Switch{" "}
                        <span className="font-medium text-slate-600">
                          {user.display_name}
                        </span>{" "}
                        to <strong>{suggestedCleanName}</strong>.
                      </p>
                      <button
                        type="button"
                        disabled={busyAction === "save-name"}
                        onClick={() => void saveDisplayName(suggestedCleanName)}
                        className="shrink-0 whitespace-nowrap rounded-lg bg-[#0B104A] px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-[#17217A] disabled:opacity-60"
                      >
                        {busyAction === "save-name"
                          ? "Updating..."
                          : `Use "${suggestedCleanName}"`}
                      </button>
                    </div>
                  ) : null}

                  <div className="mt-5 divide-y divide-slate-100">
                    {/* Display Name Row */}
                    <div className="py-4 first:pt-0">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-xs font-medium text-slate-500">
                            Display name
                          </p>
                          {!editingName ? (
                            <p className="mt-1 text-base font-semibold text-slate-900">
                              {user.display_name}
                            </p>
                          ) : null}
                        </div>

                        {!editingName ? (
                          <button
                            type="button"
                            onClick={() => {
                              setNameInput(
                                suggestedCleanName ?? user.display_name
                              );
                              setNameError(null);
                              setEditingName(true);
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                          >
                            Edit name
                          </button>
                        ) : null}
                      </div>

                      {editingName ? (
                        <form
                          onSubmit={handleNameFormSubmit}
                          className="mt-3 space-y-2.5"
                        >
                          <label
                            htmlFor="account-display-name"
                            className="sr-only"
                          >
                            New display name
                          </label>
                          <div className="flex flex-col gap-2 sm:flex-row">
                            <input
                              id="account-display-name"
                              type="text"
                              value={nameInput}
                              onChange={(e) => {
                                setNameInput(e.target.value);
                                if (nameError) setNameError(null);
                              }}
                              placeholder="e.g. Swayam Gupta"
                              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                            />
                            <div className="flex items-center gap-2">
                              <button
                                type="submit"
                                disabled={busyAction === "save-name"}
                                className="rounded-xl bg-[#0B104A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#17217A] disabled:opacity-60"
                              >
                                {busyAction === "save-name"
                                  ? "Saving..."
                                  : "Save name"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingName(false);
                                  setNameError(null);
                                }}
                                className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                          {nameError ? (
                            <p
                              role="alert"
                              className="text-xs font-medium text-rose-700"
                            >
                              {nameError}
                            </p>
                          ) : (
                            <p className="text-xs text-slate-500">
                              Use letters and spaces only so your tutor greets
                              you naturally.
                            </p>
                          )}
                        </form>
                      ) : null}
                    </div>

                    {/* Email Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                      <div>
                        <p className="text-xs font-medium text-slate-500">
                          Email address
                        </p>
                        <p className="mt-1 text-base font-medium text-slate-900">
                          {user.email}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {emailVerified
                            ? "Confirmed — used for sign-in and password recovery."
                            : "Unconfirmed — confirm your email so you never lose access."}
                        </p>
                      </div>

                      {emailVerified ? (
                        <span className="text-xs font-semibold text-emerald-700">
                          ✓ Verified
                        </span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          {meta?.pendingVerificationUrl ? (
                            <a
                              href={meta.pendingVerificationUrl}
                              className="rounded-lg bg-[#0B104A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#17217A]"
                            >
                              Verify now
                            </a>
                          ) : null}
                          <button
                            type="button"
                            disabled={busyAction === "verify"}
                            onClick={() => void handleSendVerification()}
                            className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                          >
                            {busyAction === "verify"
                              ? "Sending..."
                              : "Send verification link"}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </section>

                {/* Learning Profile Summary */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0B104A]">
                        Your learning setup
                      </h2>
                      <p className="mt-0.5 text-sm text-slate-600">
                        Used to personalize chapters, practice quizzes, and
                        whiteboard lessons.
                      </p>
                    </div>
                    <Link
                      href="/onboarding"
                      className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap"
                    >
                      Edit study preferences →
                    </Link>
                  </div>

                  {learningProfile ? (
                    <dl className="mt-5 grid gap-5 border-t border-slate-100 pt-5 text-sm sm:grid-cols-2">
                      <div>
                        <dt className="text-xs font-medium text-slate-500">
                          Class &amp; Board
                        </dt>
                        <dd className="mt-1 font-semibold text-slate-900">
                          {[learningProfile.gradeLabel, learningProfile.board]
                            .filter(Boolean)
                            .join(" · ") || "Not set yet"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-slate-500">
                          Primary Teaching Language
                        </dt>
                        <dd className="mt-1 font-semibold text-slate-900">
                          {learningProfile.primaryLanguage || "English"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-slate-500">
                          Subjects
                        </dt>
                        <dd className="mt-1 font-medium text-slate-800">
                          {learningProfile.subjects &&
                          learningProfile.subjects.length > 0
                            ? learningProfile.subjects.join(", ")
                            : "Mathematics, Science, English"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs font-medium text-slate-500">
                          School &amp; City
                        </dt>
                        <dd className="mt-1 font-medium text-slate-800">
                          {[learningProfile.schoolName, learningProfile.city]
                            .filter(Boolean)
                            .join(", ") || "Not added yet"}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5 text-sm">
                      <p className="text-slate-600">
                        You haven&apos;t customized your class, subjects, or
                        preferred language yet.
                      </p>
                      <Link
                        href="/onboarding"
                        className="rounded-lg bg-[#EEF2FF] px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                      >
                        Personalize learning profile
                      </Link>
                    </div>
                  )}
                </section>

                {/* Plain-English Account Checkup */}
                <section className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0B104A]">
                        Account checkup
                      </h2>
                      <p className="mt-0.5 text-sm text-slate-600">
                        {checkup.headline}
                      </p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                      {checkup.completedCount}/{checkup.totalCount} complete
                    </span>
                  </div>

                  <ul className="mt-4 divide-y divide-slate-100">
                    {checkup.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900">
                            <span
                              className={
                                item.done
                                  ? "mr-2 text-emerald-600"
                                  : "mr-2 text-amber-600"
                              }
                              aria-hidden="true"
                            >
                              {item.done ? "✓" : "○"}
                            </span>
                            {item.label}
                          </p>
                          <p className="mt-0.5 pl-5 text-xs text-slate-500">
                            {item.detail}
                          </p>
                        </div>
                        {!item.done && item.actionTab && item.actionLabel ? (
                          <button
                            type="button"
                            onClick={() => {
                              if (item.id === "profile_name") {
                                setNameInput(
                                  suggestedCleanName ?? user.display_name
                                );
                                setEditingName(true);
                              } else {
                                setActiveTab(item.actionTab!);
                              }
                            }}
                            className="shrink-0 whitespace-nowrap text-xs font-semibold text-[#1D4ED8] hover:underline"
                          >
                            {item.actionLabel} →
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            ) : null}

            {/* TAB 2: SIGN-IN & SECURITY */}
            {activeTab === "security" ? (
              <>
                <section className="rounded-2xl border border-slate-200 bg-white p-6">
                  <h2 className="font-display text-lg font-bold text-[#0B104A]">
                    How you sign in
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Connect Google for 1-click access or keep email &amp;
                    password as a backup.
                  </p>

                  {loadingData ? (
                    <p className="mt-5 text-sm text-slate-500">
                      Loading your connected sign-in options...
                    </p>
                  ) : (
                    <ul className="mt-5 divide-y divide-slate-100">
                      {accounts.map((acc) => {
                        const isGoogle = acc.providerId === "google";
                        const label = isGoogle
                          ? "Google Sign-In"
                          : acc.providerId === "credential"
                            ? "Email & Password"
                            : acc.providerId;
                        const description = isGoogle
                          ? `Connected with ${user.email}`
                          : "Sign in anytime with your email and password";

                        return (
                          <li
                            key={acc.id}
                            className="flex flex-wrap items-center justify-between gap-3 py-4"
                          >
                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {label}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {description}
                              </p>
                            </div>
                            {accounts.length > 1 ? (
                              <button
                                type="button"
                                disabled={
                                  busyAction === `unlink-${acc.accountId}`
                                }
                                onClick={() =>
                                  void handleUnlinkAccount(label, acc.accountId)
                                }
                                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                              >
                                {busyAction === `unlink-${acc.accountId}`
                                  ? "Removing..."
                                  : "Disconnect"}
                              </button>
                            ) : (
                              <span className="text-xs font-semibold text-emerald-700">
                                Primary sign-in
                              </span>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {!hasGoogleLinked ? (
                    <div className="mt-5 border-t border-slate-100 pt-5">
                      <GoogleAuthButton
                        mode="link"
                        callbackURL="/account?tab=security"
                        googleConfigured={meta ? meta.googleConfigured : null}
                        onSuccess={() => {
                          setNotice("Google Sign-In is now connected.");
                          void loadAccountData();
                        }}
                        onError={(msg) => setError(msg)}
                      />
                    </div>
                  ) : null}
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="max-w-lg">
                      <h2 className="font-display text-lg font-bold text-[#0B104A]">
                        Password &amp; account recovery
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">
                        {hasPasswordLinked
                          ? "Update your password anytime or send yourself a secure reset link."
                          : "You currently sign in with Google. You can also set a backup password using the reset flow."}
                      </p>
                    </div>
                    <Link
                      href="/forgot-password"
                      className="shrink-0 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0B104A] transition hover:bg-slate-50"
                    >
                      {hasPasswordLinked
                        ? "Change password"
                        : "Set a backup password"}
                    </Link>
                  </div>
                </section>
              </>
            ) : null}

            {/* TAB 3: YOUR DEVICES */}
            {activeTab === "devices" ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B104A]">
                      Where you&apos;re signed in
                    </h2>
                    <p className="mt-0.5 text-sm text-slate-600">
                      See every browser currently logged into your account. Don&apos;t
                      recognize one? Sign it out with a single click.
                    </p>
                  </div>

                  {sessions.length > 1 ? (
                    <button
                      type="button"
                      disabled={busyAction === "revoke-others"}
                      onClick={() => void handleRevokeOtherSessions()}
                      className="shrink-0 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
                    >
                      {busyAction === "revoke-others"
                        ? "Signing out..."
                        : "Sign out all other devices"}
                    </button>
                  ) : null}
                </div>

                {loadingData ? (
                  <p className="mt-5 text-sm text-slate-500">
                    Checking your active devices...
                  </p>
                ) : sessions.length === 0 ? (
                  <p className="mt-5 text-sm text-slate-600">
                    Only this browser session is active right now.
                  </p>
                ) : (
                  <ul className="mt-5 divide-y divide-slate-100">
                    {sessions.map((s) => {
                      const isCurrent = sessionId ? s.id === sessionId : false;
                      const device = parseFriendlyDevice(s.userAgent);
                      const expiry = formatFriendlyExpiry(s.expiresAt);
                      const friendlyIp = formatFriendlyIp(s.ipAddress);
                      const showTech = expandedDeviceIds.has(s.id);

                      return (
                        <li key={s.id} className="py-4">
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="text-sm font-semibold text-slate-900">
                                  {device.deviceName}
                                </p>
                                {isCurrent ? (
                                  <span className="text-xs font-semibold text-emerald-700">
                                    · This device
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {device.deviceType} · {friendlyIp} · {expiry}
                              </p>
                            </div>

                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() => toggleDeviceDetails(s.id)}
                                aria-expanded={showTech}
                                className="text-xs font-medium text-slate-500 hover:text-[#0B104A]"
                              >
                                {showTech ? "Hide details" : "Details"}
                              </button>
                              {!isCurrent ? (
                                <button
                                  type="button"
                                  disabled={busyAction === `revoke-${s.token}`}
                                  onClick={() =>
                                    void handleRevokeSession(s.token)
                                  }
                                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                                >
                                  {busyAction === `revoke-${s.token}`
                                    ? "Signing out..."
                                    : "Sign out"}
                                </button>
                              ) : null}
                            </div>
                          </div>

                          {showTech ? (
                            <div className="mt-3 rounded-xl bg-slate-50 px-3.5 py-2.5 font-mono text-[11px] text-slate-600">
                              <p>Network: {s.ipAddress || "Hidden"}</p>
                              <p className="mt-1 break-all">
                                Browser info: {s.userAgent || "Not provided"}
                              </p>
                            </div>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            ) : null}

            {/* TAB 4: ACCOUNT MODE (ROLE) */}
            {activeTab === "role" ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <h2 className="font-display text-lg font-bold text-[#0B104A]">
                  How you use Go4Guru
                </h2>
                <p className="mt-0.5 text-sm text-slate-600">
                  Your account mode shapes your home dashboard and available
                  tools.
                </p>

                {isSelfRegistrationRoleAllowed(primaryRole) ? (
                  <>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      {(
                        [
                          {
                            id: "student" as const,
                            title: "Student mode",
                            summary:
                              "Best for learners studying chapters, solving practice sets, and using the live whiteboard.",
                            highlights: [
                              "Interactive Whiteboard & Voice Tutor",
                              "Chapter mastery, quizzes & mock exams",
                              "Daily study plan & spaced repetition",
                            ],
                          },
                          {
                            id: "parent" as const,
                            title: "Parent / Guardian mode",
                            summary:
                              "Best for family members following progress summaries and supporting study habits.",
                            highlights: [
                              "Weekly learning progress overview",
                              "Study streaks & completed milestones",
                              "Privacy-first guardian summary view",
                            ],
                          },
                        ] as const
                      ).map((option) => {
                        const isSelected = primaryRole === option.id;
                        return (
                          <div
                            key={option.id}
                            className={`flex flex-col justify-between rounded-xl border p-5 transition ${
                              isSelected
                                ? "border-[#0B104A] bg-[#F8FAFF]"
                                : "border-slate-200 bg-white hover:border-slate-300"
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <h3 className="text-sm font-bold text-[#0B104A]">
                                  {option.title}
                                </h3>
                                {isSelected ? (
                                  <span className="text-xs font-semibold text-[#1D4ED8]">
                                    Active
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                                {option.summary}
                              </p>
                              <ul className="mt-3 space-y-1.5 text-xs text-slate-700">
                                {option.highlights.map((pt) => (
                                  <li key={pt}>· {pt}</li>
                                ))}
                              </ul>
                            </div>

                            <div className="mt-5">
                              {isSelected ? (
                                <p className="text-xs font-semibold text-slate-500">
                                  Currently selected
                                </p>
                              ) : confirmRoleSwitch === option.id ? (
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={busyAction !== null}
                                    onClick={() =>
                                      void handleSelfRoleSwitch(option.id)
                                    }
                                    className="rounded-lg bg-[#0B104A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#17217A] disabled:opacity-60"
                                  >
                                    {busyAction === `role-${option.id}`
                                      ? "Switching..."
                                      : "Confirm switch"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRoleSwitch(null)}
                                    className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setConfirmRoleSwitch(option.id)
                                  }
                                  className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0B104A] transition hover:bg-slate-50"
                                >
                                  Switch to {option.title}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <p className="mt-5 text-xs text-slate-500">
                      Need a Teacher, Mentor, or School Admin account? Ask your
                      school administrator to enable educator access for{" "}
                      <strong>{user.email}</strong>.
                    </p>
                  </>
                ) : (
                  <div className="mt-5 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                    Your account currently has{" "}
                    <strong>{getRoleDisplayLabel(primaryRole)}</strong> access.
                    Educator and administrator permissions are managed by your
                    institution administrator.
                  </div>
                )}
              </section>
            ) : null}

            {/* TAB 5: ADMIN DIRECTORY */}
            {activeTab === "team" && isAdmin ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B104A]">
                      Team &amp; user roles
                    </h2>
                    <p className="mt-0.5 text-sm text-slate-600">
                      Search members and update workspace permissions.
                    </p>
                  </div>
                  <input
                    type="search"
                    value={adminSearch}
                    onChange={(e) => setAdminSearch(e.target.value)}
                    placeholder="Search by name or email..."
                    aria-label="Search users"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none sm:w-64"
                  />
                </div>

                {filteredAdminUsers.length === 0 ? (
                  <p className="mt-5 text-sm text-slate-500">
                    No matching users found.
                  </p>
                ) : (
                  <div className="mt-5 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                        <tr>
                          <th className="py-2.5 pr-4">Member</th>
                          <th className="py-2.5 pr-4">Email status</th>
                          <th className="py-2.5">Workspace role</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredAdminUsers.map((row) => (
                          <tr key={row.id}>
                            <td className="py-3 pr-4">
                              <p className="font-semibold text-slate-900">
                                {row.name}
                              </p>
                              <p className="text-xs text-slate-500">
                                {row.email}
                              </p>
                            </td>
                            <td className="py-3 pr-4 text-xs">
                              <span
                                className={
                                  row.emailVerified
                                    ? "font-medium text-emerald-700"
                                    : "font-medium text-amber-700"
                                }
                              >
                                {row.emailVerified ? "Verified" : "Pending"}
                              </span>
                            </td>
                            <td className="py-3">
                              <select
                                aria-label={`Assign role for ${row.email}`}
                                value={row.role || "student"}
                                disabled={busyAction === `admin-role-${row.id}`}
                                onChange={(e) =>
                                  void handleAdminSetRole(
                                    row.id,
                                    e.target.value as Go4GuruRole
                                  )
                                }
                                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                              >
                                {GO4GURU_ROLES.map((r) => (
                                  <option key={r} value={r}>
                                    {getRoleDisplayLabel(r)}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ) : null}
          </div>
        </div>
      </main>
    </div>
  );
}
