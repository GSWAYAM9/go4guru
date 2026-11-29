"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WhiteboardAction } from "@go4guru/whiteboard-schema";
import { useAuth } from "@/lib/auth-context";
import {
  buildWhiteboardDoubtResponse,
  createDefaultWhiteboardState,
  DEFAULT_WHITEBOARD_PREFERENCES,
  formatLessonNotesMarkdown,
  formatSessionTimer,
  generateWhiteboardLesson,
  getKaraokeCaptionState,
  getStarterTopicsForProfile,
  SPEECH_INPUT_LANGUAGES,
  TEACHING_LANGUAGES,
  VOICE_PERSONAS,
  type DoubtResponseMode,
  type LessonNoteEntry,
  type PersistedWhiteboardState,
  type StudentBoardAnnotation,
  type WhiteboardLesson,
  type WhiteboardPreferences,
} from "@/lib/whiteboard-engine";
import { Go4GuruMark } from "./go4guru-mark";
import { HandUpPanel } from "./hand-up-panel";
import { HomeworkUploadModal } from "./homework-upload-modal";
import { LessonNotesPanel } from "./lesson-notes-panel";
import { MoreSettingsMenu } from "./more-settings-menu";
import { WhiteboardLaunchCard } from "./whiteboard-launch-card";
import { WhiteboardStage } from "./whiteboard-stage";

type StudioPhase = "picker" | "planning" | "active" | "ended";

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const SESSION_DURATION_SECONDS = 30 * 60;

