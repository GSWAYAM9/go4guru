"use client";

import type { QuizOut } from "@go4guru/contracts";
import {
  EmptyState,
  ErrorBanner,
  LoadingCard,
  StatusBadge,
} from "@go4guru/ui";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ApiClientError,
  deleteQuiz,
  fetchPracticeChapters,
  fetchPracticeTopics,
  generateQuiz,
  listQuizzes,
  startQuizAttempt,
} from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import type { PracticeChapter, PracticeTopic } from "@/lib/api-client";
import { compareSubjects, parseGradeNumber } from "@/lib/curriculum-chapters";

/** The student's class from sign-up, if they finished setup. */
async function loadMyGrade(): Promise<number | null> {
  try {
    const res = await fetch("/api/dashboard-state", { cache: "no-store" });
    if (!res.ok) return null;
    const payload = (await res.json()) as { onboarding?: { gradeLabel?: string } | null };
    return parseGradeNumber(payload.onboarding?.gradeLabel);
  } catch {
    return null;
  }
}

export default function QuizzesPage() {
  const router = useRouter();
  const { token, initializing } = useAuth();

  const [quizzes, setQuizzes] = useState<QuizOut[]>([]);
  const [chapters, setChapters] = useState<PracticeChapter[]>([]);
  const [topics, setTopics] = useState<PracticeTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<{
    code: string;
    message: string;
    requestId?: string;
  } | null>(null);

  // Quiz Generator Form State
  const [title, setTitle] = useState("Timed Practice Sprint");
  const [quizType, setQuizType] = useState("chapter");
  // What the quiz covers: class → subject → chapter → topic.
  const [gradeNum, setGradeNum] = useState<number | null>(null);
  const [subjectName, setSubjectName] = useState("");
  const [chapterId, setChapterId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [titleEdited, setTitleEdited] = useState(false);
  const [questionCount, setQuestionCount] = useState(5);
  const [durationMinutes, setDurationMinutes] = useState(10);
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [easyCount, setEasyCount] = useState(2);
  const [mediumCount, setMediumCount] = useState(2);
  const [hardCount, setHardCount] = useState(1);
  const [correctMarks, setCorrectMarks] = useState(4);
  const [wrongMarks, setWrongMarks] = useState(-1);

  const loadData = useCallback(async (authToken: string) => {
    setLoading(true);
    setError(null);
    try {
      const [quizRows, chapterRows, myGrade] = await Promise.all([
        listQuizzes(authToken),
        fetchPracticeChapters(authToken),
        loadMyGrade(),
      ]);
      setQuizzes(quizRows);
      setChapters(chapterRows);
      const grades = [...new Set(chapterRows.map((c) => c.grade))];
      setGradeNum((prev) =>
        prev ?? (myGrade !== null && grades.includes(myGrade) ? myGrade : null)
      );
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({
          code: err.code,
          message: err.message,
          requestId: err.requestId,
        });
      } else {
        setError({
          code: "LOAD_FAILED",
          message: "Unable to load quizzes right now.",
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initializing) return;
    if (!token) {
      router.push("/login");
      return;
    }
    void loadData(token);
  }, [initializing, token, router, loadData]);

  const gradeOptions = useMemo(
    () => [...new Set(chapters.map((c) => c.grade))].sort((a, b) => a - b),
    [chapters]
  );
  const gradeChapters = useMemo(
    () => (gradeNum === null ? [] : chapters.filter((c) => c.grade === gradeNum)),
    [chapters, gradeNum]
  );
  const subjectOptions = useMemo(
    () => [...new Set(gradeChapters.map((c) => c.subject))].sort(compareSubjects),
    [gradeChapters]
  );
  const subjectChapters = useMemo(
    () =>
      gradeChapters
        .filter((c) => c.subject === subjectName)
        .sort(
          (a, b) =>
            (a.book_title ?? "").localeCompare(b.book_title ?? "", undefined, { numeric: true }) ||
            (a.sequence_no ?? 0) - (b.sequence_no ?? 0)
        ),
    [gradeChapters, subjectName]
  );
  const chosenChapter = subjectChapters.find((c) => c.chapter_id === chapterId) ?? null;
  const chosenTopic = topics.find((t) => t.topic_id === topicId) ?? null;
  const topicsUntagged = topics.length > 0 && topics.every((t) => t.published === 0);
  const multiBook = new Set(subjectChapters.map((c) => c.book_title)).size > 1;

  // Questions available for the current choice (null = all classes, not counted).
  const available = chosenTopic
    ? chosenTopic.published
    : chosenChapter
      ? chosenChapter.published
      : subjectName
        ? subjectChapters.reduce((n, c) => n + c.published, 0)
        : gradeNum !== null
          ? gradeChapters.reduce((n, c) => n + c.published, 0)
          : null;

  // Load the chosen chapter's topics.
  useEffect(() => {
    setTopics([]);
    setTopicId("");
    if (!token || !chapterId) return;
    let cancelled = false;
    fetchPracticeTopics(token, chapterId)
      .then((rows) => {
        if (!cancelled) setTopics(rows);
      })
      .catch(() => {
        if (!cancelled) setTopics([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token, chapterId]);

  // Name the quiz after what it covers until the student types their own title.
  useEffect(() => {
    if (titleEdited) return;
    const parts = [
      gradeNum !== null ? `Class ${gradeNum}` : null,
      subjectName || null,
      chosenTopic?.title ?? chosenChapter?.title ?? null,
    ].filter(Boolean);
    setTitle(parts.length > 0 ? `${parts.join(" · ")} quiz` : "Timed Practice Sprint");
  }, [gradeNum, subjectName, chosenChapter, chosenTopic, titleEdited]);

  async function handleGenerateQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setError(null);
    try {
      const difficulty_distribution: Record<string, number> = {};
      if (easyCount > 0) difficulty_distribution.easy = easyCount;
      if (mediumCount > 0) difficulty_distribution.medium = mediumCount;
      if (hardCount > 0) difficulty_distribution.hard = hardCount;

      const created = await generateQuiz(token, {
        quiz_type: topicId ? "topic" : quizType,
        title: title.trim() || "Timed Quiz",
        grade_id:
          gradeNum !== null
            ? (gradeChapters.find((c) => c.grade_id)?.grade_id ?? null)
            : null,
        subject_id: subjectName
          ? (subjectChapters.find((c) => c.subject_id)?.subject_id ?? null)
          : null,
        chapter_id: chapterId || null,
        topic_id: topicId || null,
        question_count: questionCount,
        duration_seconds: durationMinutes > 0 ? durationMinutes * 60 : null,
        shuffle_questions: shuffleQuestions,
        difficulty_distribution,
        scoring_rule: {
          mode: "standard",
          correct_marks: correctMarks,
          wrong_marks: wrongMarks <= 0 ? wrongMarks : -Math.abs(wrongMarks),
          unanswered_marks: 0,
          partial_credit_per_correct_option: 0,
        },
      });
      setQuizzes((prev) => [created, ...prev]);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({
          code: err.code,
          message: err.message,
          requestId: err.requestId,
        });
      } else {
        setError({
          code: "QUIZ_GEN_ERROR",
          message: "Failed to generate quiz.",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteQuiz(quizId: string) {
    if (!token) return;
    setDeletingId(quizId);
    setError(null);
    try {
      await deleteQuiz(token, quizId);
      setQuizzes((prev) => prev.filter((q) => q.id !== quizId));
      setConfirmDeleteId(null);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? { code: err.code, message: err.message, requestId: err.requestId }
          : { code: "DELETE_FAILED", message: "Unable to delete this quiz." }
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleStartQuiz(quizId: string) {
    if (!token) return;
    setLaunchingId(quizId);
    setError(null);
    try {
      const attempt = await startQuizAttempt(token, quizId);
      router.push(`/assessments/${attempt.attempt_id}`);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError({
          code: err.code,
          message: err.message,
          requestId: err.requestId,
        });
      } else {
        setError({
          code: "START_FAILED",
          message: "Unable to start quiz attempt.",
        });
      }
      setLaunchingId(null);
    }
  }

  return (
    <main id="main-content" className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="border-b border-slate-200 pb-4">
        <h1 className="text-2xl font-bold text-slate-900">
          Configurable Quiz Engine
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Generate chapter, topic, diagnostic, revision, or timed quizzes directly from published questions with server-enforced timing and negative marking.
        </p>
      </header>

      {error ? (
        <ErrorBanner
          title={`Quiz Engine Notice (${error.code})`}
          message={error.message}
          requestId={error.requestId}
        />
      ) : null}

      <section
        aria-labelledby="quiz-generator-heading"
        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <h2
          id="quiz-generator-heading"
          className="text-lg font-semibold text-slate-900"
        >
          Generate a Custom Timed Quiz
        </h2>
        <form
          onSubmit={(e) => void handleGenerateQuiz(e)}
          className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <fieldset className="grid gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:col-span-2 sm:grid-cols-2 lg:col-span-3 lg:grid-cols-4">
            <legend className="px-1 text-xs font-semibold uppercase tracking-wide text-slate-600">
              What should the quiz cover?
            </legend>
            <div>
              <label htmlFor="quiz-class" className="block text-sm font-medium text-slate-800">
                Class
              </label>
              <select
                id="quiz-class"
                value={gradeNum ?? ""}
                onChange={(e) => {
                  setGradeNum(e.target.value ? Number(e.target.value) : null);
                  setSubjectName("");
                  setChapterId("");
                }}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">All classes</option>
                {gradeOptions.map((g) => (
                  <option key={g} value={g}>
                    Class {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="quiz-subject" className="block text-sm font-medium text-slate-800">
                Subject
              </label>
              <select
                id="quiz-subject"
                value={subjectName}
                disabled={gradeNum === null}
                onChange={(e) => {
                  setSubjectName(e.target.value);
                  setChapterId("");
                }}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100"
              >
                <option value="">{gradeNum === null ? "Pick a class first" : "All subjects"}</option>
                {subjectOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="quiz-chapter" className="block text-sm font-medium text-slate-800">
                Chapter
              </label>
              <select
                id="quiz-chapter"
                value={chapterId}
                disabled={!subjectName}
                onChange={(e) => setChapterId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100"
              >
                <option value="">{subjectName ? "Whole subject" : "Pick a subject first"}</option>
                {subjectChapters.map((c) => (
                  <option key={c.chapter_id} value={c.chapter_id} disabled={c.published === 0}>
                    {multiBook && c.book_title?.match(/Part \d+/i)
                      ? `${c.book_title.match(/Part \d+/i)?.[0]} · `
                      : ""}
                    Ch {c.sequence_no}: {c.title} ({c.published})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="quiz-topic" className="block text-sm font-medium text-slate-800">
                Topic
              </label>
              <select
                id="quiz-topic"
                value={topicId}
                disabled={!chapterId || topics.length === 0 || topicsUntagged}
                onChange={(e) => setTopicId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 disabled:bg-slate-100"
              >
                <option value="">
                  {!chapterId
                    ? "Pick a chapter first"
                    : "Whole chapter"}
                </option>
                {topics.map((t) => (
                  <option key={t.topic_id} value={t.topic_id} disabled={t.published === 0}>
                    {t.sequence_no}. {t.title} ({t.published})
                  </option>
                ))}
              </select>
            </div>
            <p
              role="status"
              className={`text-xs sm:col-span-2 lg:col-span-4 ${
                available === 0 ? "font-medium text-amber-800" : "text-slate-600"
              }`}
            >
              {available === null
                ? "Questions will be picked from every class. Choose a class to narrow it down."
                : available === 0
                  ? "No published questions here yet. Choose another chapter or topic."
                  : `${available} published ${available === 1 ? "question" : "questions"} available for this choice. The number in brackets is how many each chapter or topic has.`}
              {chapterId && (topics.length === 0 || topicsUntagged)
                ? " This chapter's questions aren't sorted into topics yet, so the quiz covers the whole chapter."
                : ""}
            </p>
          </fieldset>

          <div>
            <label
              htmlFor="quiz-title"
              className="block text-sm font-medium text-slate-800"
            >
              Quiz Title
            </label>
            <input
              id="quiz-title"
              type="text"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setTitleEdited(true);
              }}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="quiz-type"
              className="block text-sm font-medium text-slate-800"
            >
              Quiz Mode
            </label>
            <select
              id="quiz-type"
              value={quizType}
              onChange={(e) => setQuizType(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
            >
              <option value="chapter">Chapter Quiz</option>
              <option value="topic">Topic Quiz</option>
              <option value="diagnostic">Diagnostic Quiz</option>
              <option value="quick">Quick Quiz</option>
              <option value="revision">Revision Quiz</option>
              <option value="teacher">Teacher Assigned Style</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="quiz-count"
              className="block text-sm font-medium text-slate-800"
            >
              Question Count
            </label>
            <input
              id="quiz-count"
              type="number"
              min={1}
              max={100}
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value) || 1)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label
              htmlFor="quiz-duration"
              className="block text-sm font-medium text-slate-800"
            >
              Duration (Minutes)
            </label>
            <input
              id="quiz-duration"
              type="number"
              min={1}
              max={240}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value) || 1)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="quiz-correct-marks"
                className="block text-sm font-medium text-slate-800"
              >
                Correct (+)
              </label>
              <input
                id="quiz-correct-marks"
                type="number"
                step="0.5"
                min={0.5}
                value={correctMarks}
                onChange={(e) => setCorrectMarks(Number(e.target.value) || 1)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
            <div>
              <label
                htmlFor="quiz-wrong-marks"
                className="block text-sm font-medium text-slate-800"
              >
                Negative (-)
              </label>
              <input
                id="quiz-wrong-marks"
                type="number"
                step="0.25"
                max={0}
                value={wrongMarks}
                onChange={(e) => setWrongMarks(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <fieldset className="grid grid-cols-3 gap-2 sm:col-span-2">
            <legend className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Difficulty Mix Targets (Optional)
            </legend>
            <div>
              <label htmlFor="mix-easy" className="block text-xs text-slate-700">
                Easy
              </label>
              <input
                id="mix-easy"
                type="number"
                min={0}
                value={easyCount}
                onChange={(e) => setEasyCount(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="mix-medium" className="block text-xs text-slate-700">
                Medium
              </label>
              <input
                id="mix-medium"
                type="number"
                min={0}
                value={mediumCount}
                onChange={(e) => setMediumCount(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              />
            </div>
            <div>
              <label htmlFor="mix-hard" className="block text-xs text-slate-700">
                Hard
              </label>
              <input
                id="mix-hard"
                type="number"
                min={0}
                value={hardCount}
                onChange={(e) => setHardCount(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-1.5 text-sm"
              />
            </div>
          </fieldset>

          <div className="flex items-end justify-between gap-4">
            <label className="flex items-center gap-2 text-sm text-slate-800">
              <input
                type="checkbox"
                checked={shuffleQuestions}
                onChange={(e) => setShuffleQuestions(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-700"
              />
              Randomize Order
            </label>
            <button
              type="submit"
              disabled={submitting || available === 0}
              className="rounded-md bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
            >
              {submitting ? "Generating..." : "Create Quiz"}
            </button>
          </div>
        </form>
      </section>

      <section aria-labelledby="quiz-list-heading" className="space-y-4">
        <h2
          id="quiz-list-heading"
          className="text-lg font-semibold text-slate-900"
        >
          Your & Assigned Quizzes
        </h2>

        {loading ? <LoadingCard message="Loading quizzes..." /> : null}

        {!loading && quizzes.length === 0 ? (
          <EmptyState
            title="No Quizzes Created Yet"
            description="Configure a timed quiz above using published curriculum questions to begin."
          />
        ) : null}

        <div className="grid gap-4 md:grid-cols-2">
          {quizzes.map((q) => (
            <article
              key={q.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge tone="neutral">{q.quiz_type}</StatusBadge>
                  <span className="text-xs text-slate-500">
                    {q.duration_seconds
                      ? `${Math.round(q.duration_seconds / 60)} min`
                      : "Untimed"}
                  </span>
                </div>
                <h3 className="mt-2 text-base font-semibold text-slate-900">
                  {q.title}
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  {q.question_count} questions ·{" "}
                  {q.shuffle_questions ? "Randomized" : "Fixed sequence"}
                </p>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                {q.is_mine && confirmDeleteId === q.id ? (
                  <div
                    role="group"
                    aria-label={`Confirm deleting ${q.title}`}
                    className="mr-auto flex flex-wrap items-center gap-2 text-sm text-slate-700"
                  >
                    <span>Delete this quiz? Your past scores stay.</span>
                    <button
                      type="button"
                      disabled={deletingId === q.id}
                      onClick={() => void handleDeleteQuiz(q.id)}
                      className="rounded-md bg-rose-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                    >
                      {deletingId === q.id ? "Deleting..." : "Yes, delete"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded-md border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </div>
                ) : q.is_mine ? (
                  <button
                    type="button"
                    aria-label={`Delete ${q.title}`}
                    onClick={() => setConfirmDeleteId(q.id)}
                    className="mr-auto rounded-md border border-rose-200 px-3 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50"
                  >
                    Delete
                  </button>
                ) : null}
                <button
                  type="button"
                  disabled={launchingId === q.id}
                  onClick={() => void handleStartQuiz(q.id)}
                  className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {launchingId === q.id ? "Starting..." : "Start Timed Attempt"}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
