"use client";

import type { BookNode, CurriculumTreeResponse } from "@go4guru/contracts";
import { EmptyState, ErrorBanner, LoadingCard } from "@go4guru/ui";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { ApiClientError, fetchCurriculumTree } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import {
  booksFor,
  compareSubjects,
  parseGradeNumber,
  sameSubject,
  subjectsWithBooks,
} from "@/lib/curriculum-chapters";

interface StudentSetup {
  gradeNumber: number | null;
  subjects: string[];
}

/** The student's class and subjects from sign-up, if they are signed in and finished setup. */
async function loadStudentSetup(): Promise<StudentSetup | null> {
  try {
    const res = await fetch("/api/dashboard-state", { cache: "no-store" });
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      onboarding?: { gradeLabel?: string; subjects?: string[] } | null;
    };
    if (!payload.onboarding) return null;
    return {
      gradeNumber: parseGradeNumber(payload.onboarding.gradeLabel),
      subjects: payload.onboarding.subjects ?? [],
    };
  } catch {
    return null;
  }
}

function availableGrades(tree: CurriculumTreeResponse | null): number[] {
  if (!tree) return [];
  const set = new Set<number>();
  for (const b of tree.books) {
    const n = parseGradeNumber(b.grade_label);
    if (n !== null) set.add(n);
  }
  return [...set].sort((a, b) => a - b);
}

