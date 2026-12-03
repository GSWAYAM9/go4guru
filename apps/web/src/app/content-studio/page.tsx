"use client";

import { EmptyState, ErrorBanner, LoadingCard } from "@go4guru/ui";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ApiClientError,
  type ContentStudioStatus,
  fetchContentStudioStatus,
  generateChapterQuestions,
  type QuestionGenerationReport,
} from "@/lib/api-client";
import { ChapterReview } from "@/components/content-studio/chapter-review";
import { useAuth } from "@/lib/auth-context";

const GRADE_SETS: { label: string; grades: number[] }[] = [
  { label: "Class 11–12 (JEE / NEET / Boards)", grades: [11, 12] },
  { label: "Class 12 only", grades: [12] },
  { label: "Class 11 only", grades: [11] },
  { label: "Class 9–10", grades: [9, 10] },
  { label: "Class 6–8", grades: [6, 7, 8] },
  { label: "All available classes", grades: [6, 7, 8, 9, 10, 11, 12] },
];

/** Chapters generated at the same time; each request is one chapter (about 1-3 minutes). */
const PARALLEL_CHAPTERS = 4;
const MAX_ATTEMPTS = 2;

/** Admin tool: fill every chapter with verified AI-generated MCQs, one chapter per request. */
export default function ContentStudioPage() {
  const router = useRouter();
  const { token, initializing } = useAuth();
  const [status, setStatus] = useState<ContentStudioStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [gradeSet, setGradeSet] = useState(0);
  const [log, setLog] = useState<QuestionGenerationReport[]>([]);
  const stopRef = useRef(false);
  const [reviewing, setReviewing] = useState<{ id: string; title: string } | null>(null);

  const refresh = useCallback(async (authToken: string) => {
    setStatus(await fetchContentStudioStatus(authToken));
  }, []);

  useEffect(() => {
    if (initializing) return;
    if (!token) {
      router.push("/login");
      return;
    }
    refresh(token)
      .catch((err) =>
        setError(err instanceof ApiClientError ? err.message : "Could not load Content Studio.")
      )
      .finally(() => setLoading(false));
  }, [initializing, token, router, refresh]);

  async function run() {
    if (!token) return;
    stopRef.current = false;
    setRunning(true);
    setError(null);
    const grades = new Set(GRADE_SETS[gradeSet].grades);
    // Each chapter gets at most MAX_ATTEMPTS generation runs per session, so a chapter the
    // model keeps failing on cannot stall the batch.
    const attempts = new Map<string, number>();
    let consecutiveFailures = 0;
    let fatal: string | null = null;

    const nextQueue = async () => {
      const fresh = await fetchContentStudioStatus(token);
      setStatus(fresh);
      return fresh.chapters
        .filter(
          (c) =>
            grades.has(c.grade) &&
            c.published < fresh.target_per_chapter &&
            (attempts.get(c.chapter_id) ?? 0) < MAX_ATTEMPTS
        )
        .map((c) => c.chapter_id);
    };

    try {
      let queue = await nextQueue();
      while (queue.length > 0 && !stopRef.current && !fatal) {
        const worker = async () => {
          while (!stopRef.current && !fatal) {
            const chapterId = queue.shift();
            if (!chapterId) return;
            attempts.set(chapterId, (attempts.get(chapterId) ?? 0) + 1);
            try {
              const report = await generateChapterQuestions(token, chapterId);
              consecutiveFailures = 0;
              setLog((l) => [report, ...l].slice(0, 60));
              if (report.published === 0) {
                // Provider busy or every draft failed: back off a little.
                await new Promise((r) => setTimeout(r, 8000));
              }
            } catch (err) {
              const msg = err instanceof ApiClientError ? err.message : "Request failed.";
              if (err instanceof ApiClientError && err.statusCode === 403) {
                fatal = msg;
                return;
              }
              consecutiveFailures += 1;
              if (consecutiveFailures >= 8) {
                fatal = `${msg} Stopped after repeated failures; press Start to resume.`;
                return;
              }
              await new Promise((r) => setTimeout(r, 15000));
            }
            try {
              setStatus(await fetchContentStudioStatus(token));
            } catch {
              /* progress display only */
            }
          }
        };
        await Promise.all(Array.from({ length: PARALLEL_CHAPTERS }, () => worker()));
        if (stopRef.current || fatal) break;
        // Second pass for chapters that published fewer than the target.
        queue = await nextQueue();
      }
      if (fatal) setError(fatal);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not load Content Studio.");
    } finally {
      setRunning(false);
    }
  }

  const groups = useMemo(() => {
    const out = new Map<string, ContentStudioStatus["chapters"]>();
    for (const c of status?.chapters ?? []) {
      const key = `Class ${c.grade} · ${c.subject}`;
      out.set(key, [...(out.get(key) ?? []), c]);
    }
    return Array.from(out.entries());
  }, [status]);

  if (loading) return <LoadingCard message="Loading Content Studio…" />;

  return (
    <main id="main-content" className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-bold text-slate-900">Content Studio</h1>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">
          Generates original multiple-choice questions chapter by chapter. Each question is
          re-solved by an independent AI examiner and numerical answers are recomputed with
          SymPy; anything that fails is discarded. Published questions are labelled
          AI-generated (never PYQ) and flagged for academic review.
        </p>
      </header>

      {error ? <ErrorBanner title="Content Studio" message={error} /> : null}

      {status ? (
        <section className="grid gap-3 sm:grid-cols-3">
          <Stat label="Verified questions" value={status.questions_published} />
          <Stat
            label="Chapters at target"
            value={`${status.chapters_complete} / ${status.chapters_total}`}
          />
          <Stat label="Target per chapter" value={status.target_per_chapter} />
        </section>
      ) : null}

      {status && !status.can_generate ? (
        <EmptyState
          title="View only"
          description="Generation is limited to content admins. Ask the platform owner to add your sign-in email to CONTENT_ADMIN_EMAILS on the API deployment."
        />
      ) : null}

      {status?.can_generate ? (
        <section className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <label className="text-sm text-slate-700">
            Scope{" "}
            <select
              value={gradeSet}
              disabled={running}
              onChange={(e) => setGradeSet(Number(e.target.value))}
              className="ml-1 rounded-md border border-slate-300 px-2 py-1 text-sm"
            >
              {GRADE_SETS.map((g, i) => (
                <option key={g.label} value={i}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>
          {running ? (
            <button
              type="button"
              onClick={() => {
                stopRef.current = true;
              }}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-900"
            >
              Stop after current chapters
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void run()}
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Start generating
            </button>
          )}
          <span className="text-xs text-slate-500" aria-live="polite">
            {running
              ? `Working on ${PARALLEL_CHAPTERS} chapters at a time (1–3 min each). Keep this tab open.`
              : "Fills every chapter below the target, several at a time."}
          </span>
        </section>
      ) : null}

      {log.length > 0 ? (
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-900">Recent runs</h2>
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {log.map((r, i) => (
              <li key={`${r.chapter_id}-${i}`} className="py-2">
                <span className="font-medium text-slate-900">{r.chapter_title}</span>{" "}
                <span className={r.published > 0 ? "text-emerald-700" : "text-amber-700"}>
                  {r.published} published
                </span>
                <span className="text-slate-500">
                  {" "}
                  · {r.written} drafted · {r.rejected.length} discarded
                </span>
                {r.error ? <span className="block text-xs text-amber-700">{r.error}</span> : null}
                {r.rejected.length > 0 ? (
                  <details className="text-xs text-slate-500">
                    <summary className="cursor-pointer">Why drafts were discarded</summary>
                    <ul className="mt-1 list-disc pl-5">
                      {r.rejected.map((x, j) => (
                        <li key={j}>{x}</li>
                      ))}
                    </ul>
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {reviewing && token && status?.can_generate ? (
        <ChapterReview
          token={token}
          chapterId={reviewing.id}
          chapterTitle={reviewing.title}
          onClose={() => setReviewing(null)}
          onChanged={() => void refresh(token)}
        />
      ) : null}

      <section className="space-y-4">
        {groups.map(([group, chapters]) => (
          <div key={group} className="rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-900">{group}</h2>
            <ul className="mt-2 grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
              {chapters.map((c) => (
                <li key={c.chapter_id} className="flex items-center justify-between gap-2 text-sm">
                  {status?.can_generate && c.published > 0 ? (
                    <button
                      type="button"
                      onClick={() => setReviewing({ id: c.chapter_id, title: c.title })}
                      className="truncate text-left text-indigo-700 hover:underline"
                      title="Review this chapter's questions"
                    >
                      {c.title}
                    </button>
                  ) : (
                    <span className="truncate text-slate-700">{c.title}</span>
                  )}
                  <span
                    className={`shrink-0 text-xs font-medium ${
                      status && c.published >= status.target_per_chapter
                        ? "text-emerald-700"
                        : c.published > 0
                          ? "text-amber-700"
                          : "text-slate-400"
                    }`}
                  >
                    {c.published}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </main>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{value}</div>
    </div>
  );
}