export function WhiteboardStudio() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const initialTopicParam = searchParams.get("topic")?.trim() ?? "";
  const autostartParam = searchParams.get("autostart") === "1";

  const [phase, setPhase] = useState<StudioPhase>("picker");
  const [studentName, setStudentName] = useState("Learner");
  const [gradeLabel, setGradeLabel] = useState("Class 10 · CBSE");
  const [subjects, setSubjects] = useState<string[]>([
    "Mathematics",
    "Science",
    "English",
  ]);
  const [authenticated, setAuthenticated] = useState(false);

  const [persistedState, setPersistedState] = useState<PersistedWhiteboardState>(
    () => createDefaultWhiteboardState()
  );
  const [preferences, setPreferences] = useState<WhiteboardPreferences>(
    () => ({ ...DEFAULT_WHITEBOARD_PREFERENCES })
  );

  // Active lesson state
  const [lesson, setLesson] = useState<WhiteboardLesson | null>(null);
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [segmentProgressMs, setSegmentProgressMs] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(
    SESSION_DURATION_SECONDS
  );
  const [notes, setNotes] = useState<LessonNoteEntry[]>([]);
  const [customActions, setCustomActions] = useState<WhiteboardAction[]>([]);
  const [studentAnnotations, setStudentAnnotations] = useState<
    StudentBoardAnnotation[]
  >([]);
  const [redoStack, setRedoStack] = useState<StudentBoardAnnotation[]>([]);
  const [pinnedHomework, setPinnedHomework] = useState<{
    promptText: string;
    imageDataUrl?: string;
  } | null>(null);

  // UI panels & drawers
  const [writeMode, setWriteMode] = useState(false);
  const [notesOpen, setNotesOpen] = useState(true);
  const [hasUnreadNotes, setHasUnreadNotes] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [handUpOpen, setHandUpOpen] = useState(false);
  const [homeworkModalOpen, setHomeworkModalOpen] = useState(false);

  // Speech recognition state
  const [isListening, setIsListening] = useState(false);
  const [transcriptDraft, setTranscriptDraft] = useState("");
  const [speechSupported, setSpeechSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const autostartConsumedRef = useRef(false);
  const recordedSegmentsRef = useRef<Set<string>>(new Set());
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      setSpeechSupported(Boolean(w.SpeechRecognition || w.webkitSpeechRecognition));
    }
  }, []);

  // Hydrate user profile + persisted whiteboard sessions from DB
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      try {
        const res = await fetch("/api/whiteboard", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          authenticated?: boolean;
          user?: { name?: string };
          state?: PersistedWhiteboardState;
          onboarding?: {
            gradeLabel?: string;
            board?: string;
            subjects?: string[];
          } | null;
        };
        if (cancelled) return;
        setAuthenticated(Boolean(data.authenticated));
        if (data.user?.name) {
          setStudentName(data.user.name);
        } else if (user?.display_name) {
          setStudentName(user.display_name);
        }
        if (data.onboarding?.gradeLabel) {
          setGradeLabel(
            `${data.onboarding.gradeLabel}${
              data.onboarding.board ? ` · ${data.onboarding.board}` : ""
            }`
          );
        }
        if (
          Array.isArray(data.onboarding?.subjects) &&
          data.onboarding.subjects.length > 0
        ) {
          setSubjects(data.onboarding.subjects);
        }
        if (data.state) {
          setPersistedState(data.state);
          setPreferences(data.state.preferences);
        }
      } catch {
        // Keep defaults in standalone preview
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [user?.display_name]);

  // Persist changes back to /api/whiteboard when authenticated
  const schedulePersist = useCallback(
    (nextState: PersistedWhiteboardState) => {
      setPersistedState(nextState);
      if (!authenticated) return;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void fetch("/api/whiteboard", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ state: nextState }),
        }).catch(() => {});
      }, 350);
    },
    [authenticated]
  );

  // Clean up speech synthesis & timers on unmount
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.stop();
    };
  }, []);

  const currentSegment = useMemo(() => {
    if (!lesson) return null;
    return lesson.segments[segmentIndex] ?? lesson.segments[0] ?? null;
  }, [lesson, segmentIndex]);

  // Compute cumulative playhead ms for WhiteboardStage reducer
  const cumulativePlayheadMs = useMemo(() => {
    if (!lesson) return 0;
    let base = 0;
    for (let i = 0; i < segmentIndex; i++) {
      base += lesson.segments[i]?.durationMs ?? 0;
    }
    return base + segmentProgressMs;
  }, [lesson, segmentIndex, segmentProgressMs]);

  const allLessonActions = useMemo(() => {
    if (!lesson) return [];
    return lesson.segments.flatMap((s) => s.actions);
  }, [lesson]);

  // Start a fresh topic lesson with brief "Planning the lesson..." transition
  const startTopicLesson = useCallback(
    (topic: string, mode: "guided_ai" | "demo_offline") => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      const nextLesson = generateWhiteboardLesson(topic, {
        studentName,
        gradeLabel,
        language: preferences.teachingLanguage,
        mode,
      });

      recordedSegmentsRef.current = new Set();
      setLesson(nextLesson);
      setSegmentIndex(0);
      setSegmentProgressMs(0);
      setRemainingSeconds(SESSION_DURATION_SECONDS);
      setNotes([]);
      setCustomActions([]);
      setStudentAnnotations([]);
      setRedoStack([]);
      setPinnedHomework(null);
      setWriteMode(false);
      setHandUpOpen(false);
      setMoreMenuOpen(false);
      setPhase("planning");
      setIsPlaying(false);

      setTimeout(() => {
        const firstSeg = nextLesson.segments[0];
        const initialNotes: LessonNoteEntry[] = firstSeg
          ? [
              {
                id: `seg-note-${firstSeg.id}`,
                role: "tutor",
                title: firstSeg.title,
                text: firstSeg.spokenText,
                formulaLatex: firstSeg.formulaLatex,
                stepNumber: firstSeg.stepNumber,
                createdAt: new Date().toISOString(),
              },
            ]
          : [];
        if (firstSeg) {
          recordedSegmentsRef.current.add(firstSeg.id);
        }
        setNotes(initialNotes);
        setPhase("active");
        setIsPlaying(true);

        const nextSession = {
          id: nextLesson.id,
          topic: nextLesson.topic,
          displayTitle: nextLesson.displayTitle,
          subject: nextLesson.subject,
          mode: nextLesson.mode,
          currentSegmentIndex: 0,
          remainingSeconds: SESSION_DURATION_SECONDS,
          notes: initialNotes,
          customActions: [],
          studentAnnotations: [],
          updatedAt: new Date().toISOString(),
        };

        schedulePersist({
          preferences,
          activeSession: nextSession,
          recentSessions: [
            {
              id: nextLesson.id,
              topic: nextLesson.topic,
              displayTitle: nextLesson.displayTitle,
              subject: nextLesson.subject,
              updatedAt: nextSession.updatedAt,
              completedSegments: 1,
              totalSegments: nextLesson.segments.length,
            },
            ...persistedState.recentSessions.filter(
              (r) => r.topic.toLowerCase() !== nextLesson.topic.toLowerCase()
            ),
          ].slice(0, 8),
        });
      }, 650);
    },
    [
      gradeLabel,
      persistedState.recentSessions,
      preferences,
      schedulePersist,
      studentName,
    ]
  );

  // Handle ?topic= or ?autostart=1 launch cleanly once
  useEffect(() => {
    if (autostartConsumedRef.current) return;
    if (autostartParam) {
      autostartConsumedRef.current = true;
      startTopicLesson(initialTopicParam || "Real Numbers", "guided_ai");
    } else if (initialTopicParam) {
      autostartConsumedRef.current = true;
      startTopicLesson(initialTopicParam, "guided_ai");
    }
  }, [autostartParam, initialTopicParam, startTopicLesson]);

  // Resume saved session from DB
  function handleResumeSavedSession() {
    const saved = persistedState.activeSession;
    if (!saved) return;
    const restoredLesson = generateWhiteboardLesson(saved.topic, {
      studentName,
      gradeLabel,
      language: preferences.teachingLanguage,
      mode: saved.mode,
    });
    const clampedIdx = Math.min(
      saved.currentSegmentIndex,
      Math.max(0, restoredLesson.segments.length - 1)
    );
    recordedSegmentsRef.current = new Set(
      restoredLesson.segments.slice(0, clampedIdx + 1).map((s) => s.id)
    );
    setLesson(restoredLesson);
    setSegmentIndex(clampedIdx);
    setSegmentProgressMs(
      Math.floor((restoredLesson.segments[clampedIdx]?.durationMs ?? 8000) * 0.65)
    );
    setRemainingSeconds(saved.remainingSeconds || SESSION_DURATION_SECONDS);
    setNotes(saved.notes);
    setCustomActions(saved.customActions);
    setStudentAnnotations(saved.studentAnnotations);
    setRedoStack([]);
    setPhase("active");
    setIsPlaying(false);
  }

  // Record segment note when advancing to a new step
  useEffect(() => {
    if (phase !== "active" || !currentSegment) return;
    if (recordedSegmentsRef.current.has(currentSegment.id)) return;
    recordedSegmentsRef.current.add(currentSegment.id);
    const nextEntry: LessonNoteEntry = {
      id: `seg-note-${currentSegment.id}`,
      role: "tutor",
      title: currentSegment.title,
      text: currentSegment.noteSummary,
      formulaLatex: currentSegment.formulaLatex,
      stepNumber: currentSegment.stepNumber,
      createdAt: new Date().toISOString(),
    };
    setNotes((prev) => [...prev, nextEntry]);
    if (!notesOpen) {
      setHasUnreadNotes(true);
    }
  }, [currentSegment, notesOpen, phase]);

  // Web Speech API narration (with graceful fallback to timed captions)
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (
      phase !== "active" ||
      !isPlaying ||
      preferences.voiceMuted ||
      !currentSegment
    ) {
      return;
    }

    try {
      const utter = new SpeechSynthesisUtterance(currentSegment.spokenText);
      const langMeta = TEACHING_LANGUAGES.find(
        (l) => l.id === preferences.teachingLanguage
      );
      const voiceMeta = VOICE_PERSONAS.find(
        (v) => v.id === preferences.voicePersona
      );
      utter.lang = langMeta?.speechLang ?? "en-IN";
      utter.pitch = voiceMeta?.pitch ?? 1;
      utter.rate = Math.min(
        1.6,
        Math.max(0.65, (voiceMeta?.baseRate ?? 1) * preferences.voiceSpeed)
      );
      window.speechSynthesis.speak(utter);
    } catch {
      // Timed visual captions still drive the entire experience seamlessly
    }
  }, [
    currentSegment,
    isPlaying,
    phase,
    preferences.teachingLanguage,
    preferences.voiceMuted,
    preferences.voicePersona,
    preferences.voiceSpeed,
  ]);

  // Playback progress loop & 30-minute session countdown
  useEffect(() => {
    if (phase !== "active" || !isPlaying || !lesson || !currentSegment) return;

    const tickMs = 150;
    const progressTimer = setInterval(() => {
      setSegmentProgressMs((prev) =>
        Math.min(currentSegment.durationMs, prev + tickMs * preferences.voiceSpeed)
      );
    }, tickMs);

    const clockTimer = setInterval(() => {
      setRemainingSeconds((sec) => (sec > 0 ? sec - 1 : 0));
    }, 1000);

    return () => {
      clearInterval(progressTimer);
      clearInterval(clockTimer);
    };
  }, [currentSegment, isPlaying, lesson, phase, preferences.voiceSpeed]);

  // Cleanly advance exactly one segment when current segment completes (StrictMode-safe)
  useEffect(() => {
    if (phase !== "active" || !isPlaying || !lesson || !currentSegment) return;
    if (segmentProgressMs < currentSegment.durationMs) return;

    if (segmentIndex < lesson.segments.length - 1) {
      setSegmentIndex((idx) => Math.min(lesson.segments.length - 1, idx + 1));
      setSegmentProgressMs(0);
    } else {
      setIsPlaying(false);
    }
  }, [currentSegment, isPlaying, lesson, phase, segmentIndex, segmentProgressMs]);

  // Sync active session snapshots periodically when notes/annotations/segment change
  useEffect(() => {
    if (phase !== "active" || !lesson) return;
    schedulePersist({
      preferences,
      activeSession: {
        id: lesson.id,
        topic: lesson.topic,
        displayTitle: lesson.displayTitle,
        subject: lesson.subject,
        mode: lesson.mode,
        currentSegmentIndex: segmentIndex,
        remainingSeconds,
        notes,
        customActions,
        studentAnnotations,
        updatedAt: new Date().toISOString(),
      },
      recentSessions: persistedState.recentSessions,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    notes,
    customActions,
    studentAnnotations,
    segmentIndex,
    preferences,
    phase,
  ]);

  // Keyboard shortcuts
  useEffect(() => {
    if (phase !== "active") return;
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (e.key === "Escape") {
        setHandUpOpen(false);
        setMoreMenuOpen(false);
        setHomeworkModalOpen(false);
        return;
      }
      if (isTyping) return;
      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((p) => !p);
      } else if (e.key.toLowerCase() === "w") {
        setWriteMode((w) => !w);
      } else if (e.key.toLowerCase() === "n") {
        setNotesOpen((n) => !n);
        setHasUnreadNotes(false);
      } else if (e.key.toLowerCase() === "h") {
        setIsPlaying(false);
        setHandUpOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase]);

  function handleUpdatePreferences(patch: Partial<WhiteboardPreferences>) {
    setPreferences((prev) => {
      const next = { ...prev, ...patch };
      if (
        patch.teachingLanguage &&
        lesson &&
        patch.teachingLanguage !== prev.teachingLanguage
      ) {
        const localized = generateWhiteboardLesson(lesson.topic, {
          studentName,
          gradeLabel,
          language: patch.teachingLanguage,
          mode: lesson.mode,
        });
        setLesson(localized);
      }
      schedulePersist({
        ...persistedState,
        preferences: next,
      });
      return next;
    });
  }

  function handleToggleSpeechInput() {
    if (!speechSupported) {
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) return;
    try {
      const rec = new Ctor();
      const lang = SPEECH_INPUT_LANGUAGES.find(
        (l) => l.id === preferences.speechInputLanguage
      );
      rec.lang = lang?.bcp47 ?? "en-IN";
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = (ev) => {
        let merged = "";
        for (let i = 0; i < ev.results.length; i++) {
          merged += ev.results[i][0]?.transcript ?? "";
        }
        setTranscriptDraft(merged.trim());
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      setTranscriptDraft("");
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  }

  function handleDoubtInteraction(mode: DoubtResponseMode, prompt: string) {
    if (!lesson) return;
    const response = buildWhiteboardDoubtResponse({
      lesson,
      segmentIndex,
      prompt,
      mode,
      existingCustomCount: customActions.length,
    });
    const now = new Date().toISOString();
    const studentEntry: LessonNoteEntry = {
      id: `student-${Date.now()}`,
      role: "student",
      text: response.studentLabel,
      createdAt: now,
    };
    const tutorEntry: LessonNoteEntry = {
      id: `tutor-${Date.now() + 1}`,
      role: mode === "homework" ? "homework" : "tutor",
      title:
        mode === "homework"
          ? "Homework Hint 1 (Spoiler Guard)"
          : mode === "show_example"
            ? "Worked Example"
            : "Go4Guru Board Clarification",
      text: response.tutorReply,
      formulaLatex: response.formulaLatex,
      createdAt: now,
    };

    setNotes((prev) => [...prev, studentEntry, tutorEntry]);
    setCustomActions((prev) => [...prev, response.boardAction]);
    setHandUpOpen(false);
    setNotesOpen(true);
    setHasUnreadNotes(false);
  }

  function handleSubmitHomework(payload: {
    promptText: string;
    imageDataUrl?: string;
    fileName?: string;
  }) {
    setIsPlaying(false);
    setPinnedHomework({
      promptText: payload.promptText,
      imageDataUrl: payload.imageDataUrl,
    });
    handleDoubtInteraction("homework", payload.promptText);
  }

  function handleDownloadNotes() {
    if (!lesson) return;
    const md = formatLessonNotesMarkdown(
      lesson,
      notes,
      preferences.teachingLanguage
    );
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `go4guru-${lesson.topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleAddAnnotation(ann: StudentBoardAnnotation) {
    setStudentAnnotations((prev) => [...prev, ann]);
    setRedoStack([]);
  }

  function handleRemoveAnnotation(id: string) {
    setStudentAnnotations((prev) => prev.filter((item) => item.id !== id));
  }

  function handleUndoAnnotation() {
    setStudentAnnotations((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setRedoStack((r) => [...r, last]);
      return prev.slice(0, -1);
    });
  }

  function handleRedoAnnotation() {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setStudentAnnotations((s) => [...s, last]);
      return prev.slice(0, -1);
    });
  }

  function handleEndClass() {
    setIsPlaying(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPhase("ended");
  }

  const starterTopics = useMemo(
    () => getStarterTopicsForProfile(gradeLabel, subjects),
    [gradeLabel, subjects]
  );

  // Screen 1: Topic Picker Launch Card
  if (phase === "picker") {
    return (
      <WhiteboardLaunchCard
        studentName={studentName}
        initialTopic={initialTopicParam}
        starterTopics={starterTopics}
        activeSession={persistedState.activeSession}
        recentSessions={persistedState.recentSessions}
        onStartTopic={startTopicLesson}
        onResumeSaved={handleResumeSavedSession}
      />
    );
  }

  const progressRatio =
    currentSegment && currentSegment.durationMs > 0
      ? Math.min(1, segmentProgressMs / currentSegment.durationMs)
      : 0;
  const karaoke = currentSegment
    ? getKaraokeCaptionState(currentSegment.spokenText, progressRatio)
    : { words: [], activeWordIndex: -1, windowStart: 0, windowEnd: 0 };

  return (
    <div
      data-whiteboard-phase={phase}
      className="flex h-screen w-full overflow-hidden bg-[#FDFBF7]"
    >
      {/* Left/Main Interactive Whiteboard Area */}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-y-auto bg-[#FDFBF7] [background-image:radial-gradient(#D6D3CD_1.35px,transparent_1.35px)] [background-size:24px_24px]">
        {/* Top Floating Controls */}
        <header className="pointer-events-none fixed left-0 right-0 top-0 z-30 flex items-center justify-between gap-2 px-2.5 py-2.5 sm:px-5 sm:py-4 lg:absolute">
          {/* Top-Left Title Pill */}
          <div className="pointer-events-auto flex min-w-0 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-2.5 py-1.5 shadow-[0_8px_24px_-10px_rgba(11,16,74,0.18)] backdrop-blur sm:gap-2 sm:px-3.5">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                if (typeof window !== "undefined" && "speechSynthesis" in window) {
                  window.speechSynthesis.cancel();
                }
                setPhase("picker");
              }}
              aria-label="Back to topic picker"
              className="shrink-0 rounded-full p-1 text-slate-500 transition hover:bg-slate-100 hover:text-[#0B104A]"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M12.5 5L7.5 10L12.5 15"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <Go4GuruMark className="h-5 w-5 shrink-0 sm:h-6 sm:w-6" />
            <h1 className="max-w-[116px] truncate font-display text-xs font-bold text-[#0B104A] sm:max-w-[280px] sm:text-sm">
              {lesson?.displayTitle ?? "Go4Guru Whiteboard"}
            </h1>
            {lesson?.mode === "demo_offline" ? (
              <span className="hidden rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 sm:inline">
                Guided Demo
              </span>
            ) : null}
          </div>

          {/* Step Selector Pills (Desktop Center) */}
          {lesson && phase === "active" ? (
            <nav
              aria-label="Lesson steps"
              className="pointer-events-auto hidden items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-2 py-1 shadow-xs backdrop-blur xl:flex"
            >
              {lesson.segments.map((seg, idx) => {
                const active = idx === segmentIndex;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => {
                      setSegmentIndex(idx);
                      setSegmentProgressMs(seg.durationMs * 0.85);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                      active
                        ? "bg-[#0B104A] text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    Step {seg.stepNumber}
                  </button>
                );
              })}
            </nav>
          ) : null}

          {/* Top-Right Session Timer + Practice + End class */}
          <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-2.5 py-1.5 shadow-[0_8px_24px_-10px_rgba(11,16,74,0.18)] backdrop-blur sm:gap-2 sm:px-3">
            <span
              aria-label="Remaining class time"
              className="inline-flex items-center gap-1 pl-0.5 text-xs font-semibold text-slate-700 tabular-nums sm:gap-1.5 sm:text-sm"
            >
              <svg
                className="h-3.5 w-3.5 text-slate-400 sm:h-4 sm:w-4"
                viewBox="0 0 20 20"
                fill="none"
                aria-hidden="true"
              >
                <circle
                  cx="10"
                  cy="10"
                  r="7.2"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
                <path
                  d="M10 6V10.2L12.8 12"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
              <span>{formatSessionTimer(remainingSeconds)}</span>
            </span>

            <Link
              href={`/practice?topic=${encodeURIComponent(lesson?.topic ?? "")}`}
              className="hidden items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#EEF2FF] sm:inline-flex"
            >
              <span>Practice</span>
            </Link>

            <button
              type="button"
              onClick={handleEndClass}
              className="whitespace-nowrap rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 transition hover:border-slate-300 hover:bg-slate-50 sm:px-3"
            >
              <span className="sm:hidden">End</span>
              <span className="hidden sm:inline">End class</span>
            </button>
          </div>
        </header>

        {/* Main Board Stage OR Planning State */}
        {phase === "planning" ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <div className="rounded-3xl border border-slate-200/80 bg-white/90 px-8 py-7 shadow-sm">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EEF2FF]">
                <Go4GuruMark className="h-8 w-8 animate-pulse" />
              </div>
              <p className="mt-4 font-display text-lg font-bold text-[#0B104A]">
                Planning the lesson...
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Preparing diagrams, KaTeX derivations &amp; check-ins for{" "}
                <strong>{lesson?.topic}</strong>
              </p>
            </div>
          </div>
        ) : (
          <WhiteboardStage
            lessonActions={allLessonActions}
            customActions={customActions}
            playheadMs={cumulativePlayheadMs}
            writeMode={writeMode}
            studentAnnotations={studentAnnotations}
            canUndo={studentAnnotations.length > 0}
            canRedo={redoStack.length > 0}
            pinnedHomework={pinnedHomework}
            checkpoint={currentSegment?.checkpoint}
            onAddAnnotation={handleAddAnnotation}
            onRemoveAnnotation={handleRemoveAnnotation}
            onUndo={handleUndoAnnotation}
            onRedo={handleRedoAnnotation}
            onClearInk={() => {
              setStudentAnnotations([]);
              setRedoStack([]);
            }}
            onDismissHomework={() => setPinnedHomework(null)}
          />
        )}

        {/* Bottom Floating Overlays: Hand Up Card + Live Caption Row + 4-Button Action Dock */}
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2.5 px-3 pb-3.5 sm:px-5 sm:pb-4 lg:absolute">
          {/* Hand Up Interruption Card */}
          {handUpOpen ? (
            <div className="pointer-events-auto w-full">
              <HandUpPanel
                isListening={isListening}
                speechSupported={speechSupported}
                transcriptDraft={transcriptDraft}
                onToggleSpeechInput={handleToggleSpeechInput}
                onSubmitDoubt={handleDoubtInteraction}
                onDismiss={() => {
                  setHandUpOpen(false);
                  setIsPlaying(true);
                }}
              />
            </div>
          ) : null}

          {/* Synchronized Caption Bar + Quick Controls + Hand up Button */}
          {phase === "planning" ? (
            <div className="pointer-events-auto flex items-center gap-2.5 rounded-full border border-slate-200 bg-white/95 px-4 py-2 text-sm font-medium text-slate-700 shadow-sm">
              <Go4GuruMark className="h-5 w-5 animate-pulse" />
              <span>Planning the lesson...</span>
            </div>
          ) : (
            <div className="pointer-events-auto flex w-full max-w-[820px] flex-wrap items-center justify-center gap-2">
              {preferences.captionsEnabled ? (
                <div
                  aria-live="polite"
                  className="flex min-w-[240px] flex-1 items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 text-sm text-slate-700 shadow-[0_10px_28px_-12px_rgba(11,16,74,0.16)] backdrop-blur"
                >
                  <Go4GuruMark className="h-5 w-5 shrink-0" />
                  <p className="leading-snug">
                    {karaoke.windowStart > 0 ? (
                      <span className="mr-1 text-slate-400">…</span>
                    ) : null}
                    {karaoke.words
                      .slice(karaoke.windowStart, karaoke.windowEnd)
                      .map((word, offset) => {
                        const idx = karaoke.windowStart + offset;
                        const active = idx === karaoke.activeWordIndex;
                        const spoken = idx < karaoke.activeWordIndex;
                        return (
                          <span
                            key={`${idx}-${word}`}
                            className={`mr-1 inline-block rounded px-1 py-0.5 transition-colors ${
                              active
                                ? "bg-[#EEF2FF] font-bold text-[#0B104A]"
                                : spoken
                                  ? "text-slate-900"
                                  : "text-slate-500"
                            }`}
                          >
                            {word}
                          </span>
                        );
                      })}
                    {karaoke.windowEnd < karaoke.words.length ? (
                      <span className="text-slate-400">…</span>
                    ) : null}
                  </p>
                </div>
              ) : null}

              {/* Quick Notes Bubble */}
              <button
                type="button"
                onClick={() => {
                  setNotesOpen((o) => !o);
                  setHasUnreadNotes(false);
                }}
                aria-label="Toggle lesson notes panel"
                className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 bg-white/95 text-[#1D4ED8] shadow-sm transition hover:bg-[#EEF2FF]"
              >
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 20 20"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4.5 5.5C4.5 4.4 5.4 3.5 6.5 3.5H13.5C14.6 3.5 15.5 4.4 15.5 5.5V11.5C15.5 12.6 14.6 13.5 13.5 13.5H8.5L5 16.5V13.5H6.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {hasUnreadNotes ? (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#C2410C]" />
                ) : null}
              </button>

              {/* Voice Mute/Unmute Toggle */}
              <button
                type="button"
                onClick={() =>
                  handleUpdatePreferences({
                    voiceMuted: !preferences.voiceMuted,
                  })
                }
                aria-label={
                  preferences.voiceMuted
                    ? "Unmute Go4Guru voice"
                    : "Mute Go4Guru voice"
                }
                aria-pressed={preferences.voiceMuted}
                className={`flex h-11 w-11 items-center justify-center rounded-2xl border shadow-sm transition ${
                  preferences.voiceMuted
                    ? "border-slate-200 bg-slate-100 text-slate-500"
                    : "border-slate-200 bg-white/95 text-[#0B104A] hover:bg-slate-50"
                }`}
              >
                {preferences.voiceMuted ? (
                  <svg
                    className="h-5 w-5"
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M9 5L5.5 8H3V12H5.5L9 15V5Z"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M13 8L17 12M17 8L13 12"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg
                    className="h-5 w-5"
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M9 5L5.5 8H3V12H5.5L9 15V5Z"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M12.5 7.5C13.6 8.6 13.6 11.4 12.5 12.5M14.8 5.5C17 7.8 17 12.2 14.8 14.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </button>

              {/* Prominent Terracotta "Hand up" Button */}
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setMoreMenuOpen(false);
                  setHandUpOpen((open) => !open);
                }}
                aria-expanded={handUpOpen}
                className="inline-flex h-11 items-center gap-2 rounded-2xl bg-[#C2410C] px-4 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(194,65,12,0.55)] transition hover:bg-[#9A3412] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C2410C]"
              >
                <span aria-hidden="true">✋</span>
                <span>Hand up</span>
              </button>
            </div>
          )}

          {/* Bottom 4-Control Floating Dock */}
          <div className="pointer-events-auto relative flex items-center gap-1.5 rounded-2xl border border-slate-200/90 bg-white/95 p-1.5 shadow-[0_14px_34px_-12px_rgba(11,16,74,0.22)] backdrop-blur">
            <button
              type="button"
              onClick={() => {
                if (phase !== "active") return;
                if (
                  lesson &&
                  segmentIndex === lesson.segments.length - 1 &&
                  currentSegment &&
                  segmentProgressMs >= currentSegment.durationMs
                ) {
                  setSegmentIndex(0);
                  setSegmentProgressMs(0);
                  setIsPlaying(true);
                  return;
                }
                setHandUpOpen(false);
                setIsPlaying((p) => !p);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0B104A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#17217A]"
            >
              <span aria-hidden="true">{isPlaying ? "⏸" : "▶"}</span>
              <span>{isPlaying ? "Pause" : "Resume"}</span>
            </button>

            <button
              type="button"
              onClick={() => setWriteMode((w) => !w)}
              aria-pressed={writeMode}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                writeMode
                  ? "bg-[#EEF2FF] text-[#1D4ED8]"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span aria-hidden="true">✏️</span>
              <span>Write</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNotesOpen((o) => !o);
                setHasUnreadNotes(false);
              }}
              aria-pressed={notesOpen}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                notesOpen
                  ? "bg-[#EEF2FF] text-[#1D4ED8]"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span aria-hidden="true">📝</span>
              <span>Notes</span>
            </button>

            <button
              type="button"
              onClick={() => setMoreMenuOpen((m) => !m)}
              aria-expanded={moreMenuOpen}
              aria-haspopup="menu"
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                moreMenuOpen
                  ? "bg-slate-100 text-[#0B104A]"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              <span aria-hidden="true">⋯</span>
              <span>More</span>
            </button>

            {/* Anchored More Popover */}
            {moreMenuOpen ? (
              <div className="absolute bottom-14 right-0 z-40">
                <MoreSettingsMenu
                  preferences={preferences}
                  onUpdatePreferences={handleUpdatePreferences}
                  onOpenHomeworkModal={() => setHomeworkModalOpen(true)}
                  onDownloadNotes={handleDownloadNotes}
                  onClose={() => setMoreMenuOpen(false)}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Right-Hand Collapsible Lesson Notes Sidebar */}
      {notesOpen ? (
        <div className="fixed inset-y-0 right-0 z-40 flex w-full max-w-[372px] shadow-2xl lg:static lg:z-auto lg:w-auto lg:shadow-none">
          <LessonNotesPanel
            notes={notes}
            isPlanning={phase === "planning"}
            isListening={isListening}
            speechSupported={speechSupported}
            transcriptDraft={transcriptDraft}
            onAskQuestion={(q) => handleDoubtInteraction("custom", q)}
            onToggleSpeechInput={handleToggleSpeechInput}
            onDownloadNotes={handleDownloadNotes}
            onClose={() => setNotesOpen(false)}
          />
        </div>
      ) : null}

      {/* Homework Upload Modal */}
      {homeworkModalOpen ? (
        <HomeworkUploadModal
          topicTitle={lesson?.displayTitle ?? "this lesson"}
          onClose={() => setHomeworkModalOpen(false)}
          onSubmitHomework={handleSubmitHomework}
        />
      ) : null}

      {/* End Class Summary Dialog */}
      {phase === "ended" && lesson ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="end-class-heading"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <Go4GuruMark className="h-9 w-9" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#059669]">
                  Class Completed
                </p>
                <h2
                  id="end-class-heading"
                  className="font-display text-xl font-bold text-[#0B104A]"
                >
                  {lesson.displayTitle}
                </h2>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl bg-slate-50 p-3">
                <p className="text-lg font-bold text-[#0B104A] tabular-nums">
                  {segmentIndex + 1}/{lesson.segments.length}
                </p>
                <p className="text-[11px] text-slate-500">Steps Covered</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3">
                <p className="text-lg font-bold text-[#1D4ED8] tabular-nums">
                  {notes.length}
                </p>
                <p className="text-[11px] text-slate-500">Lesson Notes</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3">
                <p className="text-lg font-bold text-[#059669] tabular-nums">
                  {studentAnnotations.length}
                </p>
                <p className="text-[11px] text-slate-500">Board Sketches</p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() =>
                  router.push(
                    `/practice?topic=${encodeURIComponent(lesson.topic)}`
                  )
                }
                className="w-full rounded-xl bg-[#0B104A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#17217A]"
              >
                Start Practice Questions on {lesson.topic} →
              </button>
              <button
                type="button"
                onClick={handleDownloadNotes}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                ↓ Download Lesson Notes (.md)
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPhase("picker")}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Explore Another Topic
                </button>
                <Link
                  href="/dashboard"
                  className="flex flex-1 items-center justify-center rounded-xl bg-[#EEF2FF] px-3 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                >
                  Back to Dashboard
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
