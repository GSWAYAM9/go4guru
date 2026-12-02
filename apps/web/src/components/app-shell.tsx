"use client";

import { StatusBadge } from "@go4guru/ui";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { fetchMeProfile } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";

const PRIVILEGED_ROLES = new Set([
  "content_admin",
  "academic_reviewer",
  "platform_admin",
]);

type NavLink = { href: string; label: string; description?: string };
type NavGroup = { id: string; label: string; items: NavLink[] };
type NavEntry = { kind: "link"; link: NavLink } | { kind: "group"; group: NavGroup };

function isActivePath(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function initialsOf(name?: string | null) {
  if (!name) return "U";
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((p) => p[0]?.toUpperCase() ?? "").join("") || "U";
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 20 20"
      className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
      fill="currentColor"
    >
      <path
        fillRule="evenodd"
        d="M5.23 7.21a.75.75 0 011.06.02L10 11.06l3.71-3.83a.75.75 0 111.08 1.04l-4.25 4.39a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, token, mfaRequired, clearSession } = useAuth();
  // Roles the API actually grants this session (ADR-013). A Google/Better Auth account marked
  // platform_admin is a student in the API until it signs in with TOTP MFA, so workspace menus
  // follow these effective roles rather than offering pages that would answer 403.
  const [apiRoles, setApiRoles] = useState<string[] | null>(null);
  useEffect(() => {
    let active = true;
    setApiRoles(null);
    if (!token) return;
    fetchMeProfile(token)
      .then((me) => {
        if (active) setApiRoles(me.roles);
      })
      .catch(() => {
        if (active) setApiRoles([]);
      });
    return () => {
      active = false;
    };
  }, [token]);
  const { preferences, capabilities, isRtl, t } = useLanguage();

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

  // Close any open menu on navigation, outside click, or Escape
  useEffect(() => {
    setOpenMenu(null);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    function onPointerDown(e: MouseEvent) {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const activeUiLang = capabilities.find(
    (c) => c.language_code === preferences.ui_language
  );
  const languageLabel = activeUiLang
    ? activeUiLang.language_code.toUpperCase()
    : preferences.ui_language.toUpperCase();

  const roles = user?.roles ?? [];
  const workspaceRoles = apiRoles ?? [];
  const isPrivileged = workspaceRoles.some((r) => PRIVILEGED_ROLES.has(r));
  const isTeacher = workspaceRoles.some((r) =>
    ["teacher", "school_admin", "platform_admin"].includes(r)
  );
  const isMentor = workspaceRoles.some((r) =>
    ["mentor", "school_admin", "platform_admin"].includes(r)
  );
  const isParent = workspaceRoles.some((r) => ["parent", "platform_admin"].includes(r));
  const isOrgAdmin = workspaceRoles.some((r) =>
    ["school_admin", "platform_admin"].includes(r)
  );
  const isParentOnly = roles.length === 1 && roles[0] === "parent";
  const isStudent = roles.includes("student");
  const isLearner =
    Boolean(user) &&
    !isParentOnly &&
    (isStudent || isPrivileged || roles.some((r) => PRIVILEGED_ROLES.has(r)));

  // ── Information architecture ────────────────────────────────────────────
  const learnGroup: NavGroup = {
    id: "learn",
    label: t("nav.group.learn", "Learn"),
    items: [
      { href: "/tutor", label: t("nav.tutor", "AI Tutor"), description: t("nav.desc.tutor", "Ask anything, get step-by-step help") },
      { href: "/whiteboard", label: t("nav.whiteboard", "Whiteboard"), description: t("nav.desc.whiteboard", "Live AI lessons with voice doubts") },
      { href: "/classroom", label: t("nav.classroom", "Live Classroom"), description: t("nav.desc.classroom", "Join scheduled interactive classes") },
      { href: "/curriculum", label: t("nav.curriculum", "Curriculum"), description: t("nav.desc.curriculum", "Browse chapters by board and class") },
    ],
  };

  const practiceGroup: NavGroup = {
    id: "practice",
    label: t("nav.group.practice", "Practice"),
    items: [
      { href: "/practice", label: t("nav.practice", "Practice"), description: t("nav.desc.practice", "Chapter-wise question practice") },
      { href: "/quizzes", label: t("nav.quizzes", "Quizzes"), description: t("nav.desc.quizzes", "Quick checks on what you learned") },
      { href: "/assessments", label: t("nav.assessments", "Assessments"), description: t("nav.desc.assessments", "Full tests with detailed results") },
      { href: "/exams", label: t("nav.exams", "Exam Prep"), description: t("nav.desc.exams", "NEET, JEE and board mock tests") },
      { href: "/pyq", label: t("nav.pyq", "PYQ & NCERT Bank"), description: t("nav.desc.pyq", "Previous-year and NCERT questions") },
      { href: "/homework", label: t("nav.homework", "Homework AI"), description: t("nav.desc.homework", "Upload homework for AI feedback") },
    ],
  };

  const progressGroup: NavGroup = {
    id: "progress",
    label: t("nav.group.progress", "My Progress"),
    items: [
      { href: "/adaptive", label: t("nav.adaptive", "Adaptive Mastery"), description: t("nav.desc.adaptive", "Personalised next-best topics") },
      { href: "/revision", label: t("nav.revision", "Revision & Plan"), description: t("nav.desc.revision", "Spaced revision and study plan") },
      { href: "/analytics", label: t("nav.analytics", "Analytics"), description: t("nav.desc.analytics", "Scores, streaks and weak areas") },
      { href: "/notes", label: t("nav.notes", "Notes & Saved"), description: t("nav.desc.notes", "Your notes and bookmarks") },
    ],
  };

  const workspaceItems: NavLink[] = [
    ...(isTeacher ? [{ href: "/teacher", label: t("nav.teacher", "Teacher Hub"), description: t("nav.desc.teacher", "Classes, grading and assignments") }] : []),
    ...(isMentor ? [{ href: "/mentor", label: t("nav.mentor", "Mentor Hub"), description: t("nav.desc.mentor", "Guide and track your mentees") }] : []),
    ...(isParent && !isParentOnly ? [{ href: "/parent", label: t("nav.parent", "Parent Portal"), description: t("nav.desc.parent", "Your child's progress summary") }] : []),
    ...(isOrgAdmin ? [{ href: "/institution", label: t("nav.institution", "Institution"), description: t("nav.desc.institution", "Manage school, staff and students") }] : []),
    ...(isPrivileged ? [{ href: "/admin", label: t("nav.admin", "Admin Studio"), description: t("nav.desc.admin", "Content and platform administration") }] : []),
    ...(isPrivileged ? [{ href: "/content-studio", label: t("nav.contentStudio", "Content Studio"), description: t("nav.desc.contentStudio", "Generate verified practice questions") }] : []),
  ];

  const entries: NavEntry[] = [];
  if (isLearner) {
    entries.push({ kind: "link", link: { href: "/dashboard", label: t("nav.dashboard", "Dashboard") } });
    entries.push({ kind: "group", group: learnGroup });
    entries.push({ kind: "group", group: practiceGroup });
    entries.push({ kind: "group", group: progressGroup });
  } else if (isParentOnly) {
    entries.push({ kind: "link", link: { href: "/parent", label: t("nav.parent", "Parent Portal") } });
    entries.push({ kind: "link", link: { href: "/curriculum", label: t("nav.curriculum", "Curriculum") } });
  } else {
    // Public / signed-out
    entries.push({ kind: "link", link: { href: "/curriculum", label: t("nav.curriculum", "Curriculum") } });
    entries.push({ kind: "link", link: { href: "/pyq", label: t("nav.pyq", "PYQ & NCERT Bank") } });
  }
  if (workspaceItems.length > 0) {
    entries.push({
      kind: "group",
      group: { id: "workspaces", label: t("nav.group.workspaces", "Workspaces"), items: workspaceItems },
    });
  }

  async function handleLogout() {
    await clearSession();
    router.push("/login");
  }

  if (
    pathname === "/" ||
    pathname === "/onboarding" ||
    pathname === "/dashboard" ||
    pathname === "/whiteboard" ||
    pathname === "/account"
  ) {
    return (
      <div className="flex min-h-screen flex-col" dir={isRtl ? "rtl" : "ltr"}>
        {children}
      </div>
    );
  }

  const linkBase =
    "inline-flex h-9 items-center gap-1 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]";
  const linkIdle = "text-slate-600 hover:bg-slate-100 hover:text-slate-900";
  const linkActive = "bg-[#EEF2FF] text-[#0B104A]";

  return (
    <div className="flex min-h-screen flex-col" dir={isRtl ? "rtl" : "ltr"}>
      <nav
        ref={navRef}
        aria-label="Primary Navigation"
        className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur supports-[backdrop-filter]:bg-white/75"
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
          {/* Brand */}
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2 text-lg font-bold tracking-tight text-[#0B104A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            <img
              src="/assets/aistudio/image_2e20d262.png"
              alt="Go4Guru"
              referrerPolicy="no-referrer"
              className="h-7 w-16 rounded bg-[#090B46] object-cover object-center"
            />
            <span className="font-display">Go4Guru</span>
          </Link>

          {/* Desktop primary nav */}
          <ul className="hidden flex-1 items-center gap-1 lg:flex">
            {entries.map((entry) => {
              if (entry.kind === "link") {
                const active = isActivePath(pathname, entry.link.href);
                return (
                  <li key={entry.link.href}>
                    <Link
                      href={entry.link.href}
                      aria-current={active ? "page" : undefined}
                      className={`${linkBase} ${active ? linkActive : linkIdle}`}
                    >
                      {entry.link.label}
                    </Link>
                  </li>
                );
              }
              const { group } = entry;
              const open = openMenu === group.id;
              const groupActive = group.items.some((i) => isActivePath(pathname, i.href));
              return (
                <li key={group.id} className="relative">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`nav-menu-${group.id}`}
                    onClick={() => setOpenMenu(open ? null : group.id)}
                    className={`${linkBase} ${groupActive || open ? linkActive : linkIdle}`}
                  >
                    {group.label}
                    <Chevron open={open} />
                  </button>
                  {open && (
                    <div
                      id={`nav-menu-${group.id}`}
                      className="absolute left-0 top-full mt-2 w-80 rounded-xl border border-slate-200 bg-white p-2 shadow-lg ring-1 ring-black/5"
                    >
                      <ul className="flex flex-col">
                        {group.items.map((item) => {
                          const active = isActivePath(pathname, item.href);
                          return (
                            <li key={item.href}>
                              <Link
                                href={item.href}
                                aria-current={active ? "page" : undefined}
                                className={`flex flex-col rounded-lg px-3 py-2 transition ${
                                  active ? "bg-[#EEF2FF]" : "hover:bg-slate-50"
                                }`}
                              >
                                <span className={`text-sm font-semibold ${active ? "text-[#0B104A]" : "text-slate-800"}`}>
                                  {item.label}
                                </span>
                                {item.description && (
                                  <span className="text-xs text-slate-500">{item.description}</span>
                                )}
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {/* Right-side actions */}
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/languages"
              title={t("nav.languages", "Languages")}
              className="hidden h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 sm:inline-flex"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" />
              </svg>
              {languageLabel}
            </Link>

            {user ? (
              <div className="relative hidden lg:block">
                <button
                  type="button"
                  aria-expanded={openMenu === "account"}
                  aria-controls="nav-menu-account"
                  onClick={() => setOpenMenu(openMenu === "account" ? null : "account")}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-slate-200 bg-white pl-1 pr-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#0B104A] text-xs font-bold text-white">
                    {initialsOf(user.display_name)}
                  </span>
                  <span className="max-w-[10rem] truncate">{user.display_name}</span>
                  <Chevron open={openMenu === "account"} />
                </button>
                {openMenu === "account" && (
                  <div
                    id="nav-menu-account"
                    className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-lg ring-1 ring-black/5"
                  >
                    <div className="border-b border-slate-100 px-3 pb-3 pt-1">
                      <p className="truncate text-sm font-semibold text-slate-900">{user.display_name}</p>
                      <div className="mt-1">
                        <StatusBadge tone={mfaRequired ? "degraded" : "neutral"}>
                          {user.roles[0] ?? "user"}
                          {mfaRequired ? " (MFA Pending)" : ""}
                        </StatusBadge>
                      </div>
                    </div>
                    <ul className="py-1 text-sm">
                      <li>
                        <Link href="/account" className="block rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-50">
                          {t("nav.account", "Account settings")}
                        </Link>
                      </li>
                      <li>
                        <Link href="/languages" className="block rounded-lg px-3 py-2 text-slate-700 hover:bg-slate-50">
                          {t("nav.languages", "Languages")}
                        </Link>
                      </li>
                    </ul>
                    <div className="border-t border-slate-100 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleLogout()}
                        className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                      >
                        {t("auth.sign_out", "Sign Out")}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden items-center gap-2 lg:flex">
                <Link
                  href="/login"
                  className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  {t("auth.sign_in", "Sign In")}
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-9 items-center rounded-lg bg-[#0B104A] px-4 text-sm font-semibold text-white hover:bg-[#17217A]"
                >
                  {t("auth.register", "Register")}
                </Link>
              </div>
            )}

            {/* Mobile menu toggle */}
            <button
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="nav-mobile-panel"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 lg:hidden"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                {mobileOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile panel */}
        {mobileOpen && (
          <div id="nav-mobile-panel" className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-slate-200 bg-white px-4 pb-6 pt-3 lg:hidden">
            {entries.map((entry) =>
              entry.kind === "link" ? (
                <Link
                  key={entry.link.href}
                  href={entry.link.href}
                  className={`block rounded-lg px-3 py-2.5 text-sm font-semibold ${
                    isActivePath(pathname, entry.link.href) ? "bg-[#EEF2FF] text-[#0B104A]" : "text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  {entry.link.label}
                </Link>
              ) : (
                <div key={entry.group.id} className="mt-4">
                  <p className="px-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {entry.group.label}
                  </p>
                  {entry.group.items.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`block rounded-lg px-3 py-2 text-sm ${
                        isActivePath(pathname, item.href) ? "bg-[#EEF2FF] font-semibold text-[#0B104A]" : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              )
            )}

            <div className="mt-5 border-t border-slate-100 pt-4">
              {user ? (
                <div className="flex items-center justify-between gap-3">
                  <Link href="/account" className="flex min-w-0 items-center gap-2">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0B104A] text-xs font-bold text-white">
                      {initialsOf(user.display_name)}
                    </span>
                    <span className="truncate text-sm font-medium text-slate-800">{user.display_name}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="shrink-0 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-rose-600 hover:bg-rose-50"
                  >
                    {t("auth.sign_out", "Sign Out")}
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Link href="/login" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-center text-sm font-medium text-slate-800">
                    {t("auth.sign_in", "Sign In")}
                  </Link>
                  <Link href="/register" className="flex-1 rounded-lg bg-[#0B104A] px-3 py-2 text-center text-sm font-semibold text-white">
                    {t("auth.register", "Register")}
                  </Link>
                </div>
              )}
              <Link href="/languages" className="mt-3 block px-1 text-xs font-medium text-slate-500 hover:text-[#1D4ED8]">
                {t("nav.languages", "Languages")} · {languageLabel}
              </Link>
            </div>
          </div>
        )}
      </nav>

      <div className="flex-1">{children}</div>

      <footer className="border-t border-slate-200 bg-white py-4 text-center text-xs text-slate-500">
        {t(
          "footer.disclaimer",
          "Go4Guru by GO4GURU Inc. (USA & India · www.go4guru.com) — Independent educational platform; not endorsed by or affiliated with NCERT, CBSE, or NTA."
        )}
      </footer>
    </div>
  );
}
