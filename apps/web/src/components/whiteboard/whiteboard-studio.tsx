"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { WhiteboardAction } from "@go4guru/whiteboard-schema";
import { useAuth } from "@/lib/auth-context";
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
  onerror: (() => void) | null;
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

  // Speech recognition
  const [isListening, setIsListening] = useState(false);
  const [transcriptDraft, setTranscriptDraft] = useState("");
  const [speechSupported, setSpeechSupported] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const speechTranscriptRef = useRef<string>("");

  // Audio Playback
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playbackIdRef = useRef<number>(0);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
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

  // Active board actions: each pedagogical stage gets a pristine, dedicated chalkboard
  const currentStageActions = useMemo(() => {
    if (!currentSegment) return [];
    return currentSegment.actions;
  }, [currentSegment]);

  // Stage playhead ms: animates actions during speech; shows complete board when reviewing/idle
  const stagePlayheadMs = useMemo(() => {
    if (teacherState === "speaking") {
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
        if (isMale) {
          const maleKeywords = ["david", "george", "mark", "male", "ravi", "rishi", "guy", "man"];
          const matched = voices.find((v) => maleKeywords.some((k) => v.name.toLowerCase().includes(k)));
          if (matched) utter.voice = matched;
        } else {
          // Strictly avoid male voices (David, George, Mark, etc.) when Riya Ma'am is selected
          const femaleKeywords = ["zira", "heera", "kalpana", "veena", "samantha", "aria", "jenny", "female", "woman", "swara"];
          const maleKeywords = ["david", "george", "mark", "male", "ravi", "rishi", "guy", "man"];
          const matched =
            voices.find((v) => {
              const n = v.name.toLowerCase();
              return femaleKeywords.some((k) => n.includes(k)) || (!maleKeywords.some((k) => n.includes(k)) && n.includes("female"));
            }) || voices.find((v) => !maleKeywords.some((k) => v.name.toLowerCase().includes(k)));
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
          }),
        });

        // Abort if interrupted, paused, or new audio initiated while fetching
        if (thisPlaybackId !== playbackIdRef.current) {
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

        const resp = await fetch("/api/whiteboard/generate-lesson", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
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
    [gradeLabel, playCurrentSegmentAudio, preferences.teachingLanguage, studentName, subjects]
  );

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

  // STEP 4: Student interrupts — Pause playback & save complete lesson snapshot
  const handleStudentInterrupt = useCallback(() => {
    ++playbackIdRef.current; // Instantly abort any in-flight lesson audio fetch
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = ""; // Clear src so lesson cannot play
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
      socraticHint: "What part of this stage or formula would you like clarified?",
    });
  }, [customActions, notes, segmentIndex, segmentProgressMs, studentAnnotations]);

  // Resume lesson from saved snapshot
  const handleResumeLesson = useCallback(() => {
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

  // STEP 5: Gemini Contextual Doubt Processing + ElevenLabs voice answer
  const handleSubmitDoubt = useCallback(
    async (doubtText: string) => {
      const clean = doubtText.trim();
      if (!clean || !lesson || !currentSegment) return;

      const currentDoubtId = ++playbackIdRef.current;

      // Immediately clear the input box so the user sees their typed question entered
      setDoubtInputText("");

      if (!isDoubtMode) {
        handleStudentInterrupt();
      }

      // Hard stop any playing or queued lesson audio
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = "";
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setCurrentAudioUrl(null);
      setIsPlaying(false);
      setIsDoubtMode(true);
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
            teacherPersona: teacherPersona, // Strictly pass current teacher persona
            currentSegmentTitle: currentSegment.title,
            currentSegmentSummary: currentSegment.noteSummary,
            currentFormulaLatex: currentSegment.formulaLatex,
          }),
        });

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

          // Immediately cancel any lingering speech synthesis to prevent voice overlapping
          if (typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
          }

          // Play ElevenLabs doubt voice
          if (data.audioUrl && audioRef.current) {
            setCurrentAudioUrl(data.audioUrl);
            setTeacherState("speaking");
            audioRef.current.ontimeupdate = null; // Do not step lesson progress during doubt answer
            audioRef.current.src = data.audioUrl;
            audioRef.current.onended = () => {
              setTeacherState("idle");
              setActiveWordCues([]);
              setActiveCharCues([]);
            };
            try {
              await audioRef.current.play();
            } catch {
              // ignore playback errors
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
    [currentSegment, handleStudentInterrupt, isDoubtMode, lesson, preferences.teachingLanguage, preferences.voiceSpeed, speakWithGenderLockedVoice, teacherPersona]
  );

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
    [lesson, playCurrentSegmentAudio, preferences.teachingLanguage, segmentIndex]
  );

  // Speech Recognition toggle for doubt / answering
  const handleToggleSpeechInput = useCallback(() => {
    if (!speechSupported) return;
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      const pendingText = speechTranscriptRef.current.trim();
      if (pendingText) {
        void handleSubmitDoubt(pendingText);
        speechTranscriptRef.current = "";
        setTranscriptDraft("");
      }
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
      const activeTeachingLang = preferences.teachingLanguage;
      const speechLangMeta = SPEECH_INPUT_LANGUAGES.find((l) => l.id === preferences.speechInputLanguage);
      const bcp47 =
        activeTeachingLang === "Hindi"
          ? "hi-IN"
          : activeTeachingLang === "Tamil"
            ? "ta-IN"
            : speechLangMeta?.bcp47 ?? "en-IN";
      rec.lang = bcp47;
      rec.interimResults = true;
      rec.continuous = false;
      rec.onresult = (ev) => {
        let merged = "";
        for (let i = 0; i < ev.results.length; i++) {
          merged += ev.results[i][0]?.transcript ?? "";
        }
        const text = merged.trim();
        speechTranscriptRef.current = text;
        setTranscriptDraft(text);
        setDoubtInputText(text); // Updates visible input box in real time
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => {
        setIsListening(false);
        const finalSpoken = speechTranscriptRef.current.trim();
        if (finalSpoken) {
          void handleSubmitDoubt(finalSpoken);
          speechTranscriptRef.current = "";
          setTranscriptDraft("");
        }
      };
      recognitionRef.current = rec;
      speechTranscriptRef.current = "";
      setTranscriptDraft("");
      setIsListening(true);
      setTeacherState("listening");
      rec.start();
    } catch {
      setIsListening(false);
    }
  }, [handleSubmitDoubt, isListening, preferences.speechInputLanguage, speechSupported]);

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
        initialTopic={initialTopicParam || "Laws of Motion"}
        starterTopics={starterChips}
        activeSession={persistedState.activeSession}
        recentSessions={persistedState.recentSessions}
        selectedLanguage={preferences.teachingLanguage}
        onSelectLanguage={(lang) => setPreferences((p) => ({ ...p, teachingLanguage: lang }))}
        onStartTopic={startTopicLesson}
        onResumeSaved={() => {
          if (persistedState.activeSession) {
            void startTopicLesson(persistedState.activeSession.topic, "guided_ai");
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
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#0B104A]"
        >
          <span>← Course</span>
        </Link>

        <div className="mb-4">
          <h2 className="font-display text-sm font-bold leading-snug text-[#0B104A]">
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
                      ? "bg-white font-bold text-[#0B104A] shadow-xs border border-slate-200"
                      : "text-slate-600 hover:bg-white/60"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
                      isActive
                        ? "bg-[#0B104A] text-white"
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
            <span>Timer:</span>
            <span className="font-mono text-[#0B104A] font-bold">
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
            onClick={() => setPhase("picker")}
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
              <span className="font-display text-sm font-bold text-[#0B104A]">Lesson Boards</span>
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
                        ? "bg-white font-bold text-[#0B104A] shadow-xs border border-slate-200"
                        : "text-slate-600 hover:bg-white/60"
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] ${
                        isActive
                          ? "bg-[#0B104A] text-white"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-[#0B104A] shadow-xs hover:bg-slate-50 md:hidden"
            >
              <span>📋 Boards</span>
              <span className="rounded-full bg-blue-100 px-1.5 py-0.5 text-[10px] text-blue-700">
                {segmentIndex + 1}/{lesson?.segments.length || 5}
              </span>
            </button>
            <div className="flex items-center gap-2">
              <span className="font-display text-xs font-bold text-[#0B104A]">
                {lesson?.topic}
              </span>
              <span className="hidden text-slate-300 sm:inline">·</span>
              <span className="hidden text-xs text-slate-500 sm:inline">
                Stage {segmentIndex + 1}: {currentSegment?.title.replace(/^\d+\.\s*/, "")}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWriteMode((w) => !w)}
              className={`rounded-xl px-3 py-1 text-xs font-semibold transition ${
                writeMode
                  ? "bg-[#0B104A] text-white shadow-xs"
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
                      <div className="font-bold text-[#0B104A]">Print / Save PDF</div>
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
                      <div className="font-bold text-[#0B104A]">Markdown (.md)</div>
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
                      <div className="font-bold text-[#0B104A]">Board Canvas (.svg)</div>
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
                <p className="mt-4 font-display text-lg font-bold text-[#0B104A]">
                  Gemini is planning your lesson...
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
        className="flex w-80 shrink-0 flex-col border-l border-slate-200/90 bg-white/95 p-3.5 shadow-sm backdrop-blur-md overflow-y-auto"
      >
        {/* Top: AI Avatar Teacher Widget */}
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

        {/* Middle: Interactive Checkpoint & Dialogue Area (Matching Image 2) */}
        <div className="mt-3 flex-1 flex flex-col gap-2.5">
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
              <div className="flex items-center gap-1.5 font-bold mb-1 text-[11px] text-[#0B104A]">
                <span>👩‍🏫 {teacherPersona}:</span>
                {doubtIsSubmitting && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-600 animate-pulse ml-auto">
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
                    Thinking...
                  </span>
                )}
              </div>
              <p>{activeDialogue.tutorReply}</p>
              {activeDialogue.socraticHint && (
                <div className="mt-2 rounded-lg bg-white/80 p-2 text-[11px] text-slate-600 border border-slate-200/70">
                  <span className="font-bold text-[#1D4ED8]">Hint: </span>
                  {activeDialogue.socraticHint}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 text-xs text-slate-600">
              <div className="font-bold text-[#0B104A] mb-1">
                {currentSegment?.title}
              </div>
              <p>{currentSegment?.noteSummary}</p>
            </div>
          )}

          {/* Checkpoint Question (If on step with checkpoint) */}
          {currentSegment?.checkpoint && (
            <div className="rounded-xl border border-indigo-200/80 bg-indigo-50/60 p-3 text-xs">
              <div className="font-bold text-[#0B104A] mb-1.5">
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

          {/* Action Row: Repeat, Doubt, Skip */}
          <div className="flex items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => {
                if (currentSegment) {
                  void playCurrentSegmentAudio(currentSegment, preferences.teachingLanguage);
                }
              }}
              className="flex-1 rounded-lg border border-slate-200 bg-white py-1.5 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-2xs"
            >
              ↺ Repeat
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

        {/* Bottom: Multilingual Speech & Text Input Bar (Matching Image 2) */}
        <div className="mt-3 border-t border-slate-200 pt-3 flex flex-col gap-2">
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
                  }}
                  className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold transition ${
                    preferences.teachingLanguage === lng
                      ? "bg-[#0B104A] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {lng === "Hindi" ? "हिन्दी" : lng === "Tamil" ? "தமிழ்" : "EN"}
                </button>
              ))}
            </div>
          </div>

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
                    ? "bg-rose-500 text-white animate-pulse"
                    : "bg-amber-500 hover:bg-amber-600 text-white shadow-xs"
                }`}
                title={isListening ? "Listening... click to send" : "Speak your answer or doubt in English, हिन्दी, or தமிழ்"}
                aria-label="Speak doubt"
              >
                🎤
              </button>
            )}

            {/* Text input */}
            <input
              type="text"
              value={doubtInputText}
              onChange={(e) => setDoubtInputText(e.target.value)}
              disabled={doubtIsSubmitting}
              placeholder={
                preferences.teachingLanguage === "Hindi"
                  ? "सवाल पूछें (हिन्दी / English / Hinglish)..."
                  : preferences.teachingLanguage === "Tamil"
                    ? "சந்தேகத்தைக் கேளுங்கள் (தமிழ் / English / Tanglish)..."
                    : "Ask your doubt in English, हिन्दी, or தமிழ்..."
              }
              className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
            />

            {/* Send button */}
            <button
              type="submit"
              disabled={doubtIsSubmitting || !doubtInputText.trim()}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0B104A] text-white transition hover:bg-[#1D4ED8] disabled:opacity-40"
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
            <h3 className="font-display text-base font-bold text-[#0B104A]">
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
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B104A] py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#1D4ED8] transition"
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
                  {entry.role === "student" ? "Your Question" : entry.title || "Go4Guru AI Teacher"}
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
