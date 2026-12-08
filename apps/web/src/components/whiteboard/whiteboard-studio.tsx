"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WhiteboardAction } from "@go4guru/whiteboard-schema";
import { useAuth } from "@/lib/auth-context";
import { notifyCreditsChanged } from "@/lib/credit-balance";
import { readCreditRefusal } from "@/lib/credit-refusal";
import { CreditBalanceChip } from "@/components/credits/credit-balance-chip";
import {
  createDefaultWhiteboardState,
  DEFAULT_WHITEBOARD_PREFERENCES,
  formatSessionTimer,
  getKaraokeCaptionState,
  getStarterTopicsForProfile,
  inferSubjectFromTopic,
  SPEECH_INPUT_LANGUAGES,
  TEACHING_LANGUAGES,
  type LessonNoteEntry,
  type PersistedWhiteboardState,
  type StudentBoardAnnotation,
  type WhiteboardLesson,
  type WhiteboardLessonSegment,
  type WhiteboardPreferences,
  type WhiteboardTeachingLanguage,
} from "@/lib/whiteboard-engine";
import { AIAvatarTeacher, type AvatarTeacherState } from "./ai-avatar-teacher";
import type { CharacterCue } from "@/lib/elevenlabs-tts-service";
import { Go4GuruMark } from "./go4guru-mark";
import { WhiteboardLaunchCard } from "./whiteboard-launch-card";
import { WhiteboardStage } from "./whiteboard-stage";
import {
  exportBoardAsSvg,
  exportNotesAsMarkdown,
  exportNotesAsPrintablePdf,
} from "@/lib/whiteboard-notes-export";

type StudioPhase = "picker" | "planning" | "active" | "ended";

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev?: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface LessonSnapshot {
  segmentIndex: number;
  segmentProgressMs: number;
  customActions: WhiteboardAction[];
  notes: LessonNoteEntry[];
  studentAnnotations: StudentBoardAnnotation[];
}

const SESSION_DURATION_SECONDS = 30 * 60;