function ChapterExplorer() {
  const { token } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const [tree, setTree] = useState<CurriculumTreeResponse | null>(null);
  const [setup, setSetup] = useState<StudentSetup | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [res, mine] = await Promise.all([
          fetchCurriculumTree({ token }),
          loadStudentSetup(),
        ]);
        if (cancelled) return;
        setTree(res);
        setSetup(mine);
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load the published chapters."
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const grades = useMemo(() => availableGrades(tree), [tree]);

  // Class: the link's ?class=, else the student's own class, else the first class with books.
  const requestedGrade = parseGradeNumber(params.get("class"));
  const myGrade = setup?.gradeNumber ?? null;
  let gradeNumber: number | null = grades[0] ?? null;
  if (requestedGrade !== null && grades.includes(requestedGrade)) {
    gradeNumber = requestedGrade;
  } else if (myGrade !== null && grades.includes(myGrade)) {
    gradeNumber = myGrade;
  }

  const subjects = useMemo(
    () => subjectsWithBooks(tree, gradeNumber),
    [tree, gradeNumber]
  );
  const isMyClass = myGrade !== null && myGrade === gradeNumber;
  const mySubjects = useMemo(
    () =>
      isMyClass
        ? subjects.filter((s) => setup?.subjects.some((m) => sameSubject(m, s)))
        : [],
    [isMyClass, subjects, setup]
  );

  // Subject: the link's ?subject= ("all" shows every subject), else the student's first subject.
  const requestedSubject = params.get("subject");
  const subject =
    requestedSubject === "all"
      ? null
      : (requestedSubject && subjects.find((s) => sameSubject(s, requestedSubject))) ||
        (requestedSubject === null ? mySubjects[0] ?? null : null);

  const books = useMemo(
    () => booksFor(tree, gradeNumber, subject),
    [tree, gradeNumber, subject]
  );
  const booksBySubject = useMemo(() => {
    const groups = new Map<string, BookNode[]>();
    for (const b of books) {
      const list = groups.get(b.subject_name) ?? [];
      list.push(b);
      groups.set(b.subject_name, list);
    }
    return [...groups.entries()].sort((a, b) => compareSubjects(a[0], b[0]));
  }, [books]);
  const chapterTotal = books.reduce((sum, b) => sum + b.chapters.length, 0);

  /** nextSubject: a subject name, null for all subjects, undefined for the student's own default. */
  function go(nextGrade: number | null, nextSubject?: string | null) {
    const qs = new URLSearchParams();
    if (nextGrade !== null) qs.set("class", String(nextGrade));
    if (nextSubject !== undefined) qs.set("subject", nextSubject ?? "all");
    router.replace(`${pathname}?${qs.toString()}`, { scroll: false });
  }

  return (
    <main id="main-content" className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <header className="space-y-1 border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-bold text-slate-900">
          {gradeNumber ? `Class ${gradeNumber}` : "Chapters"}
          {subject ? ` · ${subject}` : gradeNumber ? " · All subjects" : ""}
        </h1>
        <p className="text-sm text-slate-600">
          Every chapter of your NCERT textbooks, in book order. Open a chapter to see its topics,
          then learn it on the board or practise it.
        </p>
        {tree ? (
          <p className="text-xs text-slate-500">
            {tree.board.name} · Session {tree.academic_session.code}
          </p>
        ) : null}
      </header>

      {loading ? <LoadingCard message="Loading chapters..." /> : null}
      {!loading && error ? <ErrorBanner title="Chapters unavailable" message={error} /> : null}

      {!loading && !error && (!tree || grades.length === 0) ? (
        <EmptyState
          title="No published textbooks yet"
          description="Published textbook chapters appear here once a Content Admin publishes a curriculum version."
        />
      ) : null}

      {!loading && !error && tree && grades.length > 0 ? (
        <>
          <nav aria-label="Choose class and subject" className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-16 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Class
              </span>
              {grades.map((g) => {
                const active = g === gradeNumber;
                return (
                  <button
                    key={g}
                    type="button"
                    aria-pressed={active}
                    onClick={() => go(g, g === myGrade ? undefined : null)}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
                      active
                        ? "border-[#1565E8] bg-[#1565E8] text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    {g}
                    {g === myGrade ? (
                      <span className={`ml-1.5 text-[10px] font-medium ${active ? "text-indigo-200" : "text-indigo-600"}`}>
                        yours
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="w-16 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Subject
              </span>
              <button
                type="button"
                aria-pressed={subject === null}
                onClick={() => go(gradeNumber, null)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
                  subject === null
                    ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                }`}
              >
                All subjects
              </button>
              {subjects.map((s) => {
                const active = subject !== null && sameSubject(s, subject);
                const mine = mySubjects.includes(s);
                return (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={active}
                    onClick={() => go(gradeNumber, s)}
                    className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
                      active
                        ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    {s}
                    {mine ? (
                      <span className={`ml-1.5 text-[10px] font-medium ${active ? "text-blue-100" : "text-indigo-600"}`}>
                        yours
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </nav>

          {requestedSubject && requestedSubject !== "all" && !subject ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              There is no published NCERT textbook for {requestedSubject} in Class {gradeNumber} yet.
              Showing all subjects for this class instead.
            </p>
          ) : null}

          <p className="text-sm font-medium text-slate-600">
            {books.length} {books.length === 1 ? "book" : "books"} · {chapterTotal} chapters
          </p>

          {books.length === 0 ? (
            <EmptyState
              title="No chapters for this choice"
              description="Pick another class or subject above."
            />
          ) : (
            <div className="space-y-8">
              {booksBySubject.map(([subjectName, subjectBooks]) => (
                <section key={subjectName} aria-label={`${subjectName} chapters`} className="space-y-4">
                  {subject === null ? (
                    <h2 className="text-lg font-bold text-slate-900">{subjectName}</h2>
                  ) : null}
                  {subjectBooks.map((book) => (
                    <BookChapters key={book.id} book={book} />
                  ))}
                </section>
              ))}
            </div>
          )}
        </>
      ) : null}
    </main>
  );
}

function BookChapters({ book }: { book: BookNode }) {
  return (
    <article className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-5 py-3">
        <div>
          <h3 className="font-bold text-slate-900">{book.title}</h3>
          <p className="text-xs text-slate-600">
            {book.chapters.length} chapters · {book.publisher}
          </p>
        </div>
        {book.official_source_url ? (
          <a
            href={book.official_source_url}
            target="_blank"
            rel="noreferrer"
            className="text-xs font-medium text-indigo-700 underline"
          >
            Official textbook
          </a>
        ) : null}
      </div>

      <ol className="divide-y divide-slate-100">
        {book.chapters.map((ch) => {
          const conceptCount = ch.topics.reduce((n, t) => n + t.concepts.length, 0);
          return (
            <li key={ch.id} className="px-5 py-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-baseline gap-3">
                  <span className="w-7 shrink-0 font-mono text-sm font-semibold text-slate-400 tabular-nums">
                    {String(ch.sequence_no).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{ch.title}</p>
                    {ch.summary ? (
                      <p className="mt-0.5 text-xs text-slate-600">{ch.summary}</p>
                    ) : null}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    href={`/whiteboard?topic=${encodeURIComponent(ch.title)}`}
                    className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                  >
                    Teach
                  </Link>
                  <Link
                    href={`/practice?chapterId=${ch.id}&subjectId=${book.subject_id}`}
                    aria-label={`Practice Chapter ${ch.sequence_no}: ${ch.title}`}
                    className="rounded-md bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800"
                  >
                    Practice
                  </Link>
                </div>
              </div>

              {ch.topics.length > 0 ? (
                <details className="group ml-10 mt-2">
                  <summary className="cursor-pointer text-xs font-medium text-indigo-700 hover:underline">
                    {ch.topics.length} {ch.topics.length === 1 ? "topic" : "topics"}
                    {conceptCount > 0 ? ` · ${conceptCount} concepts` : ""}
                  </summary>
                  <ol className="mt-2 space-y-2 text-sm">
                    {ch.topics.map((tp) => (
                      <li key={tp.id}>
                        <span className="font-medium text-slate-800">
                          {ch.sequence_no}.{tp.sequence_no} {tp.title}
                        </span>
                        {tp.concepts.length > 0 ? (
                          <div className="mt-1 flex flex-wrap gap-2 pl-6">
                            {tp.concepts.map((cp) => (
                              <Link
                                key={cp.id}
                                href={`/practice?conceptId=${cp.id}&chapterId=${ch.id}&subjectId=${book.subject_id}`}
                                className="rounded border border-indigo-200 bg-white px-2 py-0.5 text-xs text-indigo-900 hover:bg-indigo-50"
                              >
                                {cp.title}
                              </Link>
                            ))}
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </details>
              ) : null}
            </li>
          );
        })}
      </ol>
    </article>
  );
}

export default function CurriculumPage() {
  return (
    <Suspense fallback={<LoadingCard message="Loading chapters..." />}>
      <ChapterExplorer />
    </Suspense>
  );
}
