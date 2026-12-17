"use client";

import type {
  CurriculumTreeResponse,
  StudentDashboardResponse,
} from "@go4guru/contracts";
import { LoadingCard } from "@go4guru/ui";
import Link from "next/link";
import { CreditBalanceChip } from "@/components/credits/credit-balance-chip";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  fetchCurriculumTree,
  fetchGrades,
  fetchStudentDashboard,
} from "@/lib/api-client";
import {
  buildStudentChapters,
  curriculumHref,
  parseGradeNumber,
} from "@/lib/curriculum-chapters";
import { useAuth } from "@/lib/auth-context";
import {
  addSchoolLessonToState,
  buildFoundationTopics,
  buildStudyQueue,
  buildWeeklyGoals,
  type ChapterMasteryStatus,
  computeSubjectMasterySummary,
  createDefaultPersistedState,
  cycleChapterMastery,
  type DashboardMode,
  filterTasksForView,
  getTimeGreeting,
  type PersistedDashboardState,
  toggleStudyTaskCompletion,
} from "@/lib/dashboard-logic";
import {
  EXAM_OPTIONS,
  LANGUAGE_OPTIONS,
  type OnboardingProfileRecord,
} from "@/lib/onboarding-logic";
import { DashboardSidebar } from "./dashboard-sidebar";
import { FocusTimerModal } from "./focus-timer-modal";
import { MemoryCurveCard } from "./memory-curve-card";
import { QuickAskDrawer } from "./quick-ask-drawer";
import { BrandLogo, BrandMark, BrandName } from "@/components/brand/brand";

const MODE_TABS: { id: DashboardMode; label: string }[] = [
  { id: "daily", label: "Daily Study" },
  { id: "exam", label: "Exam Prep" },
  { id: "skills", label: "Skill Builder" },
];

const MASTERY_LABELS: Record<ChapterMasteryStatus, string> = {
  not_started: "Not started",
  familiar: "Familiar",
  proficient: "Proficient",
  mastered: "Mastered",
};

const MASTERY_TEXT_TONE: Record<ChapterMasteryStatus, string> = {
  not_started: "text-slate-500",
  familiar: "text-amber-700",
  proficient: "text-[#1D4ED8]",
  mastered: "text-emerald-700",
};

function getSubjectAccent(subject: string): {
  bar: string;
  activeBg: string;
  activeBorder: string;
  symbol: string;
} {
  const lower = subject.toLowerCase();
  if (lower.includes("math")) {
    return {
      bar: "bg-[#1D4ED8]",
      activeBg: "bg-[#EEF3FF]",
      activeBorder: "border-[#1D4ED8]",
      symbol: "Σ",
    };
  }
  if (
    lower.includes("science") ||
    lower.includes("phys") ||
    lower.includes("chem") ||
    lower.includes("bio")
  ) {
    return {
      bar: "bg-emerald-600",
      activeBg: "bg-emerald-50/80",
      activeBorder: "border-emerald-600",
      symbol: "Δ",
    };
  }
  if (lower.includes("english")) {
    return {
      bar: "bg-amber-600",
      activeBg: "bg-amber-50/80",
      activeBorder: "border-amber-600",
      symbol: "Aa",
    };
  }
  return {
    bar: "bg-[#1565E8]",
    activeBg: "bg-slate-100",
    activeBorder: "border-[#1565E8]",
    symbol: "</>",
  };
}

