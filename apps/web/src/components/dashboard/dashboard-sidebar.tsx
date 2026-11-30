"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface DashboardSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userName: string;
  gradeLabel: string;
  board: string;
  streakDays: number;
  completedToday: number;
  totalToday: number;
  onOpenFocusReset: () => void;
  onSignOut: () => void;
}

const NAV_LINKS = [
  { href: "/dashboard", label: "Study Desk" },
  { href: "/pyq", label: "PYQ & NCERT Bank" },
  { href: "/exams", label: "Exam Prep" },
  { href: "/analytics", label: "Progress Report" },
  { href: "/parent", label: "Parent Portal" },
  { href: "/revision", label: "Revision & Plan" },
  { href: "/notes", label: "Notes & Saved" },
  { href: "/curriculum", label: "Curriculum" },
  { href: "/tutor", label: "AI Tutor" },
] as const;

function NavIcon({ href }: { href: string }) {
  switch (href) {
    case "/dashboard":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="11" y="3" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="3" y="11" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
          <rect x="11" y="11" width="6" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
    case "/analytics":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M4 16V10M10 16V4M16 16V7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
      );
    case "/parent":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="7.5" cy="6.5" r="2.5" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="13.5" cy="7.5" r="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M3 16c.6-2.5 2.4-4 4.5-4s3.9 1.5 4.5 4M12.5 12.2c1.8.3 3.2 1.5 3.7 3.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "/revision":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M4.5 10a5.5 5.5 0 0 1 9.5-3.8L16 8M15.5 10a5.5 5.5 0 0 1-9.5 3.8L4 12" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "/pyq":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="14" height="14" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M7 7h6M7 10h6M7 13h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "/exams":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="7" stroke="currentColor" strokeWidth="1.6" />
          <path d="M10 6v4l2.5 2.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case "/notes":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M5 3.5h10a1.5 1.5 0 0 1 1.5 1.5v11.5L10 13.5 3.5 16.5V5A1.5 1.5 0 0 1 5 3.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case "/curriculum":
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M3.5 5.5A2 2 0 0 1 5.5 3.5H10v13H5.5a2 2 0 0 0-2 2V5.5ZM16.5 5.5a2 2 0 0 0-2-2H10v13h4.5a2 2 0 0 1 2 2V5.5Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
        </svg>
      );
    default:
      return (
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h7A2.5 2.5 0 0 1 16 5.5v5A2.5 2.5 0 0 1 13.5 13H9l-3.5 3v-3H6.5A2.5 2.5 0 0 1 4 10.5v-5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function DashboardSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  userName,
  gradeLabel,
  board,
  streakDays,
  completedToday,
  totalToday,
  onOpenFocusReset,
  onSignOut,
}: DashboardSidebarProps) {
  const pathname = usePathname();
  const initials = userName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "G";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white text-slate-800">
      <div className="space-y-5 overflow-y-auto p-4">
        {/* Brand Row */}
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/"
            className="inline-flex min-w-0 items-center gap-2 text-lg font-bold tracking-tight text-[#0B104A] whitespace-nowrap"
          >
            <img
              src="/assets/aistudio/image_2e20d262.png"
              alt="Go4Guru"
              referrerPolicy="no-referrer"
              className="h-7 w-14 shrink-0 rounded bg-[#090B46] object-cover object-center"
            />
            {!collapsed ? <span className="font-display">Go4Guru</span> : null}
          </Link>

          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 hover:text-[#0B104A] lg:inline-flex"
          >
            <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d={collapsed ? "M6 3.5L10.5 8L6 12.5" : "M10 3.5L5.5 8L10 12.5"}
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation drawer"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 lg:hidden"
          >
            ×
          </button>
        </div>

        {/* Live Whiteboard Quick-Launch Card */}
        {!collapsed ? (
          <div className="rounded-2xl border border-[#1D4ED8]/15 bg-[#EEF3FF] p-4">
            <div className="overflow-hidden rounded-xl border border-[#1D4ED8]/15 bg-white p-2.5">
              <svg
                viewBox="0 0 220 96"
                className="h-20 w-full"
                role="img"
                aria-label="Go4Guru interactive whiteboard diagram"
              >
                <defs>
                  <pattern
                    id="mini-grid"
                    width="14"
                    height="14"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 14 0 L 0 0 0 14"
                      fill="none"
                      stroke="#E2E8F0"
                      strokeWidth="0.7"
                    />
                  </pattern>
                </defs>
                <rect width="220" height="96" fill="url(#mini-grid)" rx="6" />
                {/* Coordinate Axes */}
                <line x1="22" y1="80" x2="202" y2="80" stroke="#94A3B8" strokeWidth="1.2" />
                <line x1="22" y1="14" x2="22" y2="80" stroke="#94A3B8" strokeWidth="1.2" />
                {/* Right Triangle + Parabola Motif */}
                <path
                  d="M 28 76 Q 92 12 162 76"
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <line
                  x1="95"
                  y1="44"
                  x2="95"
                  y2="80"
                  stroke="#D97706"
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
                <circle cx="95" cy="44" r="3.5" fill="#D97706" />
                <circle cx="162" cy="76" r="3.5" fill="#059669" />
                <text x="122" y="27" fill="#0B104A" fontSize="10" fontWeight="600" fontFamily="monospace">
                  y = ax² + bx + c
                </text>
              </svg>
            </div>

            <p className="mt-3 text-sm font-semibold text-[#0B104A]">
              Stuck on a concept?
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
              Go4Guru sketches it live on the board and checks each step.
            </p>
            <Link
              href="/whiteboard"
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B104A] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#17217A] whitespace-nowrap"
            >
              <span>Teach me on the board</span>
              <span aria-hidden="true">↗</span>
            </Link>
          </div>
        ) : (
          <Link
            href="/whiteboard"
            title="Teach me on the board"
            aria-label="Teach me on the board"
            className="flex h-10 w-10 mx-auto items-center justify-center rounded-xl bg-[#0B104A] text-white transition hover:bg-[#17217A]"
          >
            ↗
          </Link>
        )}

        {/* Daily Study Progress Strip */}
        {!collapsed ? (
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">Today&apos;s pace</span>
              <span className="font-mono font-semibold text-[#0B104A] tabular-nums">
                {completedToday} / {totalToday} done
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                style={{
                  width: `${totalToday > 0 ? Math.min(100, Math.round((completedToday / totalToday) * 100)) : 0}%`,
                }}
              />
            </div>
            <p className="mt-2 text-xs text-slate-500 tabular-nums">
              {streakDays} day active streak · {gradeLabel}
            </p>
          </div>
        ) : null}

        {/* Navigation Links */}
        <nav aria-label="Student Studio Navigation" className="space-y-1">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition whitespace-nowrap ${
                  active
                    ? "bg-[#EEF3FF] text-[#0B104A] font-semibold"
                    : "text-slate-600 hover:bg-slate-100 hover:text-[#0B104A]"
                } ${collapsed ? "justify-center px-2" : ""}`}
              >
                <NavIcon href={item.href} />
                {!collapsed ? <span>{item.label}</span> : null}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenFocusReset();
            }}
            title={collapsed ? "Focus Reset (60s)" : undefined}
            className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-emerald-50 hover:text-emerald-800 whitespace-nowrap ${
              collapsed ? "justify-center px-2" : ""
            }`}
          >
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path
                d="M10 16.5s-5.5-3.4-5.5-7.6A3.2 3.2 0 0 1 10 6.8a3.2 3.2 0 0 1 5.5 2.1c0 4.2-5.5 7.6-5.5 7.6Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
            </svg>
            {!collapsed ? <span>Focus Reset</span> : null}
          </button>
        </nav>
      </div>

      {/* Bottom Profile & Settings Footer */}
      <div className="border-t border-slate-200 p-4">
        {!collapsed ? (
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <div
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0B104A] text-xs font-bold text-white"
              >
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#0B104A]">
                  {userName}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {gradeLabel} · {board}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <Link
                href="/onboarding"
                className="font-medium text-[#1D4ED8] hover:underline whitespace-nowrap"
              >
                Edit setup
              </Link>
              <Link
                href="/account"
                className="font-medium text-slate-600 hover:text-[#0B104A] hover:underline whitespace-nowrap"
              >
                Account
              </Link>
              <button
                type="button"
                onClick={onSignOut}
                className="font-medium text-slate-500 hover:text-rose-700 whitespace-nowrap"
              >
                Sign out
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignOut}
            title="Sign out"
            aria-label="Sign out"
            className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#0B104A] text-xs font-bold text-white"
          >
            {initials}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside
        aria-label="Go4Guru Studio Sidebar"
        className={`hidden shrink-0 border-r border-slate-200 bg-white transition-all duration-200 lg:sticky lg:top-0 lg:block lg:h-screen ${
          collapsed ? "w-[74px]" : "w-[264px]"
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen ? (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Student Navigation"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            {sidebarContent}
          </div>
        </div>
      ) : null}
    </>
  );
}
