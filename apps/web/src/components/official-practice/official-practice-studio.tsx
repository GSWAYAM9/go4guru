"use client";

import { EmptyState, ErrorBanner, LoadingCard } from "@go4guru/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ApiClientError,
  getOfficialPracticeSummary,
  listOfficialPracticeItems,
  type OfficialPracticeDifficulty,
  type OfficialPracticeExam,
  type OfficialPracticeFacet,
  type OfficialPracticeFilters,
  type OfficialPracticeItemPage,
  type OfficialPracticeSummary,
} from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { ExamStylePractice } from "./exam-style-practice";

export const OFFICIAL_PRACTICE_PAGE_SIZE = 50;

const DIFFICULTY_STYLE: Record<OfficialPracticeDifficulty, string> = {
  easy: "bg-emerald-50 text-emerald-800 border-emerald-200",
  medium: "bg-amber-50 text-amber-900 border-amber-200",
  hard: "bg-rose-50 text-rose-800 border-rose-200",
};

const FORMAT_LABEL = {
  multiple_choice: "Multiple choice",
  grid_in: "Student-produced response",
};

/** How to find an indexed item on the publisher's site. */
export function findOnPublisherHint(sourceLabel: string, ref: string): string {
  if (sourceLabel.startsWith("SAT Suite")) {
    return `Search question ID ${ref} in the SAT Suite Question Bank.`;
  }
  return `${ref} in the official ${sourceLabel}.`;
}

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function FacetSelect({
  label,
  value,
  facets,
  onChange,
  format = (v) => v,
}: {
  label: string;
  value: string;
  facets: OfficialPracticeFacet[];
  onChange: (value: string) => void;
  format?: (value: string) => string;
}) {
  return (
    <label className="flex flex-col gap-1 text-xs font-bold text-slate-600">
      {label}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 focus:border-[#1565E8] focus:outline-none"
      >
        <option value="">All</option>
        {facets.map((f) => (
          <option key={f.value} value={f.value}>
            {format(f.value)} ({f.count.toLocaleString("en-IN")})
          </option>
        ))}
      </select>
    </label>
  );
}

export function OfficialPracticeStudio() {
  const router = useRouter();
  const { token, initializing } = useAuth();
  const [filters, setFilters] = useState<OfficialPracticeFilters>({});
  const [page, setPage] = useState(0);
  const [summary, setSummary] = useState<OfficialPracticeSummary | null>(null);
  const [items, setItems] = useState<OfficialPracticeItemPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"official" | "original">("official");

  useEffect(() => {
    if (initializing) return;
    if (!token) {
      router.push("/login");
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      getOfficialPracticeSummary(token, filters),
      listOfficialPracticeItems(
        token,
        filters,
        OFFICIAL_PRACTICE_PAGE_SIZE,
        page * OFFICIAL_PRACTICE_PAGE_SIZE,
      ),
    ])
      .then(([s, i]) => {
        if (cancelled) return;
        setSummary(s);
        setItems(i);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Could not load the official practice index.",
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, initializing, router, filters, page]);

  const update = (patch: OfficialPracticeFilters) => {
    setPage(0);
    setFilters((prev) => {
      const next = { ...prev, ...patch };
      // Narrower filters no longer apply once a broader one changes.
      if ("exam" in patch)
        Object.assign(next, {
          section: undefined,
          domain: undefined,
          skill: undefined,
        });
      if ("section" in patch)
        Object.assign(next, { domain: undefined, skill: undefined });
      if ("domain" in patch) Object.assign(next, { skill: undefined });
      return next;
    });
  };

  const totalPages = useMemo(
    () =>
      items
        ? Math.max(1, Math.ceil(items.total / OFFICIAL_PRACTICE_PAGE_SIZE))
        : 1,
    [items],
  );

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-8">
      <div className="flex flex-col gap-3">
        <Link
          href="/pyq"
          className="text-xs font-bold text-[#1565E8] hover:underline"
        >
          ← Back to PYQ bank
        </Link>
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0A48CD] sm:text-3xl">
          SAT &amp; ACT practice
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-slate-600">
          Find official SAT and ACT practice questions by section, skill and
          difficulty, then open them on the publisher&apos;s own site. The
          questions are hosted by College Board, ACT and ERIC; Nilaa AI lists
          only the skill, difficulty and official link. These are official
          practice questions, not previous-year papers. For extra drills, switch
          to Nilaa AI original practice: our own SAT/ACT-style maths questions
          with instant checking. Not affiliated with College Board or ACT.
        </p>
      </div>

      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Practice type"
      >
        {(
          [
            ["official", "Official practice index"],
            ["original", "Nilaa AI original practice"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            onClick={() => setMode(value)}
            className={`rounded-2xl border-2 px-4 py-2 text-sm font-extrabold transition ${
              mode === value
                ? "border-[#0A48CD] bg-[#0A48CD] text-white"
                : "border-slate-200 bg-white text-slate-700 hover:border-[#1565E8]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "original" && token ? (
        <ExamStylePractice token={token} />
      ) : null}

      {mode === "official" ? (
        <>
          <div
            className="flex flex-wrap gap-2"
            role="tablist"
            aria-label="Exam"
          >
            {(["", "SAT", "ACT"] as const).map((exam) => {
              const active = (filters.exam ?? "") === exam;
              const count = exam
                ? summary?.exams.find((e) => e.value === exam)?.count
                : summary?.exams.reduce((n, e) => n + e.count, 0);
              return (
                <button
                  key={exam || "all"}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() =>
                    update({
                      exam: (exam || undefined) as
                        OfficialPracticeExam | undefined,
                    })
                  }
                  className={`rounded-xl border px-4 py-2 text-sm font-bold transition ${
                    active
                      ? "border-[#0A48CD] bg-[#1565E8] text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {exam || "SAT + ACT"}
                  {count !== undefined
                    ? ` · ${count.toLocaleString("en-IN")}`
                    : ""}
                </button>
              );
            })}
          </div>

          {summary ? (
            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
              <FacetSelect
                label="Section"
                value={filters.section ?? ""}
                facets={summary.sections}
                onChange={(v) => update({ section: v || undefined })}
              />
              <FacetSelect
                label="Domain"
                value={filters.domain ?? ""}
                facets={summary.domains}
                onChange={(v) => update({ domain: v || undefined })}
              />
              <FacetSelect
                label="Skill"
                value={filters.skill ?? ""}
                facets={summary.skills}
                onChange={(v) => update({ skill: v || undefined })}
              />
              <FacetSelect
                label="Difficulty"
                value={filters.difficulty ?? ""}
                facets={summary.difficulties}
                format={capitalise}
                onChange={(v) =>
                  update({
                    difficulty: (v || undefined) as
                      OfficialPracticeDifficulty | undefined,
                  })
                }
              />
            </div>
          ) : null}

          {summary && summary.sources.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-3">
              {summary.sources.map((s) => (
                <a
                  key={s.source}
                  href={s.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col gap-1 rounded-2xl border border-sky-200 bg-sky-50 p-4 transition hover:border-[#1565E8]"
                >
                  <span className="text-sm font-extrabold text-[#0A48CD]">
                    {s.source_label} ↗
                  </span>
                  <span className="text-xs text-slate-600">
                    {s.count.toLocaleString("en-IN")} matching questions on the
                    official site
                  </span>
                </a>
              ))}
            </div>
          ) : null}

          {error ? (
            <ErrorBanner title="Official practice index" message={error} />
          ) : null}
          {loading && !items ? (
            <LoadingCard message="Loading official practice index…" />
          ) : null}

          {items && items.total === 0 ? (
            <EmptyState
              title="No matches"
              description="Try a broader skill or difficulty."
            />
          ) : null}

          {items && items.items.length > 0 ? (
            <section
              aria-label="Official practice questions"
              className="flex flex-col gap-3"
            >
              <p className="text-xs font-bold text-slate-500">
                {items.total.toLocaleString("en-IN")} questions · page{" "}
                {page + 1} of {totalPages}
              </p>
              <ul className="grid gap-3 md:grid-cols-2">
                {items.items.map((item) => (
                  <li
                    key={`${item.exam}-${item.official_ref}`}
                    className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="rounded-full bg-[#1565E8] px-2 py-0.5 text-white">
                        {item.exam}
                      </span>
                      <span className="rounded-full border border-slate-200 px-2 py-0.5 text-slate-600">
                        {item.section}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 ${DIFFICULTY_STYLE[item.difficulty]}`}
                      >
                        {capitalise(item.difficulty)}
                      </span>
                      <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-800">
                        Official practice
                      </span>
                    </div>
                    <p className="text-sm font-extrabold text-slate-800">
                      {item.skill}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.domain} · {FORMAT_LABEL[item.question_format]}
                      {item.exam_year ? ` · ${item.exam_year}` : ""}
                    </p>
                    <p className="text-xs text-slate-600">
                      {findOnPublisherHint(
                        item.source_label,
                        item.official_ref,
                      )}
                    </p>
                    <a
                      href={item.official_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="self-start rounded-xl bg-[#1565E8] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#0A48CD]"
                    >
                      Open on official site ↗
                    </a>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  disabled={page === 0 || loading}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </section>
          ) : null}
        </>
      ) : null}
    </main>
  );
}