export function StudentDashboardStudio() {
  const router = useRouter();
  const { token, user, initializing, clearSession } = useAuth();

  const [loading, setLoading] = useState(true);
  const [onboarding, setOnboarding] = useState<OnboardingProfileRecord | null>(
    null
  );
  const [dashState, setDashState] = useState<PersistedDashboardState>(
    createDefaultPersistedState
  );
  const [liveMetrics, setLiveMetrics] =
    useState<StudentDashboardResponse | null>(null);

  // Local interactive UI states
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<string>("ALL");
  const [selectedExamsDraft, setSelectedExamsDraft] = useState<string[]>([]);
  const [examSaveNotice, setExamSaveNotice] = useState<string | null>(null);
  const [savingExams, setSavingExams] = useState(false);

  const [boardPrompt, setBoardPrompt] = useState("");
  const [schoolLessonInput, setSchoolLessonInput] = useState("");
  const [schoolLessonFeedback, setSchoolLessonFeedback] = useState<string | null>(
    null
  );
  const [chapterQuery, setChapterQuery] = useState("");

  const [focusModalOpen, setFocusModalOpen] = useState(false);
  const [quickAskOpen, setQuickAskOpen] = useState(false);
  const [quickAskChapterId, setQuickAskChapterId] = useState<string | null>(
    null
  );
  const [greeting, setGreeting] = useState("Welcome back");

  useEffect(() => {
    setGreeting(getTimeGreeting(new Date().getHours()));
  }, []);

  useEffect(() => {
    if (initializing) return;
    if (!token && !user) {
      router.replace("/login?next=/dashboard");
      return;
    }

    let active = true;
    async function loadWorkspace() {
      setLoading(true);
      const statePromise = fetch("/api/dashboard-state", { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok) return null;
          return (await res.json()) as {
            state?: PersistedDashboardState;
            onboarding?: OnboardingProfileRecord | null;
          };
        })
        .catch(() => null);

      const metricsPromise =
        token && token !== "better-auth-session"
          ? fetchStudentDashboard(token).catch(() => null)
          : Promise.resolve(null);

      const [statePayload, metrics] = await Promise.all([
        statePromise,
        metricsPromise,
      ]);

      if (!active) return;

      if (statePayload?.state) {
        setDashState(statePayload.state);
        if (!statePayload.onboarding && Array.isArray(statePayload.state.selectedExams)) {
          setSelectedExamsDraft(statePayload.state.selectedExams);
        }
      }
      if (statePayload?.onboarding) {
        setOnboarding(statePayload.onboarding);
        setSelectedExamsDraft(
          statePayload.onboarding.exams.length > 0
            ? statePayload.onboarding.exams
            : statePayload.state?.selectedExams ?? []
        );
      }
      if (metrics) {
        setLiveMetrics(metrics);
      }
      setLoading(false);
    }

    void loadWorkspace();
    return () => {
      active = false;
    };
  }, [initializing, token, user, router]);

  const persistState = useCallback(
    async (
      nextState: PersistedDashboardState,
      examsOverride?: string[]
    ) => {
      try {
        const res = await fetch("/api/dashboard-state", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            state: nextState,
            ...(examsOverride ? { exams: examsOverride } : {}),
          }),
        });
        if (res.ok) {
          const payload = (await res.json()) as {
            onboarding?: OnboardingProfileRecord | null;
          };
          if (payload.onboarding) {
            setOnboarding(payload.onboarding);
          }
        }
      } catch {
        // Optimistic UI remains responsive; retries on next action
      }
    },
    []
  );

  const gradeLabel = onboarding?.gradeLabel ?? "Class 10";
  const board = onboarding?.board ?? "CBSE";
  const userSubjects = useMemo(
    () =>
      onboarding && onboarding.subjects.length > 0
        ? onboarding.subjects
        : ["Mathematics", "Science", "English"],
    [onboarding]
  );
  const activeExams = useMemo(
    () => (onboarding ? onboarding.exams : selectedExamsDraft),
    [onboarding, selectedExamsDraft]
  );

  const primaryLanguageTitle = useMemo(() => {
    const code = onboarding?.primaryLanguage ?? "en";
    return (
      LANGUAGE_OPTIONS.find((item) => item.code === code)?.title ?? "English"
    );
  }, [onboarding]);

  // Real textbook chapters for the student's class, loaded from the published curriculum.
  const [curriculumTree, setCurriculumTree] =
    useState<CurriculumTreeResponse | null>(null);
  useEffect(() => {
    const gradeNumber = parseGradeNumber(gradeLabel);
    if (gradeNumber === null) {
      setCurriculumTree(null);
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const grades = await fetchGrades();
        const grade = grades.find((g) => g.number === gradeNumber);
        const tree = grade
          ? await fetchCurriculumTree({ gradeId: grade.id })
          : null;
        if (!cancelled) setCurriculumTree(tree);
      } catch {
        // Keep the guided chapter set if the curriculum service is unreachable.
        if (!cancelled) setCurriculumTree(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [gradeLabel]);

  const allChapters = useMemo(
    () => buildStudentChapters(curriculumTree, gradeLabel, userSubjects),
    [curriculumTree, gradeLabel, userSubjects]
  );

  const activeSubjectForPanels =
    selectedSubject === "ALL" ? userSubjects[0] ?? "Mathematics" : selectedSubject;

  const visibleChapters = useMemo(() => {
    const bySubj = allChapters.filter(
      (ch) =>
        selectedSubject === "ALL"
          ? ch.subject === activeSubjectForPanels
          : ch.subject === selectedSubject
    );
    const trimmed = chapterQuery.trim().toLowerCase();
    if (!trimmed) return bySubj;
    return bySubj.filter(
      (ch) =>
        ch.title.toLowerCase().includes(trimmed) ||
        ch.unit.toLowerCase().includes(trimmed)
    );
  }, [allChapters, selectedSubject, activeSubjectForPanels, chapterQuery]);

  const activeSubjectChapters = useMemo(
    () => allChapters.filter((ch) => ch.subject === activeSubjectForPanels),
    [allChapters, activeSubjectForPanels]
  );

  const activeSubjectMastery = useMemo(
    () =>
      computeSubjectMasterySummary(
        activeSubjectChapters,
        dashState.chapterMastery
      ),
    [activeSubjectChapters, dashState.chapterMastery]
  );

  const allTasks = useMemo(
    () => buildStudyQueue(gradeLabel, userSubjects, activeExams, dashState, allChapters),
    [gradeLabel, userSubjects, activeExams, dashState, allChapters]
  );

  const visibleTasks = useMemo(
    () => filterTasksForView(allTasks, dashState.activeMode, selectedSubject),
    [allTasks, dashState.activeMode, selectedSubject]
  );

  const completedVisibleCount = visibleTasks.filter((t) => t.completed).length;
  const primaryTask =
    visibleTasks.find((t) => !t.completed) ?? visibleTasks[0] ?? null;

  const weeklyGoals = useMemo(
    () =>
      buildWeeklyGoals(
        gradeLabel,
        userSubjects,
        dashState,
        selectedSubject,
        allChapters
      ),
    [gradeLabel, userSubjects, dashState, selectedSubject, allChapters]
  );

  const foundationTopics = useMemo(
    () =>
      buildFoundationTopics(
        gradeLabel,
        userSubjects,
        dashState,
        selectedSubject,
        allChapters
      ),
    [gradeLabel, userSubjects, dashState, selectedSubject, allChapters]
  );

  const quickBoardSuggestions = useMemo(() => {
    const picks = activeSubjectChapters.slice(0, 3).map((ch) => ch.title);
    if (picks.length > 0) return picks;
    return [
      "Quadratic Equations",
      "Laws of Motion",
      "Balancing Chemical Equations",
    ];
  }, [activeSubjectChapters]);

  // Handlers
  function handleModeChange(mode: DashboardMode) {
    const next: PersistedDashboardState = { ...dashState, activeMode: mode };
    setDashState(next);
    void persistState(next);
  }

  function handleToggleExamDraft(examId: string) {
    setExamSaveNotice(null);
    if (examId === "School Exams Only") {
      setSelectedExamsDraft((prev) =>
        prev.includes("School Exams Only") ? [] : ["School Exams Only"]
      );
      return;
    }
    setSelectedExamsDraft((prev) => {
      const cleaned = prev.filter((item) => item !== "School Exams Only");
      return cleaned.includes(examId)
        ? cleaned.filter((item) => item !== examId)
        : [...cleaned, examId];
    });
  }

  async function handleSaveExamRoadmap(dismissOnly = false) {
    setSavingExams(true);
    const nextExams = dismissOnly ? [] : selectedExamsDraft;
    if (dismissOnly) setSelectedExamsDraft([]);
    const nextState: PersistedDashboardState = {
      ...dashState,
      examPlannerDismissed: dismissOnly,
      selectedExams: nextExams,
    };
    setDashState(nextState);
    await persistState(nextState, nextExams);
    setSavingExams(false);
    setExamSaveNotice(
      dismissOnly
        ? "Focus set to school syllabus only."
        : nextExams.length > 0
          ? `Saved roadmap: ${nextExams.join(" · ")}`
          : "Saved roadmap for school & board mastery."
    );
  }

  function handleToggleTask(taskId: string) {
    const next = toggleStudyTaskCompletion(dashState, taskId);
    setDashState(next);
    void persistState(next);
  }

  function handleCycleChapterStatus(chapterId: string) {
    const current = dashState.chapterMastery[chapterId];
    const nextStatus = cycleChapterMastery(current);
    const next: PersistedDashboardState = {
      ...dashState,
      chapterMastery: {
        ...dashState.chapterMastery,
        [chapterId]: nextStatus,
      },
    };
    setDashState(next);
    void persistState(next);
  }

  function handleMasteryEarnedFromQuickCheck(chapterId: string) {
    const current = dashState.chapterMastery[chapterId];
    const promoted: ChapterMasteryStatus =
      current === "proficient" || current === "mastered"
        ? "mastered"
        : current === "familiar"
          ? "proficient"
          : "familiar";
    const next: PersistedDashboardState = {
      ...dashState,
      chapterMastery: {
        ...dashState.chapterMastery,
        [chapterId]: promoted,
      },
    };
    setDashState(next);
    void persistState(next);
  }

  function handleIncrementWeeklyGoal(goalId: string, target: number) {
    const current = dashState.weeklyGoalDrills[goalId] ?? 0;
    const nextVal = current >= target ? 0 : current + 1;
    const next: PersistedDashboardState = {
      ...dashState,
      weeklyGoalDrills: {
        ...dashState.weeklyGoalDrills,
        [goalId]: nextVal,
      },
    };
    setDashState(next);
    void persistState(next);
  }

  function handleBoardPromptSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = boardPrompt.trim();
    if (!trimmed) {
      router.push("/whiteboard");
      return;
    }
    router.push(`/whiteboard?topic=${encodeURIComponent(trimmed)}`);
  }

  function handleSchoolLessonSubmit(e: FormEvent) {
    e.preventDefault();
    const result = addSchoolLessonToState(
      dashState,
      schoolLessonInput,
      activeSubjectForPanels
    );
    if (!result.ok) {
      setSchoolLessonFeedback(result.message);
      return;
    }
    setDashState(result.state);
    setSchoolLessonInput("");
    setSchoolLessonFeedback(
      `Added "${result.entry.topic}" to your study queue above.`
    );
    void persistState(result.state);
  }

  async function handleSignOut() {
    await clearSession();
    router.push("/login");
  }

  const displayName = user?.display_name ?? "Learner";
  const modeHeadlineNote =
    dashState.activeMode === "exam"
      ? "Targeted mocks, high-yield chapters, and accuracy tracking."
      : dashState.activeMode === "skills"
        ? "Visual problem solving, Olympiad depth, and active reasoning."
        : "Understand each chapter clearly before moving on.";

  if (initializing || loading) {
    return (
      <main
        id="main-content"
        className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6"
      >
        <div className="w-full max-w-md">
          <LoadingCard message="Opening your Nilaa AI study studio..." />
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
      <DashboardSidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        userName={displayName}
        gradeLabel={gradeLabel}
        board={board}
        streakDays={dashState.streakDays}
        completedToday={completedVisibleCount}
        totalToday={visibleTasks.length}
        onOpenFocusReset={() => setFocusModalOpen(true)}
        onSignOut={() => void handleSignOut()}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar (hidden on lg+) */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xs lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-[#0A48CD]"
          >
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
              <path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>

          <Link
            href="/"
            className="inline-flex items-center gap-2 font-display text-base font-bold text-[#0A48CD] whitespace-nowrap"
          >
            <BrandLogo className="h-7" />
          </Link>

          <div className="flex items-center gap-2">
            <CreditBalanceChip className="h-8 px-2.5" />
            <Link
              href="/whiteboard"
              className="rounded-lg bg-[#1565E8] px-3 py-1.5 text-xs font-semibold text-white whitespace-nowrap"
            >
              Board ↗
            </Link>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1220px] flex-1 space-y-5 px-4 py-5 sm:px-7 sm:py-6"
        >
          {/* 1. Greeting + Mode Switcher Header */}
          <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div>
              <h1
                className="font-display text-3xl font-bold tracking-tight text-[#0A48CD] sm:text-4xl"
                style={{ textWrap: "balance" }}
              >
                {greeting}, {displayName}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                <span>{gradeLabel}</span>
                <span aria-hidden="true"> · </span>
                <span>{board}</span>
                {onboarding?.schoolName ? (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>{onboarding.schoolName}</span>
                  </>
                ) : null}
                <span aria-hidden="true"> · </span>
                <span>{modeHeadlineNote}</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
            <CreditBalanceChip className="hidden lg:inline-flex" />
            {/* 3-Mode Segmented Control */}
            <div
              role="tablist"
              aria-label="Learning focus mode"
              className="inline-flex w-fit items-center gap-1 rounded-2xl border border-slate-200 bg-white p-1"
            >
              {MODE_TABS.map((tab) => {
                const isActive = dashState.activeMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => handleModeChange(tab.id)}
                    className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm whitespace-nowrap shrink-0 ${
                      isActive
                        ? "bg-[#1565E8] text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-[#0A48CD]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            </div>
          </header>

          {/* Onboarding nudge only if profile hasn't been completed yet */}
          {!onboarding ? (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-[#FFFDF6] px-5 py-4 text-sm text-amber-950">
              <div>
                <p className="font-semibold text-[#0A48CD]">
                  Personalize your syllabus in 60 seconds
                </p>
                <p className="mt-0.5 text-slate-600">
                  Choose your exact class (3–12), school board, focus subjects, and teaching language.
                </p>
              </div>
              <Link
                href="/onboarding"
                className="rounded-xl bg-[#1565E8] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0A48CD] whitespace-nowrap"
              >
                Complete setup →
              </Link>
            </div>
          ) : null}

          {/* 2. Collapsible Exam Roadmap Planner */}
          {!dashState.examPlannerDismissed ? (
            <section
              aria-label="Exam roadmap planner"
              className="rounded-2xl border border-[#1D4ED8]/20 bg-white p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0A48CD] sm:text-xl">
                    Plan your year with Nilaa AI
                  </h2>
                  <p className="mt-0.5 text-sm text-slate-600">
                    Select any competitive exams you are preparing for so Nilaa AI tunes your weekly drills and mock sets.
                  </p>
                </div>
                {activeExams.length > 0 ? (
                  <p className="text-xs font-medium text-[#1D4ED8]">
                    Active: {activeExams.join(" · ")}
                  </p>
                ) : null}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {EXAM_OPTIONS.map((exam) => {
                  const selected = selectedExamsDraft.includes(exam.id);
                  return (
                    <button
                      key={exam.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => handleToggleExamDraft(exam.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition sm:text-sm whitespace-nowrap ${
                        selected
                          ? "border-[#1D4ED8] bg-[#EEF3FF] text-[#0A48CD] ring-1 ring-[#1D4ED8]"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {exam.title}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3.5 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  disabled={savingExams}
                  onClick={() => void handleSaveExamRoadmap(false)}
                  className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#1E40AF] disabled:opacity-60 whitespace-nowrap"
                >
                  {savingExams ? "Saving..." : "Save my plan"}
                </button>
                <button
                  type="button"
                  disabled={savingExams}
                  onClick={() => void handleSaveExamRoadmap(true)}
                  className="text-sm font-medium text-slate-600 underline-offset-4 hover:text-[#0A48CD] hover:underline whitespace-nowrap"
                >
                  Not preparing for any
                </button>
                {activeExams.includes("SAT / ACT") ? (
                  <Link
                    href="/pyq/sat-act"
                    className="rounded-xl border border-[#1D4ED8]/30 bg-[#EEF3FF] px-4 py-2 text-sm font-semibold text-[#0A48CD] transition hover:border-[#1D4ED8] whitespace-nowrap"
                  >
                    Open SAT &amp; ACT practice →
                  </Link>
                ) : null}
                {examSaveNotice ? (
                  <span role="status" className="text-xs font-medium text-emerald-700">
                    {examSaveNotice}
                  </span>
                ) : null}
              </div>
            </section>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 text-xs text-slate-600">
              <span>
                Track:{" "}
                <strong className="text-[#0A48CD]">
                  {activeExams.length > 0
                    ? activeExams.join(" · ")
                    : `${gradeLabel} ${board} School Focus`}
                </strong>
                <span aria-hidden="true"> · </span>
                <span>Teaching in {primaryLanguageTitle}</span>
                {activeExams.includes("SAT / ACT") ? (
                  <>
                    <span aria-hidden="true"> · </span>
                    <Link href="/pyq/sat-act" className="font-semibold text-[#1D4ED8] hover:underline">
                      SAT &amp; ACT practice
                    </Link>
                  </>
                ) : null}
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = { ...dashState, examPlannerDismissed: false };
                  setDashState(next);
                  void persistState(next);
                }}
                className="font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap"
              >
                Adjust exam roadmap
              </button>
            </div>
          )}

          {/* 3. Interactive Subject Switcher Bar */}
          <section aria-label="Subject filter">
            <div className="flex gap-3 overflow-x-auto pb-1">
              <button
                type="button"
                aria-pressed={selectedSubject === "ALL"}
                onClick={() => setSelectedSubject("ALL")}
                className={`flex min-w-[132px] shrink-0 flex-col justify-center rounded-2xl border px-4 py-3 text-left transition whitespace-nowrap ${
                  selectedSubject === "ALL"
                    ? "border-[#1565E8] bg-[#1565E8] text-white"
                    : "border-slate-200 bg-white text-slate-800 hover:border-slate-300"
                }`}
              >
                <span className="text-sm font-semibold">All subjects</span>
                <span
                  className={`mt-0.5 text-xs tabular-nums ${
                    selectedSubject === "ALL"
                      ? "text-indigo-200"
                      : "text-slate-500"
                  }`}
                >
                  {userSubjects.length} active
                </span>
              </button>

              {userSubjects.map((subject) => {
                const subjChapters = allChapters.filter(
                  (c) => c.subject === subject
                );
                const summary = computeSubjectMasterySummary(
                  subjChapters,
                  dashState.chapterMastery
                );
                const accent = getSubjectAccent(subject);
                const isActive = selectedSubject === subject;
                return (
                  <button
                    key={subject}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setSelectedSubject(subject)}
                    className={`flex min-w-[205px] shrink-0 flex-col justify-between rounded-2xl border px-4 py-3 text-left transition ${
                      isActive
                        ? `${accent.activeBorder} ${accent.activeBg} ring-1 ring-inset ring-current/15`
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-2 text-sm font-semibold text-[#0A48CD] whitespace-nowrap">
                        <span
                          aria-hidden="true"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white font-mono text-xs font-bold text-[#0A48CD]"
                        >
                          {accent.symbol}
                        </span>
                        <span>{subject}</span>
                      </span>
                      <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums">
                        {summary.progressPct > 0
                          ? `${summary.progressPct}%`
                          : "Start"}
                      </span>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${accent.bar}`}
                        style={{
                          width: `${Math.max(summary.progressPct, summary.progressPct > 0 ? 8 : 0)}%`,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Hero Action Row: Up Next Today (8 cols) + Live Whiteboard Quick Launch (4 cols) */}
          <div className="grid items-stretch gap-5 lg:grid-cols-12">
            {/* Up Next Today Interactive Study Queue */}
            <section
              aria-label="Up Next Today"
              className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-[#FFFDF5] p-5 sm:p-6 lg:col-span-8"
            >
              <div className="grid items-center gap-5 md:grid-cols-12">
                <div className="md:col-span-9">
                  <p className="text-xs font-semibold text-amber-800">
                    Next in {primaryTask?.subject ?? activeSubjectForPanels} ·{" "}
                    {primaryTask?.dueLabel ?? "Today's plan"}
                  </p>
                  <h2
                    className="mt-1.5 font-display text-2xl font-bold leading-tight tracking-tight text-[#0A48CD] sm:text-[1.75rem]"
                    style={{ textWrap: "balance" }}
                  >
                    {primaryTask
                      ? primaryTask.title
                      : "All scheduled tasks completed today"}
                  </h2>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600 tabular-nums">
                    <span>{primaryTask?.durationMin ?? 10} min focus</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {completedVisibleCount} of {visibleTasks.length} done today
                    </span>
                  </div>

                  {/* Interactive Daily Queue List */}
                  <div className="mt-4 space-y-1.5 border-t border-amber-200/70 pt-3">
                    {visibleTasks.slice(0, 4).map((task) => (
                      <label
                        key={task.id}
                        className="flex cursor-pointer items-center justify-between gap-3 rounded-xl px-2 py-1 text-sm transition hover:bg-amber-100/50"
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={task.completed}
                            onChange={() => handleToggleTask(task.id)}
                            className="h-4 w-4 shrink-0 rounded border-amber-400 text-[#0A48CD] focus:ring-[#1D4ED8]"
                          />
                          <span
                            className={`truncate ${
                              task.completed
                                ? "text-slate-400 line-through"
                                : "font-medium text-slate-800"
                            }`}
                          >
                            {task.title}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-xs text-slate-500 tabular-nums">
                          {task.durationMin} min
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {/* Original Architectural Study Notebook SVG */}
                <div className="hidden justify-center md:col-span-3 md:flex">
                  <svg
                    viewBox="0 0 180 150"
                    className="h-32 w-36"
                    role="img"
                    aria-label="Open study notebook illustration"
                  >
                    <ellipse cx="90" cy="136" rx="64" ry="8" fill="#FDE68A" opacity="0.65" />
                    {/* Left page */}
                    <path
                      d="M 22 36 Q 56 28 90 38 L 90 118 Q 56 108 22 116 Z"
                      fill="#FFFFFF"
                      stroke="#0A48CD"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                    />
                    {/* Right page */}
                    <path
                      d="M 158 36 Q 124 28 90 38 L 90 118 Q 124 108 158 116 Z"
                      fill="#FFFFFF"
                      stroke="#0A48CD"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                    />
                    {/* Formula & diagram lines */}
                    <line x1="34" y1="54" x2="76" y2="54" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
                    <line x1="34" y1="68" x2="72" y2="68" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
                    <line x1="34" y1="82" x2="66" y2="82" stroke="#1D4ED8" strokeWidth="3" strokeLinecap="round" />
                    <line x1="34" y1="96" x2="74" y2="96" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
                    {/* Geometric triangle diagram on right page */}
                    <polygon
                      points="104,96 144,96 144,62"
                      fill="#EEF3FF"
                      stroke="#1D4ED8"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                    <rect x="136" y="88" width="8" height="8" fill="none" stroke="#1D4ED8" strokeWidth="1.5" />
                    {/* Bookmark ribbon */}
                    <path d="M 122 18 H 152 V 42 L 137 34 L 122 42 Z" fill="#D97706" />
                    <text x="137" y="31" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700" fontFamily="sans-serif">
                      {getSubjectAccent(activeSubjectForPanels).symbol}
                    </text>
                  </svg>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4">
                <Link
                  href={
                    primaryTask
                      ? `${primaryTask.targetRoute}?topic=${encodeURIComponent(primaryTask.title)}`
                      : "/practice"
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1565E8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0A48CD] whitespace-nowrap"
                >
                  <span aria-hidden="true">▶</span>
                  <span>Start now</span>
                </Link>
                <Link
                  href="/revision"
                  className="text-sm font-semibold text-amber-900 underline-offset-4 hover:underline whitespace-nowrap"
                >
                  See my full plan →
                </Link>
              </div>
            </section>

            {/* Right: Learn with Nilaa AI Live Board Prompt Box */}
            <section
              aria-label="Learn with Nilaa AI Live Board"
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <BrandMark className="h-10 w-10" />
                  <div>
                    <h2 className="font-display text-lg font-bold leading-snug text-[#0A48CD]">
                      Learn with <BrandName className="text-lg" swoosh={false} />
                    </h2>
                    <p className="text-xs text-slate-500">
                      Live whiteboard &amp; voice in {primaryLanguageTitle}
                    </p>
                  </div>
                </div>

                <form onSubmit={handleBoardPromptSubmit} className="mt-4">
                  <label
                    htmlFor="board-topic-input"
                    className="block text-sm font-semibold text-[#0A48CD]"
                  >
                    What in {activeSubjectForPanels} should we sketch?
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      id="board-topic-input"
                      type="text"
                      value={boardPrompt}
                      onChange={(e) => setBoardPrompt(e.target.value)}
                      placeholder="Type a topic or paste a question..."
                      className="min-w-0 flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                    />
                    <button
                      type="submit"
                      aria-label="Open topic on Nilaa AI Live Whiteboard"
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-white transition hover:bg-[#1E40AF]"
                    >
                      ↗
                    </button>
                  </div>
                </form>

                {/* Clickable Starter Topics */}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {quickBoardSuggestions.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setBoardPrompt(topic)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-left text-xs font-medium text-[#0A48CD] transition hover:border-[#1D4ED8]/40 hover:bg-[#EEF3FF]"
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>

              {/* Quick Modality Launchers */}
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3.5">
                <Link
                  href="/whiteboard"
                  className="flex flex-col items-center justify-center rounded-xl border border-slate-200 px-2 py-2 text-center text-xs font-semibold text-[#0A48CD] transition hover:border-[#1D4ED8]/40 hover:bg-[#EEF3FF]"
                >
                  <span>Voice Board</span>
                </Link>
                <Link
                  href="/tutor"
                  className="flex flex-col items-center justify-center rounded-xl border border-slate-200 px-2 py-2 text-center text-xs font-semibold text-[#0A48CD] transition hover:border-[#1D4ED8]/40 hover:bg-[#EEF3FF]"
                >
                  <span>AI Chat</span>
                </Link>
                <Link
                  href="/homework"
                  className="flex flex-col items-center justify-center rounded-xl border border-slate-200 px-2 py-2 text-center text-xs font-semibold text-[#0A48CD] transition hover:border-[#1D4ED8]/40 hover:bg-[#EEF3FF]"
                >
                  <span>Homework</span>
                </Link>
              </div>
            </section>
          </div>

          {/* 5. Chapters + Mastery Breakdown Split */}
          <div className="grid items-start gap-6 lg:grid-cols-12">
            {/* Chapters Panel (8 cols) */}
            <section
              aria-label={`${activeSubjectForPanels} Chapters`}
              className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-8"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#0A48CD]">
                    {activeSubjectForPanels} chapters
                  </h2>
                  <p className="mt-1 text-xs font-medium text-slate-600 tabular-nums">
                    {activeSubjectMastery.mastered} of {activeSubjectMastery.total}{" "}
                    mastered · {activeSubjectMastery.proficient} proficient ·{" "}
                    {gradeLabel}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <input
                    type="search"
                    value={chapterQuery}
                    onChange={(e) => setChapterQuery(e.target.value)}
                    placeholder="Filter chapters..."
                    aria-label="Filter chapters"
                    className="w-40 rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-800 focus:border-[#1D4ED8] focus:outline-none sm:w-48"
                  />
                  <Link
                    href={curriculumHref(gradeLabel, activeSubjectForPanels)}
                    className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap"
                  >
                    All chapters →
                  </Link>
                </div>
              </div>

              {/* Overall Subject Progress Track */}
              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                  style={{ width: `${activeSubjectMastery.progressPct}%` }}
                />
              </div>

              {/* Chapter Rows */}
              <ul className="mt-4 divide-y divide-slate-100">
                {visibleChapters.length === 0 ? (
                  <li className="py-8 text-center text-sm text-slate-500">
                    No chapters matched &ldquo;{chapterQuery}&rdquo;.{" "}
                    <button
                      type="button"
                      onClick={() => setChapterQuery("")}
                      className="font-semibold text-[#1D4ED8] underline"
                    >
                      Clear filter
                    </button>
                  </li>
                ) : (
                  visibleChapters.map((chapter) => {
                    const status =
                      dashState.chapterMastery[chapter.id] ?? "not_started";
                    return (
                      <li
                        key={chapter.id}
                        className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0A48CD]">
                            {chapter.sequenceNo ? (
                              <span className="mr-2 font-mono text-xs text-slate-400 tabular-nums">
                                {String(chapter.sequenceNo).padStart(2, "0")}
                              </span>
                            ) : null}
                            {chapter.title}
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <button
                              type="button"
                              onClick={() => handleCycleChapterStatus(chapter.id)}
                              title="Click to update your self-assessed chapter status"
                              className={`font-semibold hover:underline ${MASTERY_TEXT_TONE[status]}`}
                            >
                              {MASTERY_LABELS[status]}
                            </button>
                            <span aria-hidden="true">·</span>
                            <span>{chapter.unit}</span>
                            {chapter.examWeight ? (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{chapter.examWeight}</span>
                              </>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          {chapter.quickQuestion ? (
                            <button
                              type="button"
                              onClick={() => {
                                setQuickAskChapterId(chapter.id);
                                setQuickAskOpen(true);
                              }}
                              className="rounded-lg border border-[#1D4ED8]/25 bg-[#EEF3FF] px-3 py-1.5 text-xs font-semibold text-[#0A48CD] transition hover:bg-[#E0E8FF] whitespace-nowrap"
                            >
                              Quick check
                            </button>
                          ) : null}
                          <Link
                            href={`/whiteboard?topic=${encodeURIComponent(chapter.title)}`}
                            className="rounded-lg border border-amber-200 bg-[#FFFDF5] px-3 py-1.5 text-xs font-semibold text-amber-950 transition hover:bg-amber-100/70 whitespace-nowrap"
                          >
                            Teach
                          </Link>
                          <Link
                            href={
                              chapter.curriculumChapterId && chapter.curriculumSubjectId
                                ? `/practice?chapterId=${chapter.curriculumChapterId}&subjectId=${chapter.curriculumSubjectId}`
                                : `/practice?topic=${encodeURIComponent(chapter.title)}`
                            }
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 whitespace-nowrap"
                          >
                            Practice
                          </Link>
                        </div>
                      </li>
                    );
                  })
                )}
              </ul>
            </section>

            {/* Right: Mastery Breakdown Card (4 cols) */}
            <section
              aria-label={`${activeSubjectForPanels} Mastery`}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-4"
            >
              <div>
                <h2 className="font-display text-xl font-bold text-[#0A48CD]">
                  {activeSubjectForPanels} mastery
                </h2>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {activeSubjectMastery.total - activeSubjectMastery.notStarted}{" "}
                  of {activeSubjectMastery.total} chapters started
                </p>

                <div className="mt-5 flex items-baseline gap-2">
                  <span className="font-mono text-4xl font-bold text-emerald-700 tabular-nums">
                    {activeSubjectMastery.mastered}
                  </span>
                  <span className="text-sm font-medium text-slate-600">
                    chapters mastered
                  </span>
                </div>

                {/* Segmented Mastery Bar */}
                <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  {activeSubjectMastery.total > 0 ? (
                    <>
                      <div
                        className="bg-emerald-600 transition-all duration-300"
                        style={{
                          width: `${(activeSubjectMastery.mastered / activeSubjectMastery.total) * 100}%`,
                        }}
                      />
                      <div
                        className="bg-[#1D4ED8] transition-all duration-300"
                        style={{
                          width: `${(activeSubjectMastery.proficient / activeSubjectMastery.total) * 100}%`,
                        }}
                      />
                      <div
                        className="bg-amber-500 transition-all duration-300"
                        style={{
                          width: `${(activeSubjectMastery.familiar / activeSubjectMastery.total) * 100}%`,
                        }}
                      />
                    </>
                  ) : null}
                </div>

                {/* Clean Tabular Breakdown (No dot scatter — aligned labels + tabular figures) */}
                <dl className="mt-5 space-y-2.5 text-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <dt className="font-medium text-emerald-800">Mastered</dt>
                    <dd className="font-mono font-semibold text-[#0A48CD] tabular-nums">
                      {activeSubjectMastery.mastered}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <dt className="font-medium text-[#1D4ED8]">Proficient</dt>
                    <dd className="font-mono font-semibold text-[#0A48CD] tabular-nums">
                      {activeSubjectMastery.proficient}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <dt className="font-medium text-amber-800">Familiar</dt>
                    <dd className="font-mono font-semibold text-[#0A48CD] tabular-nums">
                      {activeSubjectMastery.familiar}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="font-medium text-slate-500">Not started</dt>
                    <dd className="font-mono font-semibold text-slate-700 tabular-nums">
                      {activeSubjectMastery.notStarted}
                    </dd>
                  </div>
                </dl>

                <p className="mt-4 text-xs leading-relaxed text-slate-600">
                  Run a 1-question <strong>Quick check</strong> where offered, or tap a chapter&apos;s status, to build your live mastery map.
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 text-xs font-semibold">
                <Link
                  href="/analytics"
                  className="text-[#1D4ED8] hover:underline whitespace-nowrap"
                >
                  Full progress →
                </Link>
                <button
                  type="button"
                  onClick={() => setFocusModalOpen(true)}
                  className="text-slate-600 hover:text-emerald-800 whitespace-nowrap"
                >
                  Focus reset
                </button>
              </div>
            </section>
          </div>

          {/* 6. This Week's Goal Section */}
          <section
            aria-label="This week's goal"
            className="rounded-2xl border border-slate-200 bg-white p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0A48CD]">
                  This week&apos;s goal
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {weeklyGoals.length} priority skills picked for {gradeLabel}{" "}
                  {board}. Log a completed drill or jump straight into practice.
                </p>
              </div>
              {liveMetrics ? (
                <p className="font-mono text-xs font-semibold text-[#0A48CD] tabular-nums">
                  Verified accuracy: {liveMetrics.accuracy_pct}% ({liveMetrics.total_attempts} attempts)
                </p>
              ) : null}
            </div>

            <div className="mt-5 space-y-4">
              {weeklyGoals.map((goal) => {
                const pct = Math.min(
                  100,
                  Math.round((goal.completedDrills / goal.targetDrills) * 100)
                );
                return (
                  <div
                    key={goal.id}
                    className="space-y-2 border-b border-slate-100 pb-4 last:border-b-0 last:pb-0"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#0A48CD]">
                          {goal.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {goal.subject} · {goal.chapter} ·{" "}
                          <span className="font-mono tabular-nums">
                            {goal.completedDrills}/{goal.targetDrills} drills
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            handleIncrementWeeklyGoal(goal.id, goal.targetDrills)
                          }
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#1D4ED8] hover:text-[#1D4ED8] whitespace-nowrap"
                        >
                          {goal.completedDrills >= goal.targetDrills
                            ? "Completed ✓"
                            : "+ Log drill"}
                        </button>
                        <Link
                          href={`/practice?topic=${encodeURIComponent(goal.title)}`}
                          className="text-xs font-semibold text-[#0A48CD] hover:text-[#1D4ED8] whitespace-nowrap"
                        >
                          Practice →
                        </Link>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 7. Foundations to Strengthen (7 cols) + Spaced Repetition Memory Curve (5 cols) */}
          <div className="grid items-stretch gap-6 lg:grid-cols-12">
            <section
              aria-label="Foundations to strengthen"
              className="rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0A48CD]">
                    Foundations to work on
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Core chapters with room to grow. Walk through one on the board, then practice.
                  </p>
                </div>
                <Link
                  href="/adaptive"
                  className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap"
                >
                  All topics →
                </Link>
              </div>

              <div className="mt-5 space-y-3">
                {foundationTopics.length === 0 ? (
                  <p className="rounded-xl bg-emerald-50 p-4 text-sm font-medium text-emerald-900">
                    Every tracked foundation topic is currently mastered. Explore new chapters in your curriculum!
                  </p>
                ) : (
                  foundationTopics.map((topic) => (
                    <div
                      key={topic.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200/70 bg-[#FFFDF8] px-4 py-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0A48CD]">
                          {topic.title}
                        </p>
                        <p className="mt-0.5 text-xs text-amber-800 tabular-nums">
                          {topic.subject} · {topic.masteryPct}% mastery so far
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Link
                          href={`/whiteboard?topic=${encodeURIComponent(topic.title)}`}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] transition hover:border-[#1D4ED8]/40 hover:bg-[#EEF3FF] whitespace-nowrap"
                        >
                          Teach
                        </Link>
                        <Link
                          href={`/practice?topic=${encodeURIComponent(topic.title)}`}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 whitespace-nowrap"
                        >
                          Practice
                        </Link>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>

            <div className="lg:col-span-5">
              <MemoryCurveCard
                dueCardsCount={Math.max(4, foundationTopics.length * 2)}
                reviewCardsDoneToday={dashState.reviewCardsDoneToday}
                nextTopicTitle={foundationTopics[0]?.title ?? activeSubjectChapters[0]?.title}
              />
            </div>
          </div>

          {/* 8. Textbook Desk (5 cols) + Bring Today's School Lesson In (7 cols) */}
          <div className="grid items-stretch gap-6 lg:grid-cols-12">
            {/* Textbook Desk */}
            <section
              aria-label="Curriculum Textbook Desk"
              className="flex items-center gap-5 rounded-2xl border border-slate-200 bg-[#EEF3FF]/60 p-6 lg:col-span-5"
            >
              <div className="flex h-36 w-28 shrink-0 flex-col justify-between rounded-r-xl rounded-l-sm border border-[#1565E8]/20 bg-[#1565E8] p-3.5 text-white shadow-sm">
                <span className="font-mono text-[10px] tracking-wide text-indigo-200">
                  {board}
                </span>
                <div>
                  <p className="font-display text-sm font-bold leading-snug">
                    {activeSubjectForPanels}
                  </p>
                  <p className="mt-1 text-[11px] text-indigo-200">
                    {gradeLabel}
                  </p>
                </div>
                <span className="text-[10px] font-medium text-amber-300">
                  Nilaa AI Desk
                </span>
              </div>

              <div className="min-w-0">
                <h2 className="font-display text-xl font-bold text-[#0A48CD]">
                  {activeSubjectForPanels} textbook
                </h2>
                <p className="mt-1 text-xs font-medium text-slate-600">
                  Up next: {activeSubjectChapters[0]?.title ?? "Core Concepts"}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  Browse official NCERT &amp; curriculum-aligned chapter notes, then launch any topic directly on the board.
                </p>
                <Link
                  href={curriculumHref(gradeLabel, activeSubjectForPanels)}
                  className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap"
                >
                  <span>Open my books</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </section>

            {/* Bring Today's School Lesson In */}
            <section
              aria-label="Bring today's school lesson in"
              className="flex flex-col justify-between rounded-2xl border border-amber-200/80 bg-[#FFFDF5] p-6 lg:col-span-7"
            >
              <div>
                <p className="text-xs font-semibold text-amber-800">
                  From school · Sync classroom &amp; home study
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold text-[#0A48CD]">
                  Bring today&apos;s school lesson in
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Type what your teacher covered today. Nilaa AI adds it straight to your daily study queue and links it to your chapters.
                </p>

                <form
                  onSubmit={handleSchoolLessonSubmit}
                  className="mt-4 flex flex-col gap-2.5 sm:flex-row"
                >
                  <input
                    id="school-lesson-input"
                    type="text"
                    value={schoolLessonInput}
                    onChange={(e) => {
                      setSchoolLessonInput(e.target.value);
                      if (schoolLessonFeedback) setSchoolLessonFeedback(null);
                    }}
                    placeholder="Type what you covered today (e.g. Newton's Third Law)"
                    aria-label="What did you cover in school today?"
                    className="min-w-0 flex-1 rounded-xl border border-amber-300/80 bg-white px-4 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-xl bg-[#1565E8] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0A48CD] whitespace-nowrap"
                  >
                    Add to my plan
                  </button>
                </form>

                {schoolLessonFeedback ? (
                  <p role="status" className="mt-2 text-xs font-medium text-emerald-800">
                    {schoolLessonFeedback}
                  </p>
                ) : null}

                {/* Quick Example Chips */}
                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    "Quadratic equations",
                    "Laws of motion",
                    "Chemical bonding",
                  ].map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => setSchoolLessonInput(example)}
                      className="rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-[#1D4ED8]/40 hover:text-[#0A48CD]"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>

              {dashState.schoolLessons.length > 0 ? (
                <div className="mt-4 border-t border-amber-200/70 pt-3">
                  <p className="text-xs font-semibold text-slate-600">
                    Recently logged from school:
                  </p>
                  <p className="mt-1 text-xs text-slate-700">
                    {dashState.schoolLessons
                      .slice(0, 4)
                      .map((entry) => entry.topic)
                      .join(" · ")}
                  </p>
                </div>
              ) : null}
            </section>
          </div>

          {/* Quiet Footer Link */}
          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5 pb-20 text-xs text-slate-500">
            <span>
              Nilaa AI (USA &amp; India) — Independent educational platform; not endorsed by NCERT, CBSE, or NTA.
            </span>
            <Link
              href="/onboarding"
              className="font-semibold text-[#0A48CD] underline-offset-4 hover:text-[#1D4ED8] hover:underline whitespace-nowrap"
            >
              Personalize this desk from your setup
            </Link>
          </footer>
        </main>
      </div>

      {/* Floating Bottom-Right Interactive Ask Nilaa AI Button */}
      <button
        type="button"
        onClick={() => {
          setQuickAskChapterId(activeSubjectChapters[0]?.id ?? null);
          setQuickAskOpen(true);
        }}
        className="fixed right-4 bottom-4 z-40 inline-flex items-center gap-2 rounded-full bg-[#1565E8] px-4 py-2.5 text-xs font-semibold text-white shadow-lg transition hover:bg-[#0A48CD] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8] sm:text-sm whitespace-nowrap"
      >
        <span aria-hidden="true">✦</span>
        <span>Ask Nilaa AI</span>
      </button>

      {/* Modals & Drawers */}
      <FocusTimerModal
        open={focusModalOpen}
        onClose={() => setFocusModalOpen(false)}
      />
      <QuickAskDrawer
        open={quickAskOpen}
        onClose={() => setQuickAskOpen(false)}
        gradeLabel={gradeLabel}
        board={board}
        chapters={allChapters}
        initialChapterId={quickAskChapterId}
        onMasteryEarned={handleMasteryEarnedFromQuickCheck}
      />
    </div>
  );
}