export function WhiteboardStudio() {
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const initialTopicParam = searchParams.get("topic")?.trim() ?? "";
  const autostartParam = searchParams.get("autostart") === "1";

  const [phase, setPhase] = useState<StudioPhase>("picker");
  const [studentName, setStudentName] = useState("Learner");
  const [gradeLabel, setGradeLabel] = useState("Class 10 · CBSE & NCERT");
  const [subjects, setSubjects] = useState<string[]>(["Physics", "Mathematics", "Chemistry", "Biology"]);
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
  // Student-controlled pause (ADR-028): freezes narration, board, avatar and timer in place.
  const [isPaused, setIsPaused] = useState(false);
  const [playbackSyncError, setPlaybackSyncError] = useState<string | null>(null);
  // Set when the credit service refuses an AI step (out of credits, daily limit) (ADR-030).
  const [creditBlock, setCreditBlock] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(SESSION_DURATION_SECONDS);
  const [notes, setNotes] = useState<LessonNoteEntry[]>([]);
  const [customActions, setCustomActions] = useState<WhiteboardAction[]>([]);
  const [studentAnnotations, setStudentAnnotations] = useState<StudentBoardAnnotation[]>([]);
  const [redoStack, setRedoStack] = useState<StudentBoardAnnotation[]>([]);
  const [pinnedHomework, setPinnedHomework] = useState<{
    promptText: string;
    imageDataUrl?: string;
  } | null>(null);

  // AI Avatar Teacher State
  const [teacherState, setTeacherState] = useState<AvatarTeacherState>("idle");
  const [teacherPersona, setTeacherPersona] = useState<string>("Nilaa AI");
  const [currentAudioUrl, setCurrentAudioUrl] = useState<string | null>(null);
  const [activenessScore, setActivenessScore] = useState(61);
  const [activeWordCues, setActiveWordCues] = useState<
    Array<{ word: string; startMs: number; endMs: number }>
  >([]);
  const [activeCharCues, setActiveCharCues] = useState<CharacterCue[]>([]);

  // Interruption & Snapshot Preservation State (Step 4 & 5)
  const [lessonSnapshot, setLessonSnapshot] = useState<LessonSnapshot | null>(null);
  const [isDoubtMode, setIsDoubtMode] = useState(false);
  const [doubtInputText, setDoubtInputText] = useState("");
  const [doubtIsSubmitting, setDoubtIsSubmitting] = useState(false);
  const [activeDialogue, setActiveDialogue] = useState<{
    studentQuery?: string;
    tutorReply?: string;
    socraticHint?: string;
    isRemediation?: boolean;
  } | null>(null);

  // Checkpoint State
  const [selectedCheckpointOption, setSelectedCheckpointOption] = useState<number | null>(null);

  // UI drawers & settings
  const [writeMode, setWriteMode] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [mobileBoardsOpen, setMobileBoardsOpen] = useState(false);

  // Speech & Audio capture
  const [isListening, setIsListening] = useState(false);
  const [isRequestingMic, setIsRequestingMic] = useState(false);
  const [isTranscribingAudio, setIsTranscribingAudio] = useState(false);
  const [micPermissionState, setMicPermissionState] = useState<"prompt" | "granted" | "denied">("prompt");
  const [micErrorDetail, setMicErrorDetail] = useState<{
    type: "denied" | "not_found" | "generic";
    message: string;
  } | null>(null);
  const [transcriptDraft, setTranscriptDraft] = useState("");
  const [speechSupported, setSpeechSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechTranscriptRef = useRef<string>("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  // PCM WebAudio capture, Live Mic VU Meter, & Voice Activity Detection (VAD)
  const [liveMicVolume, setLiveMicVolume] = useState<number>(0);
  const pcmBuffersRef = useRef<Float32Array[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const scriptProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const hasSpokenRef = useRef<boolean>(false);
  const silenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isListeningRef = useRef<boolean>(false);
  const pcmSampleRateRef = useRef<number>(48000);
  // Mic health: which input device we use, and whether the current one is actually delivering sound
  const micDeviceIdRef = useRef<string | null>(null);
  const triedMicDeviceIdsRef = useRef<Set<string>>(new Set());
  const micMaxRmsRef = useRef<number>(0);
  const micFramesRef = useRef<number>(0);
  const micWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startSpeechListeningRef = useRef<(lang?: WhiteboardTeachingLanguage) => Promise<void>>(async () => {});
  const isSubmittingSpeechRef = useRef<boolean>(false);
  const stopAndSubmitSpeechRef = useRef<(fallbackText?: string) => Promise<void>>(async () => {});

  // Audio Playback
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playbackIdRef = useRef<number>(0);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const autostartConsumedRef = useRef(false);
  const recordedSegmentsRef = useRef<Set<string>>(new Set());
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPausedRef = useRef(false);
  /** True when narration was running (or about to start) at the moment of pausing. */
  const resumeNarrationRef = useRef(false);
  const playbackSessionIdRef = useRef<string | null>(null);
  /** Whether the server has accepted "start" for the current session id. */
  const playbackRegisteredRef = useRef(false);
  const playbackSnapshotRef = useRef<{
    lesson: WhiteboardLesson | null;
    segmentIndex: number;
    segmentProgressMs: number;
    remainingSeconds: number;
  }>({ lesson: null, segmentIndex: 0, segmentProgressMs: 0, remainingSeconds: SESSION_DURATION_SECONDS });

  useEffect(() => {
    if (typeof window !== "undefined") {
      const w = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const hasMedia = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
      const hasSpeechRec = Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
      setSpeechSupported(hasSpeechRec || hasMedia);
      audioRef.current = new Audio();
    }
  }, []);

  // Hydrate user profile + persisted whiteboard sessions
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
          onboarding?: { gradeLabel?: string; board?: string; subjects?: string[] } | null;
        };
        if (cancelled) return;
        setAuthenticated(Boolean(data.authenticated));
        if (data.user?.name) setStudentName(data.user.name);
        else if (user?.display_name) setStudentName(user.display_name);

        if (data.onboarding?.gradeLabel) {
          setGradeLabel(
            `${data.onboarding.gradeLabel}${data.onboarding.board ? ` · ${data.onboarding.board}` : ""}`
          );
        }
        if (Array.isArray(data.onboarding?.subjects) && data.onboarding.subjects.length > 0) {
          setSubjects(data.onboarding.subjects);
        }
        if (data.state) {
          setPersistedState(data.state);
          setPreferences(data.state.preferences);
        }
      } catch {
        // Standalone preview fallback
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [user?.display_name]);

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
      }, 400);
    },
    [authenticated]
  );

  // Save the student's place in the lesson on the server (ADR-028). The server stamps pause
  // times and keeps the lesson so a reload can resume the same boards.
  const syncPlayback = useCallback(
    async (
      action: "start" | "progress" | "pause" | "resume" | "end",
      override?: Partial<{
        lesson: WhiteboardLesson | null;
        segmentIndex: number;
        segmentProgressMs: number;
        remainingSeconds: number;
      }>
    ): Promise<void> => {
      const sessionId = playbackSessionIdRef.current;
      if (!authenticated || !sessionId) return;
      const snap = { ...playbackSnapshotRef.current, ...override };
      if (!snap.lesson) return;
      const send = (act: typeof action) =>
        fetch("/api/whiteboard/playback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: act,
            sessionId,
            topic: snap.lesson?.topic,
            displayTitle: snap.lesson?.displayTitle,
            subject: snap.lesson?.subject,
            mode: snap.lesson?.mode,
            segmentIndex: snap.segmentIndex,
            segmentProgressMs: Math.round(snap.segmentProgressMs),
            remainingSeconds: snap.remainingSeconds,
            lesson: act === "start" ? snap.lesson : undefined,
          }),
        });
      try {
        if (action !== "start" && action !== "end" && !playbackRegisteredRef.current) {
          // The lesson began before sign-in was known (e.g. autostart link): register it first.
          const started = await send("start");
          if (started.ok) playbackRegisteredRef.current = true;
        }
        let res = await send(action);
        if (res.ok && action === "start") playbackRegisteredRef.current = true;
        if (res.status === 409 && action !== "start" && action !== "end") {
          // The server no longer has this lesson (e.g. it was ended elsewhere): re-register it.
          const started = await send("start");
          if (started.ok) {
            playbackRegisteredRef.current = true;
            res = await send(action);
          }
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { activeSession: PersistedWhiteboardState["activeSession"] };
        setPlaybackSyncError(null);
        setPersistedState((prev) => ({ ...prev, activeSession: data.activeSession }));
      } catch {
        setPlaybackSyncError(
          "Couldn't save your place in the lesson. Pause and resume still work on this device."
        );
      }
    },
    [authenticated]
  );

  /** Leaves the paused state without restarting old audio (used when the student navigates). */
  const clearPause = useCallback(() => {
    if (!isPausedRef.current) return;
    isPausedRef.current = false;
    resumeNarrationRef.current = false;
    setIsPaused(false);
    setIsPlaying(true);
    void syncPlayback("resume");
  }, [syncPlayback]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.stop();
    };
  }, []);

  const currentSegment: WhiteboardLessonSegment | null = useMemo(() => {
    if (!lesson || !lesson.segments) return null;
    return lesson.segments[segmentIndex] ?? lesson.segments[0] ?? null;
  }, [lesson, segmentIndex]);

  useEffect(() => {
    playbackSnapshotRef.current = { lesson, segmentIndex, segmentProgressMs, remainingSeconds };
  }, [lesson, segmentIndex, segmentProgressMs, remainingSeconds]);

  const teacherStateRef = useRef<AvatarTeacherState>("idle");
  useEffect(() => {
    teacherStateRef.current = teacherState;
  }, [teacherState]);

  // Active board actions: each pedagogical stage gets a pristine, dedicated chalkboard
  const currentStageActions = useMemo(() => {
    if (!currentSegment) return [];
    return currentSegment.actions;
  }, [currentSegment]);

  // Stage playhead ms: animates actions during speech; shows complete board when reviewing/idle
  const stagePlayheadMs = useMemo(() => {
    if (teacherState === "speaking" || (teacherState === "paused" && resumeNarrationRef.current)) {
      return segmentProgressMs;
    }
    return currentSegment?.durationMs || 999999;
  }, [currentSegment?.durationMs, segmentProgressMs, teacherState]);

  // Gender-locked Speech Synthesis helper to prevent unexpected voice swaps
  const speakWithGenderLockedVoice = useCallback(
    (
      text: string,
      persona: string,
      currentLang: WhiteboardTeachingLanguage,
      speed = 1.0,
      onEnd?: () => void
    ) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        if (onEnd) onEnd();
        return;
      }
      window.speechSynthesis.cancel();

      const isMale = /arun|sir|male|guy/i.test(persona);
      const utter = new SpeechSynthesisUtterance(text);
      const langMeta = TEACHING_LANGUAGES.find((l) => l.id === currentLang);
      utter.lang = langMeta?.speechLang ?? "en-IN";
      utter.rate = speed || 1.0;

      const voices = window.speechSynthesis.getVoices();
      if (voices && voices.length > 0) {
        // Find voices matching the spoken language first (hi-IN, ta-IN, en-IN)
        const langPrefix = currentLang === "Hindi" ? "hi" : currentLang === "Tamil" ? "ta" : "en";
        const langVoices = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
        const candidatePool = langVoices.length > 0 ? langVoices : voices;

        if (isMale) {
          const maleKeywords = ["david", "george", "mark", "male", "ravi", "rishi", "guy", "man", "valluvar", "hemant"];
          const matched = candidatePool.find((v) => maleKeywords.some((k) => v.name.toLowerCase().includes(k)));
          if (matched) utter.voice = matched;
        } else {
          // Strictly avoid male voices (David, George, Mark, etc.) when Nilaa AI / female educator is selected
          const femaleKeywords = ["zira", "heera", "kalpana", "veena", "samantha", "aria", "jenny", "female", "woman", "swara"];
          const maleKeywords = ["david", "george", "mark", "male", "ravi", "rishi", "guy", "man"];
          const matched =
            candidatePool.find((v) => {
              const n = v.name.toLowerCase();
              return femaleKeywords.some((k) => n.includes(k)) || (!maleKeywords.some((k) => n.includes(k)) && n.includes("female"));
            }) || candidatePool.find((v) => !maleKeywords.some((k) => v.name.toLowerCase().includes(k)));
          if (matched) utter.voice = matched;
        }
      }

      if (onEnd) {
        utter.onend = onEnd;
        utter.onerror = () => onEnd();
      }
      window.speechSynthesis.speak(utter);
    },
    []
  );

  // Audio Playback & Voice Narration Handler
  const playCurrentSegmentAudio = useCallback(
    async (seg: WhiteboardLessonSegment, currentLang: WhiteboardTeachingLanguage) => {
      // Immediately cancel any lingering browser speech synthesis to ensure only one voice speaks
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      const thisPlaybackId = ++playbackIdRef.current;

      if (preferences.voiceMuted) {
        setTeacherState("speaking");
        return;
      }

      setTeacherState("speaking");
      let hasSynthesizedAudio = false;

      try {
        const resp = await fetch("/api/whiteboard/synthesize-speech", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: seg.spokenText,
            language: currentLang,
            voicePersona: teacherPersona,
            voiceSpeed: preferences.voiceSpeed,
            chunkIndex: seg.stepNumber,
            lessonSessionId: playbackSessionIdRef.current,
            stepIndex: Math.max(0, (seg.stepNumber || 1) - 1),
          }),
        });

        // Abort if interrupted, paused, or new audio initiated while fetching
        if (thisPlaybackId !== playbackIdRef.current) {
          return;
        }

        const refusal = await readCreditRefusal(resp);
        notifyCreditsChanged();
        if (refusal) {
          // No free browser-voice fallback: the step has not been paid for.
          setCreditBlock(refusal);
          setIsPlaying(false);
          setTeacherState("idle");
          return;
        }

        if (resp.ok) {
          const data = (await resp.json()) as {
            audioUrl?: string;
            durationMs?: number;
            wordCues?: Array<{ word: string; startMs: number; endMs: number }>;
            charCues?: CharacterCue[];
          };

          if (thisPlaybackId !== playbackIdRef.current) {
            return;
          }

          setActiveWordCues(data.wordCues || []);
          setActiveCharCues(data.charCues || []);
          setCurrentAudioUrl(data.audioUrl || null);

          if (data.audioUrl && audioRef.current) {
            hasSynthesizedAudio = true;
            audioRef.current.src = data.audioUrl;
            audioRef.current.playbackRate = preferences.voiceSpeed || 1.0;
            audioRef.current.onended = () => {
              setTeacherState("idle");
              setActiveWordCues([]);
              setActiveCharCues([]);
              // If checkpoint exists on this segment, prompt the student
              if (seg.checkpoint) {
                setActiveDialogue({
                  tutorReply: `${seg.checkpoint.question}`,
                  socraticHint: "Select one option or type your doubt in the box below.",
                });
              }
            };
            audioRef.current.ontimeupdate = () => {
              if (audioRef.current && audioRef.current.duration) {
                const ratio = audioRef.current.currentTime / audioRef.current.duration;
                setSegmentProgressMs(Math.round(ratio * (seg.durationMs || 10000)));
              }
            };
            if (isPausedRef.current) {
              // Paused while the voice was being prepared: keep it loaded, play on resume.
              resumeNarrationRef.current = true;
              setTeacherState("paused");
              return;
            }
            try {
              await audioRef.current.play();
            } catch (playErr) {
              console.warn("Local audio playback notice:", playErr);
            }
            return;
          }
        }
      } catch (err) {
        console.warn("ElevenLabs audio fetch failed:", err);
      }

      if (isPausedRef.current && thisPlaybackId === playbackIdRef.current) {
        // Paused before the browser voice started: speak this board on resume.
        resumeNarrationRef.current = true;
        setTeacherState("paused");
        return;
      }

      // Fallback ONLY if not interrupted and ElevenLabs audio could not be synthesized
      if (thisPlaybackId === playbackIdRef.current && !hasSynthesizedAudio) {
        speakWithGenderLockedVoice(
          seg.spokenText,
          teacherPersona,
          currentLang,
          preferences.voiceSpeed,
          () => {
            setTeacherState("idle");
            if (seg.checkpoint) {
              setActiveDialogue({
                tutorReply: `${seg.checkpoint.question}`,
                socraticHint: "Select one option or type your doubt in the box below.",
              });
            }
          }
        );
      }
    },
    [preferences.voiceMuted, preferences.voiceSpeed, speakWithGenderLockedVoice, teacherPersona]
  );

  // STEP 1: Gemini creates lesson content
  const startTopicLesson = useCallback(
    async (
      topic: string,
      mode: "guided_ai" | "demo_offline",
      options?: {
        targetClass?: string;
        subject?: string;
        curriculum?: string;
        difficultyLevel?: string;
        teacherPersona?: string;
      }
    ) => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }

      setPhase("planning");
      setTeacherState("thinking");
      setIsPlaying(false);
      isPausedRef.current = false;
      resumeNarrationRef.current = false;
      setIsPaused(false);
      setSelectedCheckpointOption(null);
      setActiveDialogue(null);
      setIsDoubtMode(false);
      setLessonSnapshot(null);

      const activeTeacher = options?.teacherPersona || teacherPersona;
      if (options?.teacherPersona) {
        setTeacherPersona(options.teacherPersona);
      }

      try {
        const resolvedSubject = inferSubjectFromTopic(
          topic,
          options?.subject || subjects[0] || "Mathematics"
        );

        // The lesson id is created first: it is the reference each step is charged under.
        const lessonSessionId = `wb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        const resp = await fetch("/api/whiteboard/generate-lesson", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            lessonSessionId,
            topic,
            targetClass: options?.targetClass || gradeLabel,
            subject: resolvedSubject,
            curriculum: options?.curriculum || "CBSE & NCERT",
            difficultyLevel: options?.difficultyLevel || "intermediate",
            teachingLanguage: preferences.teachingLanguage,
            teacherPersona: activeTeacher,
            durationMinutes: 30,
          }),
        });

        const refusal = await readCreditRefusal(resp);
        notifyCreditsChanged();
        if (refusal) {
          setCreditBlock(refusal);
          setTeacherState("idle");
          setPhase("picker");
          return;
        }

        let generatedLesson: WhiteboardLesson | null = null;
        if (resp.ok) {
          const data = (await resp.json()) as { lesson?: WhiteboardLesson };
          if (data.lesson && data.lesson.segments?.length > 0) {
            generatedLesson = data.lesson;
          }
        }

        if (!generatedLesson) {
          // Dynamic fallback lesson
          const { generateWhiteboardLesson } = await import("@/lib/whiteboard-engine");
          generatedLesson = generateWhiteboardLesson(topic, {
            studentName,
            gradeLabel: options?.targetClass || gradeLabel,
            language: preferences.teachingLanguage,
            mode,
          });
        }

        setCreditBlock(null);
        recordedSegmentsRef.current = new Set();
        setLesson(generatedLesson);
        setSegmentIndex(0);
        setSegmentProgressMs(0);
        setRemainingSeconds(SESSION_DURATION_SECONDS);
        setNotes([]);
        setCustomActions([]);
        setStudentAnnotations([]);
        setRedoStack([]);
        setPinnedHomework(null);
        setWriteMode(false);
        setPhase("active");
        setIsPlaying(true);

        // Register the lesson on the server so pause/resume and reloads can find it.
        playbackSessionIdRef.current = lessonSessionId;
        playbackRegisteredRef.current = false;
        void syncPlayback("start", {
          lesson: generatedLesson,
          segmentIndex: 0,
          segmentProgressMs: 0,
          remainingSeconds: SESSION_DURATION_SECONDS,
        });

        const firstSeg = generatedLesson.segments[0];
        if (firstSeg) {
          recordedSegmentsRef.current.add(firstSeg.id);
          setNotes([
            {
              id: `seg-note-${firstSeg.id}`,
              role: "tutor",
              title: firstSeg.title,
              text: firstSeg.noteSummary,
              formulaLatex: firstSeg.formulaLatex,
              stepNumber: firstSeg.stepNumber,
              createdAt: new Date().toISOString(),
            },
          ]);

          // STEP 2 & 3: ElevenLabs narrates chunk 1 & synchronizes
          void playCurrentSegmentAudio(firstSeg, preferences.teachingLanguage);
        }
      } catch (err) {
        console.error("Lesson creation failed:", err);
        setPhase("picker");
      }
    },
    [gradeLabel, playCurrentSegmentAudio, preferences.teachingLanguage, studentName, subjects, syncPlayback]
  );

  /**
   * Re-opens the saved lesson at the saved board and time. A lesson that was paused stays
   * paused until the student presses Resume (ADR-028).
   */
  const restoreSavedSession = useCallback(
    (saved: NonNullable<PersistedWhiteboardState["activeSession"]>) => {
      const savedLesson = saved.lesson;
      if (!savedLesson || savedLesson.segments.length === 0) return false;
      const idx = Math.min(saved.currentSegmentIndex, savedLesson.segments.length - 1);
      const seg = savedLesson.segments[idx];

      playbackSessionIdRef.current = saved.id;
      playbackRegisteredRef.current = true;
      recordedSegmentsRef.current = new Set(savedLesson.segments.slice(0, idx + 1).map((s) => s.id));
      setLesson(savedLesson);
      setSegmentIndex(idx);
      setSegmentProgressMs(saved.segmentProgressMs ?? 0);
      setRemainingSeconds(saved.remainingSeconds);
      setNotes(
        savedLesson.segments.slice(0, idx + 1).map((s) => ({
          id: `seg-note-${s.id}`,
          role: "tutor" as const,
          title: s.title,
          text: s.noteSummary,
          formulaLatex: s.formulaLatex,
          stepNumber: s.stepNumber,
          createdAt: new Date().toISOString(),
        }))
      );
      setCustomActions([]);
      setStudentAnnotations([]);
      setRedoStack([]);
      setActiveDialogue(null);
      setIsDoubtMode(false);
      setLessonSnapshot(null);
      setPhase("active");

      if (saved.isPaused) {
        isPausedRef.current = true;
        resumeNarrationRef.current = true;
        setIsPaused(true);
        setIsPlaying(false);
        setTeacherState("paused");
      } else {
        isPausedRef.current = false;
        setIsPaused(false);
        setIsPlaying(true);
        void playCurrentSegmentAudio(seg, preferences.teachingLanguage);
      }
      return true;
    },
    [playCurrentSegmentAudio, preferences.teachingLanguage]
  );

  const endLesson = useCallback(() => {
    ++playbackIdRef.current;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.ontimeupdate = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    void syncPlayback("end");
    playbackSessionIdRef.current = null;
    playbackRegisteredRef.current = false;
    isPausedRef.current = false;
    resumeNarrationRef.current = false;
    setIsPaused(false);
    setIsPlaying(false);
    setTeacherState("idle");
    setPhase("picker");
  }, [syncPlayback]);

  // Autostart URL handler
  useEffect(() => {
    if (autostartConsumedRef.current) return;
    if (autostartParam) {
      autostartConsumedRef.current = true;
      void startTopicLesson(initialTopicParam || "Laws of Motion", "guided_ai");
    } else if (initialTopicParam) {
      autostartConsumedRef.current = true;
      void startTopicLesson(initialTopicParam, "guided_ai");
    }
  }, [autostartParam, initialTopicParam, startTopicLesson]);

  // Session countdown timer
  useEffect(() => {
    if (phase !== "active" || !isPlaying) {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      return;
    }
    timerIntervalRef.current = setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [isPlaying, phase]);

  // STEP 4: Gemini Contextual Doubt Processing + Voice Answer
  const handleSubmitDoubt = useCallback(
    async (doubtText: string) => {
      const clean = doubtText.trim();
      if (!clean || !lesson || !currentSegment) return;

      // Stop speech recognition if listening
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      setIsListening(false);

      // Hard stop any playing or queued lesson audio & browser speech
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
        audioRef.current.ontimeupdate = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setCurrentAudioUrl(null);
      setIsPlaying(false);

      // If not already in doubt mode, enter doubt mode and save lesson snapshot
      if (!isDoubtMode) {
        const snapshot: LessonSnapshot = {
          segmentIndex,
          segmentProgressMs,
          customActions: [...customActions],
          notes: [...notes],
          studentAnnotations: [...studentAnnotations],
        };
        setLessonSnapshot(snapshot);
        setIsDoubtMode(true);
      }

      // Increment playback ID strictly AFTER stopping lesson audio to avoid race conditions
      const currentDoubtId = ++playbackIdRef.current;

      setDoubtInputText("");
      setDoubtIsSubmitting(true);
      setTeacherState("thinking");

      // Immediately acknowledge the student query on screen
      setActiveDialogue({
        studentQuery: clean,
        tutorReply: `Thinking through your doubt: "${clean}"...`,
        socraticHint: "Connecting this to the key concepts on the whiteboard.",
      });

      const studentNoteEntry: LessonNoteEntry = {
        id: `student_doubt_${Date.now()}`,
        role: "student",
        text: clean,
        createdAt: new Date().toISOString(),
      };
      setNotes((prev) => [...prev, studentNoteEntry]);

      try {
        const resp = await fetch("/api/whiteboard/resolve-doubt", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            doubtPrompt: clean,
            topic: lesson.topic,
            subject: lesson.subject,
            gradeLabel: lesson.gradeLabel,
            teachingLanguage: preferences.teachingLanguage,
            teacherPersona: teacherPersona,
            currentSegmentTitle: currentSegment.title,
            currentSegmentSummary: currentSegment.noteSummary,
            currentFormulaLatex: currentSegment.formulaLatex,
          }),
        });

        const doubtRefusal = await readCreditRefusal(resp);
        notifyCreditsChanged();
        if (doubtRefusal) {
          setCreditBlock(doubtRefusal);
          setActiveDialogue({
            studentQuery: clean,
            tutorReply: doubtRefusal,
            socraticHint: "Your question is saved in your notes.",
          });
          setTeacherState("idle");
          return;
        }

        if (resp.ok) {
          if (currentDoubtId !== playbackIdRef.current) {
            return;
          }
          const data = (await resp.json()) as {
            spokenText?: string;
            writtenNote?: string;
            formulaLatex?: string;
            boardAction?: WhiteboardAction;
            socraticHint?: string;
            followUpQuestion?: string;
            detectedLanguage?: WhiteboardTeachingLanguage;
            audioUrl?: string;
            wordCues?: Array<{ word: string; startMs: number; endMs: number }>;
            charCues?: CharacterCue[];
          };

          setActiveWordCues(data.wordCues || []);
          setActiveCharCues(data.charCues || []);

          if (data.boardAction) {
            setCustomActions((prev) => [...prev, data.boardAction!]);
          }

          const tutorEntry: LessonNoteEntry = {
            id: `tutor_reply_${Date.now()}`,
            role: "tutor",
            title: `Doubt Clarification`,
            text: data.writtenNote || data.spokenText || "Clarification provided.",
            formulaLatex: data.formulaLatex,
            createdAt: new Date().toISOString(),
          };
          setNotes((prev) => [...prev, tutorEntry]);

          setActiveDialogue({
            studentQuery: clean,
            tutorReply: data.spokenText || data.writtenNote,
            socraticHint: data.socraticHint || "Notice how this connects to the core rule.",
          });

          // Play synthesized doubt voice
          if (data.audioUrl && audioRef.current) {
            setCurrentAudioUrl(data.audioUrl);
            setTeacherState("speaking");
            audioRef.current.ontimeupdate = null;
            audioRef.current.src = data.audioUrl;
            audioRef.current.onended = () => {
              setTeacherState("idle");
              setActiveWordCues([]);
              setActiveCharCues([]);
            };
            try {
              await audioRef.current.play();
            } catch {
              // Fallback to browser TTS if audioRef.play fails
              const effectiveLang = data.detectedLanguage || preferences.teachingLanguage;
              speakWithGenderLockedVoice(
                data.spokenText || data.writtenNote || "",
                teacherPersona,
                effectiveLang,
                preferences.voiceSpeed,
                () => {
                  setTeacherState("idle");
                  setActiveWordCues([]);
                  setActiveCharCues([]);
                }
              );
            }
          } else {
            setTeacherState("speaking");
            const effectiveLang = data.detectedLanguage || preferences.teachingLanguage;
            speakWithGenderLockedVoice(
              data.spokenText || data.writtenNote || "",
              teacherPersona,
              effectiveLang,
              preferences.voiceSpeed,
              () => {
                setTeacherState("idle");
                setActiveWordCues([]);
                setActiveCharCues([]);
              }
            );
          }
        } else {
          setActiveDialogue({
            studentQuery: clean,
            tutorReply: `Great question about "${clean}". In ${currentSegment.title}: ${currentSegment.noteSummary.slice(0, 100)}`,
            socraticHint: "Review the key relationships on the board.",
          });
          setTeacherState("idle");
        }
      } catch (err) {
        console.error("Doubt processing error:", err);
        setActiveDialogue({
          studentQuery: clean,
          tutorReply: `Great question about "${clean}". In ${currentSegment.title}: ${currentSegment.noteSummary.slice(0, 100)}`,
          socraticHint: "Review the key relationships on the board.",
        });
        setTeacherState("idle");
      } finally {
        setDoubtIsSubmitting(false);
        setDoubtInputText("");
      }
    },
    [currentSegment, customActions, isDoubtMode, lesson, notes, preferences.teachingLanguage, preferences.voiceSpeed, segmentIndex, segmentProgressMs, speakWithGenderLockedVoice, studentAnnotations, teacherPersona]
  );

  // Dedicated helper to trigger browser native permission popup
  const requestMicrophoneStream = useCallback(async (deviceId?: string | null): Promise<MediaStream | null> => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicPermissionState("denied");
      setMicErrorDetail({
        type: "generic",
        message: "Microphone recording API is not supported in this browser environment.",
      });
      return null;
    }
    setIsRequestingMic(true);
    setMicErrorDetail(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      const track = stream.getAudioTracks()[0];
      console.info("[voice] Using microphone:", track?.label || "(unknown)", track?.getSettings?.());
      setMicPermissionState("granted");
      setMicErrorDetail(null);
      mediaStreamRef.current = stream;
      return stream;
    } catch (err: any) {
      console.warn("getUserMedia failed or was denied:", err);
      setMicPermissionState("denied");
      const name = err?.name || "";
      if (name === "NotAllowedError" || name === "PermissionDeniedError") {
        setMicErrorDetail({
          type: "denied",
          message: "Microphone access was blocked. Please click the lock icon in your browser address bar and set Microphone to Allow.",
        });
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setMicErrorDetail({
          type: "not_found",
          message: "No microphone hardware detected on this device. You can click any Quick Doubt question below!",
        });
      } else {
        setMicErrorDetail({
          type: "generic",
          message: err?.message || "Could not access microphone hardware.",
        });
      }
      return null;
    } finally {
      setIsRequestingMic(false);
    }
  }, []);

  // Helper: Encode raw PCM float32 buffers into standard 16kHz mono WAV Blob
  const encodePcmToWav = useCallback((buffers: Float32Array[], inputSampleRate: number): Blob => {
    let totalLength = 0;
    for (const b of buffers) totalLength += b.length;
    const merged = new Float32Array(totalLength);
    let offset = 0;
    for (const b of buffers) {
      merged.set(b, offset);
      offset += b.length;
    }

    const targetSampleRate = 16000;
    let finalSamples = merged;
    if (inputSampleRate !== targetSampleRate && inputSampleRate > 0) {
      const ratio = inputSampleRate / targetSampleRate;
      const newLen = Math.round(totalLength / ratio);
      finalSamples = new Float32Array(newLen);
      for (let i = 0; i < newLen; i++) {
        const start = Math.floor(i * ratio);
        const end = Math.min(totalLength, Math.floor((i + 1) * ratio));
        let acc = 0;
        let cnt = 0;
        for (let j = start; j < end; j++) {
          acc += merged[j];
          cnt++;
        }
        finalSamples[i] = cnt > 0 ? acc / cnt : merged[start] || 0;
      }
    }

    const byteLength = finalSamples.length * 2;
    const buffer = new ArrayBuffer(44 + byteLength);
    const view = new DataView(buffer);

    const writeStr = (v: DataView, off: number, s: string) => {
      for (let i = 0; i < s.length; i++) {
        v.setUint8(off + i, s.charCodeAt(i));
      }
    };

    writeStr(view, 0, "RIFF");
    view.setUint32(4, 36 + byteLength, true);
    writeStr(view, 8, "WAVE");
    writeStr(view, 12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // Mono
    view.setUint32(24, targetSampleRate, true);
    view.setUint32(28, targetSampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(view, 36, "data");
    view.setUint32(40, byteLength, true);

    let outOffset = 44;
    for (let i = 0; i < finalSamples.length; i++, outOffset += 2) {
      const s = Math.max(-1, Math.min(1, finalSamples[i]));
      view.setInt16(outOffset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }

    return new Blob([buffer], { type: "audio/wav" });
  }, []);

  // Stop recording, handle STT fallback via Gemini multimodal endpoint if needed, and submit doubt
  const stopAndSubmitSpeech = useCallback(
    async (fallbackText?: string) => {
      // Prevent duplicate submissions (SpeechRecognition onend + VAD timer + manual stop can all fire)
      if (isSubmittingSpeechRef.current) return;
      isSubmittingSpeechRef.current = true;
      isListeningRef.current = false;
      setIsListening(false);
      try {

      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }
      if (scriptProcessorRef.current) {
        try {
          scriptProcessorRef.current.disconnect();
          scriptProcessorRef.current.onaudioprocess = null;
        } catch {}
      }
      if (sourceNodeRef.current) {
        try {
          sourceNodeRef.current.disconnect();
        } catch {}
      }
      if (audioContextRef.current) {
        try {
          void audioContextRef.current.close();
        } catch {}
        audioContextRef.current = null;
      }
      setLiveMicVolume(0);
      if (micWatchdogRef.current) {
        clearTimeout(micWatchdogRef.current);
        micWatchdogRef.current = null;
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }

      const transcribedText = (fallbackText || speechTranscriptRef.current || doubtInputText).trim();
      speechTranscriptRef.current = "";
      setTranscriptDraft("");

      // Properly flush and stop MediaRecorder
      const recorder = mediaRecorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        await new Promise<void>((resolve) => {
          let done = false;
          const finish = () => {
            if (!done) {
              done = true;
              resolve();
            }
          };
          recorder.addEventListener("stop", finish, { once: true });
          try {
            recorder.requestData();
          } catch {}
          try {
            recorder.stop();
          } catch {
            finish();
          }
          setTimeout(finish, 600);
        });
      }

      // NOTE: browser SpeechRecognition is locked to ONE language (en-IN / hi-IN / ta-IN), so a
      // Hindi or Tamil question asked while "EN" is selected comes back as garbled English.
      // The recorded audio is therefore transcribed by Gemini first (it auto-detects English,
      // Hindi/Hinglish and Tamil/Tanglish); the browser text is only a fallback.

      // 1. First priority: Use raw PCM audio buffers encoded to standard WAV
      let audioBlob: Blob | null = null;
      if (pcmBuffersRef.current.length > 0) {
        try {
          audioBlob = encodePcmToWav(pcmBuffersRef.current, pcmSampleRateRef.current);
        } catch (encErr) {
          console.warn("PCM to WAV encode notice:", encErr);
        }
      }
      pcmBuffersRef.current = [];

      // 2. Second priority fallback: Use MediaRecorder chunks if PCM was unavailable
      const recorderChunks = [...audioChunksRef.current];
      audioChunksRef.current = [];
      const recorderSize = recorderChunks.reduce((acc, c) => acc + c.size, 0);
      const recorderBlob =
        recorderChunks.length > 0 && recorderSize > 600
          ? new Blob(recorderChunks, { type: recorderChunks[0]?.type || "audio/webm" })
          : null;
      if (!audioBlob || audioBlob.size < 600) {
        audioBlob = recorderBlob;
      }

      if (audioBlob && audioBlob.size > 600) {
        setIsTranscribingAudio(true);
        setActiveDialogue({
          tutorReply: "Processing your voice question with Nilaa AI...",
          socraticHint: "Transcribing your question in English, हिन्दी, or தமிழ்...",
        });

        try {
          const currentLang = preferences.speechInputLanguage || preferences.teachingLanguage;
          let unclearAudio = false;
          const transcribeBlob = async (blob: Blob): Promise<string> => {
            const base64Audio = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(reader.result as string);
              reader.onerror = reject;
              reader.readAsDataURL(blob);
            });
            const resp = await fetch("/api/whiteboard/transcribe-audio", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                audioBase64: base64Audio,
                mimeType: blob.type || "audio/wav",
                language: currentLang,
                topic: lesson?.topic,
                currentSegmentTitle: currentSegment?.title,
              }),
            });
            const transcribeRefusal = await readCreditRefusal(resp);
            if (transcribeRefusal) {
              setCreditBlock(transcribeRefusal);
              return "";
            }
            if (!resp.ok) return "";
            const data = await resp.json().catch(() => ({}));
            if (data?.unclear) unclearAudio = true;
            if (!data?.transcript && data?.error) console.warn("[voice] transcription:", data.error);
            return (data?.transcript || "").trim();
          };

          let transcript = await transcribeBlob(audioBlob);
          // If the WAV attempt failed, retry once with the compressed MediaRecorder capture
          if (!transcript && recorderBlob && recorderBlob !== audioBlob) {
            transcript = await transcribeBlob(recorderBlob);
          }
          if (transcript) {
            setDoubtInputText(transcript);
            void handleSubmitDoubt(transcript);
            return;
          }
          if (unclearAudio) {
            // The recording was too unclear in every language — ask again rather than answer a guess.
            setActiveDialogue({
              tutorReply: "I couldn't catch that clearly. Could you ask your question again, a little slower?",
              socraticHint: "Speak close to the mic in English, हिन्दी, or தமிழ் — or type your doubt below.",
            });
            if (isDoubtMode) setTeacherState("listening");
            return;
          }
          if (transcribedText) {
            setDoubtInputText(transcribedText);
            void handleSubmitDoubt(transcribedText);
            return;
          }

          setActiveDialogue({
            tutorReply: "I couldn't hear your question clearly. Please speak again or type your doubt below!",
            socraticHint: "Tip: You can also tap one of the Quick Doubt questions below.",
          });
        } catch (transcribeErr) {
          console.error("Audio transcription error:", transcribeErr);
          if (transcribedText) {
            setDoubtInputText(transcribedText);
            void handleSubmitDoubt(transcribedText);
            return;
          }
          setActiveDialogue({
            tutorReply: "I couldn't hear your question clearly. Please speak again or type your doubt below!",
            socraticHint: "Tip: You can also tap one of the Quick Doubt questions below.",
          });
        } finally {
          setIsTranscribingAudio(false);
        }
      } else if (transcribedText) {
        // No usable recording (e.g. WebAudio/MediaRecorder unavailable) — use the browser transcript
        setDoubtInputText(transcribedText);
        void handleSubmitDoubt(transcribedText);
        return;
      } else {
        setActiveDialogue({
          tutorReply: "I'm listening! Please speak your question into your microphone or type it in the box.",
          socraticHint: "Speak now in English, हिन्दी, or தமிழ், or click any quick question below.",
        });
      }

      if (isDoubtMode) {
        setTeacherState("listening");
      }
      } finally {
        isSubmittingSpeechRef.current = false;
        if (mediaStreamRef.current) {
          mediaStreamRef.current.getTracks().forEach((t) => t.stop());
          mediaStreamRef.current = null;
        }
      }
    },
    [currentSegment?.title, doubtInputText, encodePcmToWav, handleSubmitDoubt, isDoubtMode, lesson?.topic, preferences.speechInputLanguage, preferences.teachingLanguage]
  );

  useEffect(() => {
    stopAndSubmitSpeechRef.current = stopAndSubmitSpeech;
  }, [stopAndSubmitSpeech]);

  // Tear down any previous WebAudio graph so restarts (e.g. language switch) don't leak or double-submit
  const teardownAudioGraph = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (scriptProcessorRef.current) {
      try {
        scriptProcessorRef.current.onaudioprocess = null;
        scriptProcessorRef.current.disconnect();
      } catch {}
      scriptProcessorRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {}
      sourceNodeRef.current = null;
    }
    if (audioContextRef.current) {
      try {
        void audioContextRef.current.close();
      } catch {}
      audioContextRef.current = null;
    }
  }, []);

  // STEP 5: Start Speech Recognition & Audio Stream in English, Hindi, or Tamil
  const startSpeechListening = useCallback(
    async (overrideLang?: WhiteboardTeachingLanguage) => {
      setIsRequestingMic(true);
      // 1. First trigger native getUserMedia prompt so browser displays permission popup
      // Always open a FRESH mic stream for each question. A cached stream can go silent
      // (track muted by the OS / device switched) while still looking "active".
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
      let stream = await requestMicrophoneStream(micDeviceIdRef.current);
      if (!stream && micDeviceIdRef.current) {
        // Remembered device disappeared — fall back to the system default
        micDeviceIdRef.current = null;
        stream = await requestMicrophoneStream(null);
      }

      const w = typeof window !== "undefined" ? (window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      }) : {};
      const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;

      const currentLang = overrideLang || preferences.speechInputLanguage || preferences.teachingLanguage;
      const bcp47 =
        currentLang === "Hindi"
          ? "hi-IN"
          : currentLang === "Tamil"
            ? "ta-IN"
            : "en-IN";

      if (!stream) {
        // Even if getUserMedia failed (e.g. no hardware or permissions block),
        // try browser SpeechRecognition as a secondary attempt if available:
        if (Ctor) {
          try {
            if (recognitionRef.current) {
              try { recognitionRef.current.stop(); } catch {}
            }
            const rec = new Ctor();
            rec.lang = bcp47;
            rec.interimResults = true;
            rec.continuous = false;
            let capturedText = "";
            rec.onresult = (ev) => {
              let merged = "";
              for (let i = 0; i < ev.results.length; i++) {
                merged += ev.results[i][0]?.transcript ?? "";
              }
              const text = merged.trim();
              capturedText = text;
              speechTranscriptRef.current = text;
              setTranscriptDraft(text);
              setDoubtInputText(text);
            };
            rec.onerror = (ev) => {
              console.warn("Speech recognition notice:", (ev as any)?.error);
            };
            rec.onend = () => {
              const finalSpoken = capturedText.trim() || speechTranscriptRef.current.trim();
              if (finalSpoken && isListeningRef.current) {
                void stopAndSubmitSpeechRef.current(finalSpoken);
              }
            };
            recognitionRef.current = rec;
            rec.start();
            setIsRequestingMic(false);
            isListeningRef.current = true;
            setIsListening(true);
            setTeacherState("listening");
            setActiveDialogue({
              tutorReply: "I'm listening to your voice! Ask your doubt now in English, हिन्दी, or தமிழ்...",
              socraticHint: "Speak into your microphone or tap any Quick Doubt question below.",
            });
            return;
          } catch (speechErr) {
            console.warn("Web SpeechRecognition also failed:", speechErr);
          }
        }

        setIsRequestingMic(false);
        isListeningRef.current = false;
        setIsListening(false);
        setActiveDialogue({
          tutorReply: "Microphone permission is required to ask doubts by voice. Please allow microphone access in your browser, or tap one of the quick doubt questions below!",
          socraticHint: "You can click 'Allow Microphone Access' below, or type your question in English, हिन्दी, or தமிழ்.",
        });
        return;
      }

      // 2. Start WebAudio PCM Capture + Live VU Volume Meter + VAD (Auto-Submit on silence)
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        teardownAudioGraph();
        if (AudioCtx) {
          const actx: AudioContext = new AudioCtx();
          audioContextRef.current = actx;
          if (actx.state === "suspended") {
            try {
              await actx.resume();
            } catch {}
          }
          pcmSampleRateRef.current = actx.sampleRate || 48000;
          const src = actx.createMediaStreamSource(stream);
          sourceNodeRef.current = src;
          const proc = actx.createScriptProcessor(2048, 1, 1);
          scriptProcessorRef.current = proc;
          pcmBuffersRef.current = [];
          hasSpokenRef.current = false;

          proc.onaudioprocess = (e) => {
            const channel = e.inputBuffer.getChannelData(0);
            pcmBuffersRef.current.push(new Float32Array(channel));
            let sum = 0;
            for (let i = 0; i < channel.length; i++) {
              sum += channel[i] * channel[i];
            }
            const rms = Math.sqrt(sum / channel.length);
            micFramesRef.current += 1;
            if (rms > micMaxRmsRef.current) micMaxRmsRef.current = rms;
            const vol = Math.min(100, Math.round(rms * 400));
            setLiveMicVolume(vol);

            if (rms > 0.012) {
              hasSpokenRef.current = true;
              if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
              silenceTimerRef.current = setTimeout(() => {
                if (hasSpokenRef.current && isListeningRef.current) {
                  void stopAndSubmitSpeechRef.current();
                }
              }, 2200); // 2.2s of silence after speech triggers auto-submit!
            }
          };

          src.connect(proc);
          proc.connect(actx.destination);

          // Silent-mic watchdog: if this input device delivers no sound for 4s, try the next one
          micMaxRmsRef.current = 0;
          micFramesRef.current = 0;
          if (micWatchdogRef.current) clearTimeout(micWatchdogRef.current);
          const currentTrack = stream.getAudioTracks()[0];
          const currentDeviceId = currentTrack?.getSettings?.().deviceId || "default";
          triedMicDeviceIdsRef.current.add(currentDeviceId);
          micWatchdogRef.current = setTimeout(async () => {
            if (!isListeningRef.current || hasSpokenRef.current) return;
            if (micFramesRef.current === 0) {
              console.warn("[voice] Audio processing never started (AudioContext state:", actx.state, ")");
              return;
            }
            if (micMaxRmsRef.current >= 0.004) return; // mic is alive, user just hasn't spoken yet
            console.warn(`[voice] Microphone "${currentTrack?.label}" is silent (max RMS ${micMaxRmsRef.current.toFixed(5)}). Trying another input device...`);
            try {
              const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
                (d) => d.kind === "audioinput" && d.deviceId && d.deviceId !== "default" && d.deviceId !== "communications"
              );
              const next = devices.find((d) => !triedMicDeviceIdsRef.current.has(d.deviceId));
              if (next) {
                triedMicDeviceIdsRef.current.add(next.deviceId);
                micDeviceIdRef.current = next.deviceId;
                setActiveDialogue({
                  tutorReply: `I can't hear anything from "${currentTrack?.label || "your current mic"}". Switching to "${next.label || "another microphone"}" — please ask again.`,
                  socraticHint: "If this keeps happening, pick the right microphone in Windows Sound settings → Input.",
                });
                await startSpeechListeningRef.current();
                return;
              }
            } catch (enumErr) {
              console.warn("[voice] enumerateDevices failed:", enumErr);
            }
            triedMicDeviceIdsRef.current.clear();
            setMicErrorDetail({
              type: "generic",
              message: `Your microphone ("${currentTrack?.label || "default"}") isn't sending any sound. Check it isn't muted, then choose the correct input in Windows Sound settings or Chrome's site settings (🔒 → Microphone).`,
            });
            setActiveDialogue({
              tutorReply: "I can't hear any sound from your microphone. Please check it isn't muted, or type your doubt below.",
              socraticHint: `Current mic: ${currentTrack?.label || "default"}. Change it in Windows Sound settings → Input.`,
            });
          }, 4000);
        }
      } catch (audioErr) {
        console.warn("PCM WebAudio setup notice:", audioErr);
      }

      // 3. Start MediaRecorder as guaranteed parallel audio capture pipeline
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
          mediaRecorderRef.current.stop();
        }
        audioChunksRef.current = [];
        let mimeType = "";
        if (typeof MediaRecorder !== "undefined") {
          if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
            mimeType = "audio/webm;codecs=opus";
          } else if (MediaRecorder.isTypeSupported("audio/webm")) {
            mimeType = "audio/webm";
          } else if (MediaRecorder.isTypeSupported("audio/mp4")) {
            mimeType = "audio/mp4";
          }
          const rec = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
          rec.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) {
              audioChunksRef.current.push(e.data);
            }
          };
          rec.start(250);
          mediaRecorderRef.current = rec;
        }
      } catch (recErr) {
        console.warn("MediaRecorder start error:", recErr);
      }

      // 4. Start Browser SpeechRecognition in parallel if available
      if (Ctor) {
        try {
          if (recognitionRef.current) {
            try {
              recognitionRef.current.stop();
            } catch {}
          }
          const rec = new Ctor();
          rec.lang = bcp47;
          rec.interimResults = true;
          rec.continuous = false;

          let capturedText = "";

          rec.onresult = (ev) => {
            let merged = "";
            for (let i = 0; i < ev.results.length; i++) {
              merged += ev.results[i][0]?.transcript ?? "";
            }
            const text = merged.trim();
            capturedText = text;
            speechTranscriptRef.current = text;
            setTranscriptDraft(text);
            setDoubtInputText(text); // Updates visible input box in real time so student SEES their speech!
          };

          rec.onerror = (ev) => {
            const errType = (ev as any)?.error;
            console.warn("Speech recognition notice:", errType);
            if (errType === "not-allowed") {
              setMicPermissionState("denied");
            }
          };

          rec.onend = () => {
            const finalSpoken = capturedText.trim() || speechTranscriptRef.current.trim();
            if (finalSpoken && isListeningRef.current) {
              void stopAndSubmitSpeechRef.current(finalSpoken);
              return;
            }
            // Chrome ends recognition after a few seconds of no speech — keep it alive while listening
            if (isListeningRef.current && recognitionRef.current === rec) {
              try {
                rec.start();
              } catch {}
            }
          };

          recognitionRef.current = rec;
          rec.start();
        } catch (err) {
          console.warn("Browser SpeechRecognition notice (MediaRecorder STT active):", err);
        }
      }

      speechTranscriptRef.current = "";
      setTranscriptDraft("");
      isSubmittingSpeechRef.current = false;
      isListeningRef.current = true;
      setIsRequestingMic(false);
      setIsListening(true);
      setTeacherState("listening");
      setActiveDialogue({
        tutorReply: "I'm listening! Ask your doubt now — I'll pick it up when you pause.",
        socraticHint: "Speak in English, हिन्दी, or தமிழ். Tap ⏹️ when you're done if it doesn't submit automatically.",
      });
    },
    [preferences.speechInputLanguage, preferences.teachingLanguage, requestMicrophoneStream, teardownAudioGraph]
  );

  useEffect(() => {
    startSpeechListeningRef.current = startSpeechListening;
  }, [startSpeechListening]);

  // STEP 6: Student Interrupts — Pause playback, save lesson snapshot, & activate voice listening
  const handleStudentInterrupt = useCallback(() => {
    clearPause();
    ++playbackIdRef.current;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current.ontimeupdate = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setCurrentAudioUrl(null);
    setActiveWordCues([]);
    setActiveCharCues([]);
    setIsPlaying(false);
    setTeacherState("listening");

    // Save complete lesson snapshot
    const snapshot: LessonSnapshot = {
      segmentIndex,
      segmentProgressMs,
      customActions: [...customActions],
      notes: [...notes],
      studentAnnotations: [...studentAnnotations],
    };
    setLessonSnapshot(snapshot);
    setIsDoubtMode(true);
    setActiveDialogue({
      tutorReply: "I've paused the board for you! Ask your doubt in English, हिन्दी, or தமிழ் — by speaking or typing.",
      socraticHint: "Tap the 🎤 microphone or choose any question chip below to get an instant explanation!",
    });

    // Automatically trigger native mic permission / listening
    void startSpeechListening();
  }, [clearPause, customActions, notes, segmentIndex, segmentProgressMs, startSpeechListening, studentAnnotations]);

  // Resume lesson from saved snapshot
  const handleResumeLesson = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setIsListening(false);
    setIsDoubtMode(false);
    setActiveDialogue(null);
    setIsPlaying(true);
    if (lessonSnapshot) {
      setSegmentIndex(lessonSnapshot.segmentIndex);
      setSegmentProgressMs(lessonSnapshot.segmentProgressMs);
      setCustomActions(lessonSnapshot.customActions);
      setNotes(lessonSnapshot.notes);
      setStudentAnnotations(lessonSnapshot.studentAnnotations);
    }
    if (lesson && currentSegment) {
      void playCurrentSegmentAudio(currentSegment, preferences.teachingLanguage);
    }
  }, [currentSegment, lesson, lessonSnapshot, playCurrentSegmentAudio, preferences.teachingLanguage]);

  // Student pause / resume (ADR-028). Pausing keeps the audio loaded at its current position,
  // freezes the board drawing and the session timer, and tells the server; resuming continues
  // from the same word.
  const pauseLesson = useCallback(() => {
    if (phase !== "active" || !lesson || isPausedRef.current || isDoubtMode) return;
    const audio = audioRef.current;
    const audioRunning = Boolean(audio && audio.src.startsWith("data:") && !audio.paused && !audio.ended);
    const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
    const ttsRunning = Boolean(synth && synth.speaking && !synth.paused);
    // "speaking" without audio running means the voice is still being prepared.
    const preparing = teacherStateRef.current === "speaking" && !audioRunning && !ttsRunning;

    isPausedRef.current = true;
    resumeNarrationRef.current = audioRunning || ttsRunning || preparing;
    if (audioRunning && audio) audio.pause();
    if (ttsRunning && synth) synth.pause();
    setIsPaused(true);
    setIsPlaying(false);
    setTeacherState("paused");
    void syncPlayback("pause");
  }, [isDoubtMode, lesson, phase, syncPlayback]);

  const resumeLesson = useCallback(() => {
    if (!isPausedRef.current) return;
    isPausedRef.current = false;
    setIsPaused(false);
    setIsPlaying(true);
    void syncPlayback("resume");

    const shouldNarrate = resumeNarrationRef.current;
    resumeNarrationRef.current = false;
    if (!shouldNarrate) {
      setTeacherState("idle");
      return;
    }
    const lang = preferences.teachingLanguage;
    const restartBoardNarration = () => {
      if (currentSegment) void playCurrentSegmentAudio(currentSegment, lang);
      else setTeacherState("idle");
    };

    const audio = audioRef.current;
    if (audio && audio.src.startsWith("data:") && !audio.ended) {
      setTeacherState("speaking");
      audio.play().catch(restartBoardNarration);
      return;
    }
    const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;
    if (synth?.paused) {
      setTeacherState("speaking");
      synth.resume();
      // Some browsers drop a long-paused utterance; if nothing is speaking, start the board again.
      window.setTimeout(() => {
        if (!isPausedRef.current && !synth.speaking) restartBoardNarration();
      }, 400);
      return;
    }
    restartBoardNarration();
  }, [currentSegment, playCurrentSegmentAudio, preferences.teachingLanguage, syncPlayback]);

  const togglePause = useCallback(() => {
    if (isPausedRef.current) resumeLesson();
    else pauseLesson();
  }, [pauseLesson, resumeLesson]);

  // Keyboard: Space or K pauses/resumes, except while typing.
  useEffect(() => {
    if (phase !== "active") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== " " && e.key.toLowerCase() !== "k") return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(t.tagName))) return;
      e.preventDefault();
      togglePause();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, togglePause]);

  // Save progress when the student moves to another board, and once sign-in is known.
  useEffect(() => {
    if (phase !== "active" || !lesson || !authenticated) return;
    void syncPlayback("progress");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on board changes / sign-in
  }, [segmentIndex, phase, authenticated]);

  // Checkpoint Answer Submission
  const handleSelectCheckpointOption = useCallback(
    (index: number) => {
      if (!currentSegment?.checkpoint) return;
      setSelectedCheckpointOption(index);
      const isCorrect = index === currentSegment.checkpoint.correctIndex;

      if (isCorrect) {
        setActivenessScore((prev) => Math.min(100, prev + 10));
        setActiveDialogue({
          tutorReply: `Spot on! ${currentSegment.checkpoint.explanation}`,
          socraticHint: "Outstanding work! You've successfully completed this stage.",
        });
      } else {
        setActiveDialogue({
          tutorReply: `Not quite. ${currentSegment.checkpoint.explanation}`,
          socraticHint: "Take a look at the key relationship on the board and try again!",
          isRemediation: true,
        });
      }
    },
    [currentSegment]
  );

  // Stage / Board Navigation
  const handleSelectStage = useCallback(
    (idx: number) => {
      if (!lesson || idx === segmentIndex) return;
      clearPause();
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setSegmentIndex(idx);
      setSegmentProgressMs(0);
      setSelectedCheckpointOption(null);
      setActiveDialogue(null);
      const targetSeg = lesson.segments[idx];
      if (targetSeg) {
        recordedSegmentsRef.current.add(targetSeg.id);
        void playCurrentSegmentAudio(targetSeg, preferences.teachingLanguage);
      }
    },
    [clearPause, lesson, playCurrentSegmentAudio, preferences.teachingLanguage, segmentIndex]
  );

  // Speech Recognition & Audio stream toggle for doubt / answering
  const handleToggleSpeechInput = useCallback(() => {
    if (!speechSupported) return;
    if (isListening) {
      void stopAndSubmitSpeech();
      return;
    }
    void startSpeechListening();
  }, [isListening, speechSupported, startSpeechListening, stopAndSubmitSpeech]);

  // Quick Doubt Questions tailored to current topic & language
  const quickDoubtQuestions = useMemo(() => {
    const lang = preferences.teachingLanguage;
    if (lang === "Hindi") {
      return [
        "क्या आप इसे दोबारा आसान शब्दों में समझा सकते हैं?",
        "इनर्शिया क्या होता है और यह मास पर कैसे निर्भर करता है?",
        "दैनिक जीवन का एक आसान उदाहरण दीजिए।",
      ];
    }
    if (lang === "Tamil") {
      return [
        "இதை மீண்டும் எளிய முறையில் விளக்க முடியுமா?",
        "நிலைமம் என்றால் என்ன? அது நிறையுடன் எப்படி தொடர்புடையது?",
        "ஒரு எளிய நிஜ வாழ்க்கை உதாரணம் கூறுங்கள்.",
      ];
    }
    return [
      "Can you explain once again in simple words?",
      "Why does inertia depend on mass?",
      "Give a real-life example of this concept.",
    ];
  }, [preferences.teachingLanguage]);

  // Karaoke caption text
  const captionState = useMemo(() => {
    if (!currentSegment) return { words: [], activeWordIndex: -1, windowStart: 0, windowEnd: 0 };
    const ratio = segmentProgressMs / Math.max(1, currentSegment.durationMs || 10000);
    return getKaraokeCaptionState(currentSegment.spokenText, ratio);
  }, [currentSegment, segmentProgressMs]);

  // Starter topics for profile
  const starterChips = useMemo(() => {
    return getStarterTopicsForProfile(gradeLabel, subjects);
  }, [gradeLabel, subjects]);

  if (phase === "picker") {
    return (
      <WhiteboardLaunchCard
        studentName={studentName}
        initialTopic={initialTopicParam}
        starterTopics={starterChips}
        activeSession={persistedState.activeSession}
        recentSessions={persistedState.recentSessions}
        selectedLanguage={preferences.teachingLanguage}
        onSelectLanguage={(lang) => setPreferences((p) => ({ ...p, teachingLanguage: lang }))}
        onStartTopic={startTopicLesson}
        creditNotice={creditBlock}
        onResumeSaved={() => {
          const saved = persistedState.activeSession;
          if (!saved) return;
          // Older saves have no stored lesson: generate the topic again from the start.
          if (!restoreSavedSession(saved)) {
            void startTopicLesson(saved.topic, "guided_ai");
          }
        }}
      />
    );
  }

  return (
    <div className="relative flex h-screen w-screen overflow-hidden bg-[#FDFBF7]">
      {/* 3-COLUMN CLASSROOM ARCHITECTURE (MATCHING IMAGE 2) */}

      {/* COLUMN 1: LEFT SIDEBAR — COURSE NAVIGATION & BOARDS LIST */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-slate-200/90 bg-[#FAF8F5] p-4">
        {/* Course Header */}
        <Link
          href="/dashboard"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#0A48CD]"
        >
          <span>← Course</span>
        </Link>

        <div className="mb-4">
          <h2 className="font-display text-sm font-bold leading-snug text-[#0A48CD]">
            {lesson?.displayTitle || lesson?.topic}
          </h2>
          <div className="mt-1 flex items-center gap-2 text-[11px] font-semibold text-slate-500">
            <span>{gradeLabel}</span>
            <span>·</span>
            <span className="text-[#1D4ED8]">
              {segmentIndex + 1}/{lesson?.segments.length || 5}
            </span>
          </div>
        </div>

        {/* BOARDS STAGE LIST */}
        <div className="flex-1 overflow-y-auto">
          <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase mb-2">
            BOARDS
          </div>
          <nav className="flex flex-col gap-1.5">
            {lesson?.segments.map((seg, idx) => {
              const isActive = idx === segmentIndex;
              const isPast = idx < segmentIndex;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => handleSelectStage(idx)}
                  className={`flex items-start gap-2.5 rounded-xl px-3 py-2 text-left text-xs transition ${
                    isActive
                      ? "bg-white font-bold text-[#0A48CD] shadow-xs border border-slate-200"
                      : "text-slate-600 hover:bg-white/60"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
                      isActive
                        ? "bg-[#1565E8] text-white"
                        : isPast
                          ? "bg-emerald-100 text-emerald-800 font-bold"
                          : "border border-slate-300 text-slate-400"
                    }`}
                  >
                    {isPast ? "✓" : idx + 1}
                  </span>
                  <div className="flex-1 leading-tight">
                    <div>{seg.title.replace(/^\d+\.\s*/, "")}</div>
                    {isActive && (
                      <div className="mt-0.5 text-[10px] font-normal text-slate-500">
                        {seg.keyTakeaway.slice(0, 48)}...
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Classroom Controls */}
        <div className="border-t border-slate-200 pt-3 flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Timer:{isPaused ? <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">Paused</span> : null}</span>
            <span className="font-mono text-[#0A48CD] font-bold">
              {formatSessionTimer(remainingSeconds)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setNotesOpen((o) => !o)}
            className="flex items-center justify-between rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <span>📝 Lesson Notes</span>
            <span className="text-[10px] text-slate-400">{notes.length}</span>
          </button>
          <button
            type="button"
            onClick={endLesson}
            className="w-full rounded-xl border border-rose-200 bg-rose-50/50 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100/70"
          >
            End Lesson
          </button>
        </div>
      </aside>

      {/* MOBILE BOARDS DRAWER MODAL */}
      {mobileBoardsOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={() => setMobileBoardsOpen(false)}
          />
          <aside className="relative flex w-72 flex-col bg-[#FAF8F5] p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <span className="font-display text-sm font-bold text-[#0A48CD]">Lesson Boards</span>
              <button
                type="button"
                onClick={() => setMobileBoardsOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-200"
              >
                ✕
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto space-y-2">
              {lesson?.segments.map((seg, idx) => {
                const isActive = idx === segmentIndex;
                const isPast = idx < segmentIndex;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => {
                      handleSelectStage(idx);
                      setMobileBoardsOpen(false);
                    }}
                    className={`w-full flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition ${
                      isActive
                        ? "bg-white font-bold text-[#0A48CD] shadow-xs border border-slate-200"
                        : "text-slate-600 hover:bg-white/60"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
                        isActive
                          ? "bg-[#1565E8] text-white"
                          : isPast
                            ? "bg-emerald-100 text-emerald-800 font-bold"
                            : "border border-slate-300 text-slate-400"
                      }`}
                    >
                      {isPast ? "✓" : idx + 1}
                    </span>
                    <div className="flex-1 leading-tight">
                      <div>{seg.title.replace(/^\d+\.\s*/, "")}</div>
                      <div className="mt-0.5 text-[10px] text-slate-500">
                        {seg.keyTakeaway.slice(0, 48)}...
                      </div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* COLUMN 2: CENTER PANEL — INTERACTIVE WHITEBOARD */}
      <main className="relative flex flex-1 flex-col overflow-hidden">
        {/* Top Header Bar */}
        <header className="z-10 flex h-12 shrink-0 items-center justify-between border-b border-slate-200/80 bg-white/85 px-4 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileBoardsOpen((o) => !o)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-[#0A48CD] shadow-xs hover:bg-slate-50 md:hidden"
            >
              <span>📋 Boards</span>
              <span className="rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] text-blue-700">
                {segmentIndex + 1}/{lesson?.segments.length || 5}
              </span>
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-xs font-bold text-[#0A48CD] truncate">
                {lesson?.topic}
              </span>
              <span className="hidden text-slate-300 sm:inline">·</span>
              <span className="hidden text-xs text-slate-500 sm:inline truncate max-w-xs">
                Stage {segmentIndex + 1}: {(currentSegment?.title || "").replace(/^Stage\s*\d+:\s*/i, "").replace(/^\d+\.\s*/, "")}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <CreditBalanceChip className="h-8" />
            <button
              type="button"
              onClick={() => setWriteMode((w) => !w)}
              className={`rounded-xl px-3 py-1 text-xs font-semibold transition ${
                writeMode
                  ? "bg-[#1565E8] text-white shadow-xs"
                  : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
              }`}
            >
              ✍️ {writeMode ? "Done Drawing" : "Draw Ink"}
            </button>

            {/* Download Notes Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setDownloadMenuOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/80 px-3 py-1 text-xs font-bold text-indigo-900 shadow-2xs hover:bg-indigo-100 transition"
              >
                <svg className="h-3.5 w-3.5 text-indigo-700" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M10 3v10m0 0l-3.5-3.5M10 13l3.5-3.5M4 17h12" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span>Download Notes</span>
                <svg className="h-3 w-3 text-indigo-500" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                </svg>
              </button>

              {downloadMenuOpen && (
                <div className="absolute right-0 top-full mt-1.5 z-50 w-56 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2.5 py-1">
                    Download Notes Format
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDownloadMenuOpen(false);
                      if (lesson) exportNotesAsPrintablePdf(lesson, notes);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-sm">📄</span>
                    <div>
                      <div className="font-bold text-[#0A48CD]">Print / Save PDF</div>
                      <div className="text-[10px] text-slate-500">Formatted study sheet with KaTeX math</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDownloadMenuOpen(false);
                      if (lesson) exportNotesAsMarkdown(lesson, notes);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-100 text-sm">📝</span>
                    <div>
                      <div className="font-bold text-[#0A48CD]">Markdown (.md)</div>
                      <div className="text-[10px] text-slate-500">For Notion, Obsidian &amp; Docs</div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDownloadMenuOpen(false);
                      exportBoardAsSvg(`${lesson?.topic || "Whiteboard"}_Stage_${segmentIndex + 1}.svg`);
                    }}
                    className="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 transition"
                  >
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100 text-sm">🖼️</span>
                    <div>
                      <div className="font-bold text-[#0A48CD]">Board Canvas (.svg)</div>
                      <div className="text-[10px] text-slate-500">Vector graphic of this stage</div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setNotesOpen((o) => !o)}
              className="rounded-xl bg-white border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              📝 Notes ({notes.length})
            </button>
          </div>
        </header>
        {/* Whiteboard Canvas */}
        <div className="relative flex-1 bg-[#FDFBF7]">
          {phase === "planning" ? (
            <div className="flex h-full flex-col items-center justify-center px-6 text-center">
              <div className="rounded-3xl border border-slate-200/80 bg-white/95 px-8 py-7 shadow-sm">
                <Go4GuruMark className="mx-auto h-10 w-10 animate-pulse" />
                <p className="mt-4 font-display text-lg font-bold text-[#0A48CD]">
                  Nilaa AI is planning your lesson...
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Formulating structured explanation, vector diagrams, and KaTeX derivations.
                </p>
              </div>
            </div>
          ) : (
            <WhiteboardStage
              lessonActions={currentStageActions}
              customActions={customActions}
              playheadMs={stagePlayheadMs}
              writeMode={writeMode}
              studentAnnotations={studentAnnotations}
              canUndo={studentAnnotations.length > 0}
              canRedo={redoStack.length > 0}
              pinnedHomework={pinnedHomework}
              checkpoint={currentSegment?.checkpoint}
              onAddAnnotation={(ann) => setStudentAnnotations((prev) => [...prev, ann])}
              onRemoveAnnotation={(id) =>
                setStudentAnnotations((prev) => prev.filter((a) => a.id !== id))
              }
              onUndo={() => {
                if (studentAnnotations.length === 0) return;
                const last = studentAnnotations[studentAnnotations.length - 1];
                setRedoStack((prev) => [...prev, last]);
                setStudentAnnotations((prev) => prev.slice(0, -1));
              }}
              onRedo={() => {
                if (redoStack.length === 0) return;
                const next = redoStack[redoStack.length - 1];
                setStudentAnnotations((prev) => [...prev, next]);
                setRedoStack((prev) => prev.slice(0, -1));
              }}
              onClearInk={() => {
                setStudentAnnotations([]);
                setRedoStack([]);
              }}
              onDismissHomework={() => setPinnedHomework(null)}
            />
          )}

          {/* Paused card: the board stays visible and drawable underneath */}
          {isPaused && (
            <div className="pointer-events-none absolute inset-x-0 bottom-28 z-30 flex justify-center px-4">
              <div
                role="status"
                aria-live="polite"
                className="pointer-events-auto rounded-2xl border border-slate-200 bg-white px-6 py-5 text-center shadow-lg"
              >
                <p className="text-base font-bold text-[#0A48CD]">Lesson paused</p>
                <p className="mt-1 text-xs text-slate-600">
                  Board {segmentIndex + 1} of {lesson?.segments.length ?? 1} ·{" "}
                  {formatSessionTimer(remainingSeconds)} left · your place is saved
                </p>
                <button
                  type="button"
                  onClick={resumeLesson}
                  className="mt-4 rounded-xl bg-emerald-600 px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"
                >
                  ▶ Resume lesson
                </button>
                <p className="mt-2 text-[11px] text-slate-500">or press Space</p>
              </div>
            </div>
          )}

          {/* Karaoke Subtitles Bar across bottom of Whiteboard */}
          {preferences.captionsEnabled && currentSegment && (
            <div className="absolute inset-x-4 bottom-3 z-20 flex justify-center pointer-events-none">
              <div className="pointer-events-auto max-w-2xl rounded-2xl border border-slate-200/90 bg-white/95 px-4 py-2.5 shadow-md backdrop-blur-md text-center">
                <p className="text-xs font-medium text-slate-700 leading-relaxed">
                  {captionState.words.map((word, wIdx) => {
                    const isWordActive = wIdx === captionState.activeWordIndex;
                    return (
                      <span
                        key={wIdx}
                        className={`inline-block mr-1 transition-colors duration-150 ${
                          isWordActive
                            ? "font-bold text-[#1D4ED8] bg-blue-100 rounded px-1"
                            : "text-slate-700"
                        }`}
                      >
                        {word}
                      </span>
                    );
                  })}
                </p>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* COLUMN 3: RIGHT SIDEBAR — AI AVATAR TEACHER + DOUBT & CHECKPOINT INTERACTION (MATCHING IMAGE 2) */}
      <section
        aria-label="Interactive AI Classroom Tutor Panel"
        className="flex w-80 shrink-0 flex-col h-full border-l border-slate-200/90 bg-white/95 p-3 shadow-sm backdrop-blur-md"
      >
        {/* Top: AI Avatar Teacher Widget */}
        <div className="shrink-0">
          <AIAvatarTeacher
            teacherName={teacherPersona}
            state={teacherState}
            teachingLanguage={preferences.teachingLanguage}
            voiceSpeed={preferences.voiceSpeed}
            activenessScore={activenessScore}
            remainingTimeFormatted={`${formatSessionTimer(remainingSeconds)} left`}
            isMuted={preferences.voiceMuted}
            onToggleMute={() => setPreferences((p) => ({ ...p, voiceMuted: !p.voiceMuted }))}
            audioElement={audioRef.current}
            audioUrl={currentAudioUrl || undefined}
            wordCues={activeWordCues}
            charCues={activeCharCues}
            spokenText={currentSegment?.spokenText}
          />
        </div>

        {/* Middle: Interactive Checkpoint & Dialogue Area (Matching Image 2) */}
        <div className="mt-2.5 flex-1 overflow-y-auto min-h-0 flex flex-col gap-2 pr-0.5">
          {/* Active Dialogue / Remediation Card */}
          {activeDialogue ? (
            <div
              className={`rounded-xl border p-3 text-xs leading-relaxed transition ${
                activeDialogue.isRemediation
                  ? "border-amber-200 bg-amber-50/80 text-amber-950"
                  : "border-slate-200 bg-slate-50 text-slate-800"
              }`}
            >
              {activeDialogue.studentQuery && (
                <div className="mb-2 rounded-lg bg-blue-50/90 border border-blue-200/80 p-2 text-[11px] text-blue-900">
                  <span className="font-bold text-blue-700">You asked: </span>
                  &ldquo;{activeDialogue.studentQuery}&rdquo;
                </div>
              )}
              <div className="flex items-center gap-1.5 font-bold mb-1 text-[11px] text-[#0A48CD]">
                <span>👩‍🏫 {teacherPersona}:</span>
                {doubtIsSubmitting && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 animate-pulse ml-auto">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
                    Thinking...
                  </span>
                )}
              </div>
              <p>{activeDialogue.tutorReply}</p>
              {(micPermissionState === "denied" || micErrorDetail || (activeDialogue.tutorReply ?? "").toLowerCase().includes("microphone permission")) && (
                <div className="mt-2.5 rounded-xl bg-amber-50 border border-amber-300 p-2.5 text-xs text-amber-950 shadow-xs">
                  <div className="font-bold flex items-center justify-between gap-1.5 mb-1.5 text-amber-900">
                    <span className="flex items-center gap-1.5">
                      <span>🎙️</span>
                      <span>Microphone Access Required</span>
                    </span>
                    {isRequestingMic && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 animate-pulse">
                        <span className="h-1.5 w-1.5 rounded-full bg-amber-600 animate-ping" />
                        Connecting...
                      </span>
                    )}
                  </div>

                  {micErrorDetail?.type === "not_found" ? (
                    <p className="text-[11px] leading-relaxed text-amber-800 mb-2">
                      No microphone hardware was detected on this device. You can click any Quick Doubt question below to test voice doubt instantly!
                    </p>
                  ) : (
                    <p className="text-[11px] leading-relaxed text-amber-800 mb-2">
                      1. In your browser address bar at the top, click the <strong>🔒 lock / tune icon</strong> left of <code>localhost:3000</code>.<br />
                      2. Toggle <strong>Microphone</strong> to <strong>Allow</strong>.<br />
                      3. Then click the button below to connect:
                    </p>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => void startSpeechListening()}
                      disabled={isRequestingMic}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 px-3 py-2 text-xs font-bold text-white shadow-xs transition"
                    >
                      {isRequestingMic ? (
                        <>
                          <span className="inline-block animate-spin mr-1">🔄</span>
                          Requesting Microphone Permission...
                        </>
                      ) : (
                        <>🎙️ Allow Microphone &amp; Start Listening</>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const fallbackDoubt = preferences.teachingLanguage === "Hindi"
                          ? "क्या आप इसे दोबारा आसान शब्दों में समझा सकते हैं?"
                          : preferences.teachingLanguage === "Tamil"
                            ? "இதை மீண்டும் எளிய முறையில் விளக்க முடியுமா?"
                            : "Can you explain once again in simple words?";
                        setDoubtInputText(fallbackDoubt);
                        void handleSubmitDoubt(fallbackDoubt);
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-white hover:bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 shadow-2xs transition"
                    >
                      ⚡ Test Doubt With Nilaa AI (Instant Demo)
                    </button>
                  </div>
                </div>
              )}
              {isListening && (
                <div className="mt-2.5 rounded-xl bg-rose-50 border border-rose-300 p-2.5 shadow-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-3 w-3 relative">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-600" />
                      </span>
                      <span className="text-xs font-bold text-rose-900">
                        {preferences.speechInputLanguage === "Hindi" || preferences.teachingLanguage === "Hindi"
                          ? "🎙️ सुन रही हूँ... अपना सवाल बोलें (हिन्दी / Hinglish)!"
                          : preferences.speechInputLanguage === "Tamil" || preferences.teachingLanguage === "Tamil"
                            ? "🎙️ கேட்கிறேன்... சந்தேகத்தைக் கேளுங்கள் (தமிழ் / Tanglish)!"
                            : "🎙️ Listening to you... Speak your question now!"}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void stopAndSubmitSpeech()}
                      className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-bold text-white hover:bg-rose-700 shadow-xs transition"
                    >
                      ⏹️ Submit Doubt
                    </button>
                  </div>

                  {/* Real-time VU Waveform Audio Activity */}
                  <div className="mt-2 flex items-center gap-1 h-5 px-1 bg-white/70 rounded-md border border-rose-200">
                    <span className="text-[10px] font-bold text-rose-700 mr-1">Mic Level:</span>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((i) => {
                      const h = Math.max(3, Math.min(18, Math.round((liveMicVolume / 100) * 18 * (0.3 + 0.7 * Math.sin(i * 0.7)))));
                      return (
                        <span
                          key={i}
                          className="w-1 rounded-full bg-rose-500 transition-all duration-75"
                          style={{ height: `${h}px` }}
                        />
                      );
                    })}
                    <span className="ml-auto text-[9px] text-slate-500">Auto-answers after pause</span>
                  </div>

                  {transcriptDraft && (
                    <div className="mt-1.5 rounded bg-white/90 p-1.5 text-xs text-slate-800 border border-rose-200">
                      <span className="font-bold text-rose-700">Hearing: </span>
                      <span className="italic font-medium">&ldquo;{transcriptDraft}&rdquo;</span>
                    </div>
                  )}
                </div>
              )}
              {isTranscribingAudio && (
                <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-indigo-50 border border-indigo-200/90 px-3 py-2 text-xs font-semibold text-indigo-900 shadow-2xs">
                  <span className="flex h-2.5 w-2.5 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-indigo-600" />
                  </span>
                  <span>⚡ Nilaa AI is transcribing your voice in {preferences.teachingLanguage}...</span>
                </div>
              )}
              {activeDialogue.socraticHint && (
                <div className="mt-2 rounded-lg bg-white/80 p-2 text-[11px] text-slate-600 border border-slate-200/70">
                  <span className="font-bold text-[#1D4ED8]">Hint: </span>
                  {activeDialogue.socraticHint}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 text-xs text-slate-600">
              <div className="font-bold text-[#0A48CD] mb-1">
                {currentSegment?.title}
              </div>
              <p>{currentSegment?.noteSummary}</p>
            </div>
          )}

          {/* Checkpoint Question (If on step with checkpoint) */}
          {currentSegment?.checkpoint && (
            <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/60 p-3 text-xs">
              <div className="font-bold text-[#0A48CD] mb-1.5">
                Practice Checkpoint:
              </div>
              <p className="font-medium text-slate-800 mb-2">
                {currentSegment.checkpoint.question}
              </p>
              <div className="flex flex-col gap-1.5">
                {currentSegment.checkpoint.options.map((opt, oIdx) => {
                  const isSelected = selectedCheckpointOption === oIdx;
                  return (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() => handleSelectCheckpointOption(oIdx)}
                      className={`rounded-lg px-2.5 py-1.5 text-left text-xs font-medium transition border ${
                        isSelected
                          ? oIdx === currentSegment.checkpoint?.correctIndex
                            ? "bg-emerald-100 border-emerald-400 text-emerald-900 font-bold"
                            : "bg-rose-100 border-rose-400 text-rose-900 font-bold"
                          : "bg-white border-slate-200 hover:bg-slate-100 text-slate-700"
                      }`}
                    >
                      <span className="font-bold mr-1.5">{String.fromCharCode(65 + oIdx)}.</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action Row: Repeat, Pause/Resume, Doubt, Skip */}
          <div className="flex items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => {
                if (currentSegment) {
                  clearPause();
                  void playCurrentSegmentAudio(currentSegment, preferences.teachingLanguage);
                }
              }}
              className="flex-1 rounded-lg border border-slate-200 bg-white py-1.5 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
            >
              ↺ Repeat
            </button>
            <button
              type="button"
              onClick={togglePause}
              disabled={isDoubtMode || !lesson}
              aria-pressed={isPaused}
              aria-keyshortcuts="Space K"
              title={isPaused ? "Resume the lesson (Space)" : "Pause the lesson (Space)"}
              className={`flex-1 rounded-lg py-1.5 text-center text-xs font-bold transition shadow-2xs disabled:cursor-not-allowed disabled:opacity-50 ${
                isPaused
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "bg-[#1565E8] text-white hover:bg-[#0A48CD]"
              }`}
            >
              {isPaused ? "▶ Resume" : "⏸ Pause"}
            </button>
            <button
              type="button"
              onClick={handleStudentInterrupt}
              className={`flex-1 rounded-lg py-1.5 text-center text-xs font-bold transition shadow-2xs ${
                isDoubtMode
                  ? "bg-amber-600 text-white"
                  : "bg-amber-100 text-amber-900 hover:bg-amber-200 border border-amber-300"
              }`}
            >
              ✋ Doubt
            </button>
            <button
              type="button"
              onClick={() => {
                if (lesson && segmentIndex < lesson.segments.length - 1) {
                  handleSelectStage(segmentIndex + 1);
                }
              }}
              className="flex-1 rounded-lg border border-slate-200 bg-white py-1.5 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
            >
              Skip ⏭
            </button>
          </div>

          {creditBlock && (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] text-rose-900"
            >
              <p>{creditBlock}</p>
              <a
                href="/credits"
                className="mt-1 inline-block font-semibold text-rose-700 underline underline-offset-2"
              >
                Get more credits
              </a>
            </div>
          )}

          {playbackSyncError && (
            <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1.5 text-[11px] text-amber-900">
              {playbackSyncError}
            </p>
          )}

          {/* Resume Lesson Button (if paused for doubt) */}
          {isDoubtMode && (
            <button
              type="button"
              onClick={handleResumeLesson}
              className="w-full rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition"
            >
              ✓ Resume Lesson Snapshot
            </button>
          )}
        </div>

        {/* Bottom: Multilingual Speech & Text Input Bar (Matching Image 2 - Pinned at bottom) */}
        <div className="mt-2 shrink-0 border-t border-slate-200 pt-2 flex flex-col gap-1.5">
          {/* Quick Doubt Question Chips for Instant 1-Click Resolution */}
          {isDoubtMode && (
            <div className="flex flex-col gap-1.5 pb-1">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                <span>💡 Quick Doubts (Click to Ask):</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {quickDoubtQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setDoubtInputText(q);
                      void handleSubmitDoubt(q);
                    }}
                    disabled={doubtIsSubmitting}
                    className="rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200/80 px-2.5 py-1 text-left text-[11px] font-medium text-amber-900 transition shadow-2xs hover:border-amber-300 disabled:opacity-50"
                  >
                    💬 {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Language Switcher Pill */}
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-slate-500 uppercase">Input Language:</span>
            <div className="flex items-center gap-1">
              {(["English", "Hindi", "Tamil"] as WhiteboardTeachingLanguage[]).map((lng) => (
                <button
                  key={lng}
                  type="button"
                  onClick={() => {
                    const speechLang = lng === "Hindi" ? "Hindi" : lng === "Tamil" ? "Tamil" : "English";
                    setPreferences((p) => ({
                      ...p,
                      teachingLanguage: lng,
                      speechInputLanguage: speechLang as any,
                    }));
                    if (isListening) {
                      void startSpeechListening(lng);
                    }
                  }}
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold transition ${
                    preferences.teachingLanguage === lng
                      ? "bg-[#1565E8] text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {lng === "Hindi" ? "हिन्दी" : lng === "Tamil" ? "தமிழ்" : "EN"}
                </button>
              ))}
            </div>
          </div>

          {/* Prominent Tap to Speak Button in Doubt Mode */}
          {isDoubtMode && !isListening && (
            <button
              type="button"
              onClick={() => void startSpeechListening()}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold py-2 px-3 text-xs shadow-xs transition"
            >
              <span>🎙️</span>
              <span>
                {preferences.teachingLanguage === "Hindi"
                  ? "🎙️ बोलकर सवाल पूछें (हिन्दी / Hinglish)"
                  : preferences.teachingLanguage === "Tamil"
                    ? "🎙️ பேசி சந்தேகம் கேட்க (தமிழ் / Tanglish)"
                    : "🎙️ Tap to Speak Your Doubt (English)"}
              </span>
            </button>
          )}

          {/* Voice Answer / Microphone & Text input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (doubtInputText.trim()) {
                void handleSubmitDoubt(doubtInputText.trim());
              }
            }}
            className="flex items-center gap-1.5"
          >
            {/* Microphone button */}
            {speechSupported && (
              <button
                type="button"
                onClick={handleToggleSpeechInput}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                  isListening
                    ? "bg-rose-500 text-white animate-pulse shadow-md ring-2 ring-rose-300"
                    : isTranscribingAudio
                      ? "bg-indigo-600 text-white animate-pulse"
                      : "bg-amber-500 hover:bg-amber-600 text-white shadow-xs"
                }`}
                title={
                  isListening
                    ? "Recording voice... Click to stop and submit doubt"
                    : isTranscribingAudio
                      ? "Transcribing your voice with Nilaa AI..."
                      : preferences.teachingLanguage === "Hindi"
                        ? "हिन्दी या Hinglish में अपना सवाल बोलें"
                        : preferences.teachingLanguage === "Tamil"
                          ? "தமிழ் அல்லது Tanglish-ல் உங்கள் சந்தேகத்தைப் பேசுங்கள்"
                          : "Speak your doubt in English, हिन्दी, or தமிழ்"
                }
                aria-label="Speak doubt"
              >
                {isListening ? "⏹️" : isTranscribingAudio ? "⏳" : "🎤"}
              </button>
            )}

            {/* Text input */}
            <input
              type="text"
              value={doubtInputText}
              onChange={(e) => {
                setDoubtInputText(e.target.value);
                if (isListening) {
                  if (recognitionRef.current) {
                    try {
                      recognitionRef.current.stop();
                    } catch {}
                  }
                  setIsListening(false);
                }
              }}
              disabled={doubtIsSubmitting}
              placeholder={
                isListening
                  ? preferences.speechInputLanguage === "Hindi" || preferences.teachingLanguage === "Hindi"
                    ? "🎙️ बोलिए, मैं सुन रही हूँ (हिन्दी में पूछें)..."
                    : preferences.speechInputLanguage === "Tamil" || preferences.teachingLanguage === "Tamil"
                      ? "🎙️ பேசுங்கள், நான் கேட்கிறேன் (தமிழில் கேளுங்கள்)..."
                      : "🎙️ Listening to you... Speak now in English"
                  : isTranscribingAudio
                    ? "⏳ Transcribing your voice..."
                    : preferences.teachingLanguage === "Hindi"
                      ? "सवाल पूछें (हिन्दी / English / Hinglish)..."
                      : preferences.teachingLanguage === "Tamil"
                        ? "சந்தேகத்தைக் கேளுங்கள் (தமிழ் / English / Tanglish)..."
                        : "Ask your doubt in English, हिन्दी, or தமிழ்..."
              }
              className={`flex-1 rounded-xl border bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none transition ${
                isListening ? "border-rose-400 ring-2 ring-rose-200" : "border-slate-300"
              }`}
            />

            {/* Send button */}
            <button
              type="submit"
              disabled={doubtIsSubmitting || !doubtInputText.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1565E8] text-white transition hover:bg-[#1D4ED8] disabled:opacity-40"
              aria-label="Send answer or doubt"
            >
              ➤
            </button>
          </form>
        </div>
      </section>

      {/* Slide-out Lesson Notes Drawer */}
      {notesOpen && (
        <aside className="fixed inset-y-0 right-0 z-40 w-96 border-l border-slate-200 bg-white p-5 shadow-2xl overflow-y-auto">
          <div className="flex items-center justify-between mb-3 border-b pb-3">
            <h3 className="font-display text-base font-bold text-[#0A48CD]">
              Lesson Notes &amp; Derivations
            </h3>
            <button
              type="button"
              onClick={() => setNotesOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:text-slate-700"
            >
              ✕
            </button>
          </div>

          {/* Quick Export Actions */}
          <div className="flex items-center gap-1.5 mb-4">
            <button
              type="button"
              onClick={() => lesson && exportNotesAsPrintablePdf(lesson, notes)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1565E8] py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#1D4ED8] transition"
              title="Print or Save complete notes as PDF"
            >
              📄 Print / PDF
            </button>
            <button
              type="button"
              onClick={() => lesson && exportNotesAsMarkdown(lesson, notes)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              title="Download clean Markdown note file"
            >
              📝 Markdown
            </button>
            <button
              type="button"
              onClick={() => exportBoardAsSvg(`${lesson?.topic || "Whiteboard"}_Stage_${segmentIndex + 1}.svg`)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition"
              title="Download vector SVG of current stage"
            >
              🖼️ SVG
            </button>
          </div>
          <div className="flex flex-col gap-3">
            {notes.map((entry) => (
              <div
                key={entry.id}
                className={`rounded-xl p-3 text-xs leading-relaxed border ${
                  entry.role === "student"
                    ? "border-blue-200 bg-blue-50/70 text-blue-900"
                    : "border-slate-200 bg-slate-50 text-slate-800"
                }`}
              >
                <div className="font-bold text-[10px] text-slate-500 uppercase mb-1">
                  {entry.role === "student" ? "Your Question" : entry.title || "Nilaa AI AI Teacher"}
                </div>
                <p>{entry.text}</p>
                {entry.formulaLatex && (
                  <div className="mt-1.5 font-mono text-[11px] text-indigo-700 font-semibold">
                    $${entry.formulaLatex}$$
                  </div>
                )}
              </div>
            ))}
          </div>
        </aside>
      )}
    </div>
  );
}
