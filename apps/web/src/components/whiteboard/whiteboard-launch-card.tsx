"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import {
  inferSubjectFromTopic,
  type SavedWhiteboardSession,
} from "@/lib/whiteboard-engine";
import { BrandName } from "@/components/brand/brand";
import {
  SAT_ACT_STARTER_TOPICS,
  SAT_ACT_SUBJECTS,
  asSatActExam,
} from "@/lib/sat-act";
import { Go4GuruMark } from "./go4guru-mark";

interface StarterChip {
  topic: string;
  subject: string;
  badge: string;
}

interface WhiteboardLaunchCardProps {
  studentName: string;
  initialTopic: string;
  starterTopics: StarterChip[];
  activeSession: SavedWhiteboardSession | null;
  recentSessions: Array<{
    id: string;
    topic: string;
    displayTitle: string;
    subject: string;
    updatedAt: string;
    completedSegments: number;
    totalSegments: number;
  }>;
  onStartTopic: (
    topic: string,
    mode: "guided_ai" | "demo_offline",
    options?: {
      targetClass?: string;
      subject?: string;
      curriculum?: string;
      difficultyLevel?: string;
      teacherPersona?: string;
    }
  ) => void;
  onResumeSaved: () => void;
  /** Shown when a lesson could not start because of credits (ADR-030). */
  creditNotice?: string | null;
  /** Track to preselect, e.g. "SAT" from /whiteboard?track=SAT (ADR-040). */
  initialTrack?: string;
  /** Subject to preselect when it belongs to the track. */
  initialSubject?: string;
}

export interface TrackOption {
  id: string;
  label: string;
  group: "Middle (6-8)" | "High (9-10)" | "Senior (11-12)" | "Competitive" | "International";
  curriculum: string;
  difficultyLevel:
    | "easy_foundational"
    | "intermediate"
    | "senior_rigor"
    | "competitive_neet"
    | "extreme_jee"
    | "college_admission_sat"
    | "college_admission_act";
  badge: string;
}

export const TARGET_TRACKS: TrackOption[] = [
  // Class 6 to 8 (Easy / Foundational)
  { id: "Class 6", label: "Class 6", group: "Middle (6-8)", curriculum: "CBSE & NCERT", difficultyLevel: "easy_foundational", badge: "Easy / Intuitive" },
  { id: "Class 7", label: "Class 7", group: "Middle (6-8)", curriculum: "CBSE & NCERT", difficultyLevel: "easy_foundational", badge: "Easy / Intuitive" },
  { id: "Class 8", label: "Class 8", group: "Middle (6-8)", curriculum: "CBSE & NCERT", difficultyLevel: "easy_foundational", badge: "Foundational" },

  // Class 9 & 10 (Secondary / Board Standard)
  { id: "Class 9", label: "Class 9", group: "High (9-10)", curriculum: "CBSE & NCERT", difficultyLevel: "intermediate", badge: "High School" },
  { id: "Class 10", label: "Class 10", group: "High (9-10)", curriculum: "CBSE & Boards", difficultyLevel: "intermediate", badge: "Board Standard" },

  // Class 11 & 12 (Senior Secondary Depth)
  { id: "Class 11", label: "Class 11", group: "Senior (11-12)", curriculum: "CBSE & State Boards", difficultyLevel: "senior_rigor", badge: "Advanced Rigor" },
  { id: "Class 12", label: "Class 12", group: "Senior (11-12)", curriculum: "CBSE & State Boards", difficultyLevel: "senior_rigor", badge: "Board Mastery" },

  // Competitive Entrance Exams (NEET, JEE)
  { id: "NEET", label: "NEET UG", group: "Competitive", curriculum: "NEET UG Medical", difficultyLevel: "competitive_neet", badge: "Medical Entrance" },
  { id: "JEE Main", label: "JEE Main", group: "Competitive", curriculum: "NTA JEE Main", difficultyLevel: "extreme_jee", badge: "Engineering Entrance" },
  { id: "JEE Advanced", label: "JEE Advanced", group: "Competitive", curriculum: "IIT JEE Advanced", difficultyLevel: "extreme_jee", badge: "Extreme IIT Rigor" },

  // US college admission tests (ADR-040)
  { id: "SAT", label: "SAT", group: "International", curriculum: "Digital SAT · College Board", difficultyLevel: "college_admission_sat", badge: "College Admission" },
  { id: "ACT", label: "ACT", group: "International", curriculum: "ACT · English, Math, Reading, Science", difficultyLevel: "college_admission_act", badge: "College Admission" },
];

const SUBJECTS = ["Physics", "Mathematics", "Chemistry", "Biology"];

/** Subjects offered for a track: SAT/ACT sections, otherwise the science subjects. */
export function subjectsForTrack(trackId: string): readonly string[] {
  const exam = asSatActExam(trackId);
  return exam ? SAT_ACT_SUBJECTS[exam] : SUBJECTS;
}

export function WhiteboardLaunchCard({
  studentName,
  initialTopic,
  starterTopics,
  activeSession,
  recentSessions,
  onStartTopic,
  onResumeSaved,
  creditNotice = null,
  initialTrack,
  initialSubject,
}: WhiteboardLaunchCardProps) {
  const startTrack = TARGET_TRACKS.some((t) => t.id === initialTrack) ? initialTrack! : "Class 10";
  const startSubjects = subjectsForTrack(startTrack);
  const [topicInput, setTopicInput] = useState(initialTopic);
  const [selectedTrack, setSelectedTrack] = useState(startTrack);
  const [selectedSubject, setSelectedSubject] = useState(
    initialSubject && startSubjects.includes(initialSubject) ? initialSubject : startSubjects[0]
  );
  const [selectedTeacher, setSelectedTeacher] = useState("Nilaa AI");
  const [validationError, setValidationError] = useState<string | null>(null);

  const firstName = studentName.trim().split(/\s+/)[0] || "Learner";
  const activeTrackObj = TARGET_TRACKS.find((t) => t.id === selectedTrack) || TARGET_TRACKS[4];
  const satActExam = asSatActExam(selectedTrack);
  const trackSubjects = subjectsForTrack(selectedTrack);
  const visibleStarters = satActExam ? SAT_ACT_STARTER_TOPICS[satActExam] : starterTopics;

  function chooseTrack(trackId: string) {
    setSelectedTrack(trackId);
    const subjects = subjectsForTrack(trackId);
    if (!subjects.includes(selectedSubject)) setSelectedSubject(subjects[0]);
  }

  /** Subject guessed from the topic, kept only when the track offers it (SAT/ACT sections). */
  function subjectFor(topic: string, fallback: string): string {
    const inferred = inferSubjectFromTopic(topic, fallback);
    return trackSubjects.includes(inferred) ? inferred : fallback;
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = topicInput.trim();
    if (!cleaned) {
      setValidationError("Type a topic or choose one of the suggestions below.");
      return;
    }
    setValidationError(null);
    const inferred = subjectFor(cleaned, selectedSubject);
    const track = TARGET_TRACKS.find((t) => t.id === selectedTrack) || TARGET_TRACKS[4];
    onStartTopic(cleaned, "guided_ai", {
      targetClass: track.label,
      curriculum: track.curriculum,
      difficultyLevel: track.difficultyLevel,
      subject: inferred,
      teacherPersona: selectedTeacher,
    });
  }

  function handleSelectChip(topic: string, subject: string) {
    setTopicInput(topic);
    setSelectedSubject(subject);
    setValidationError(null);
    const track = TARGET_TRACKS.find((t) => t.id === selectedTrack) || TARGET_TRACKS[4];
    onStartTopic(topic, "guided_ai", {
      targetClass: track.label,
      curriculum: track.curriculum,
      difficultyLevel: track.difficultyLevel,
      subject,
      teacherPersona: selectedTeacher,
    });
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-[#FDFBF7] px-4 py-16 [background-image:radial-gradient(#D6D3CD_1.35px,transparent_1.35px)] [background-size:24px_24px]">
      {/* Top Header Link */}
      <div className="fixed left-4 top-4 z-20 sm:left-6 sm:top-5">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2.5 rounded-full border border-slate-200/90 bg-white/95 px-4 py-2 text-sm font-semibold text-[#0A48CD] shadow-[0_8px_24px_-10px_rgba(10,72,205,0.18)] backdrop-blur transition hover:border-[#1D4ED8]/40 hover:bg-white"
        >
          <svg className="h-4 w-4 text-slate-500" viewBox="0 0 20 20" fill="none">
            <path d="M12.5 5L7.5 10L12.5 15" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <Go4GuruMark className="h-6 w-6" />
          <span>Nilaa AI Teacher Classroom</span>
        </Link>
      </div>

      {/* Main launch card */}
      <main className="w-full max-w-[580px]">
        <section
          aria-labelledby="wb-launch-heading"
          className="rounded-3xl border border-slate-200/90 bg-white/95 p-7 shadow-[0_20px_50px_-18px_rgba(10,72,205,0.16)] backdrop-blur sm:p-9"
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Go4GuruMark className="h-10 w-10" />
              <div>
                <BrandName className="text-lg" />
              </div>
            </div>
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200">
              Classes 6-12 · NEET · JEE · SAT · ACT
            </span>
          </div>

          <h1
            id="wb-launch-heading"
            className="font-display text-2xl font-bold tracking-tight text-[#0A48CD] sm:text-[27px]"
          >
            What shall we master today, {firstName}?
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your realistic AI Avatar teacher writes notes, sketches diagrams, derives formulas on the whiteboard, and explains in natural voice.
          </p>

          {creditNotice ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900"
            >
              <p>{creditNotice}</p>
              <a
                href="/credits"
                className="mt-1 inline-block font-semibold text-rose-700 underline underline-offset-2"
              >
                Get more credits
              </a>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">
              A full 30-minute lesson uses up to 150 credits (30 per step). Replaying a step is
              free. <a href="/credits" className="font-semibold text-indigo-700 underline-offset-2 hover:underline">See your credits</a>
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {/* Exam / Curriculum Track Selector */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Target Curriculum &amp; Class:
                </label>
                <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                  {activeTrackObj.badge} ({activeTrackObj.curriculum})
                </span>
              </div>

              {/* Grouped Class & Exam Chips */}
              <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-2.5">
                {/* Middle School (6-8) */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 w-16">
                    Middle:
                  </span>
                  {TARGET_TRACKS.filter((t) => t.group === "Middle (6-8)").map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => chooseTrack(track.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        selectedTrack === track.id
                          ? "bg-[#1565E8] text-white shadow-sm ring-1 ring-[#1565E8]"
                          : "bg-white text-slate-700 hover:bg-slate-200 border border-slate-200/80"
                      }`}
                    >
                      {track.label}
                    </button>
                  ))}
                </div>

                {/* High School (9-10) */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 w-16">
                    Secondary:
                  </span>
                  {TARGET_TRACKS.filter((t) => t.group === "High (9-10)").map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => chooseTrack(track.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        selectedTrack === track.id
                          ? "bg-[#1565E8] text-white shadow-sm ring-1 ring-[#1565E8]"
                          : "bg-white text-slate-700 hover:bg-slate-200 border border-slate-200/80"
                      }`}
                    >
                      {track.label}
                    </button>
                  ))}
                </div>

                {/* Senior Secondary (11-12) */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 w-16">
                    Senior:
                  </span>
                  {TARGET_TRACKS.filter((t) => t.group === "Senior (11-12)").map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => chooseTrack(track.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        selectedTrack === track.id
                          ? "bg-[#1565E8] text-white shadow-sm ring-1 ring-[#1565E8]"
                          : "bg-white text-slate-700 hover:bg-slate-200 border border-slate-200/80"
                      }`}
                    >
                      {track.label}
                    </button>
                  ))}
                </div>

                {/* Competitive Entrance (NEET, JEE Main, JEE Advanced) */}
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5 border-t border-slate-200/60">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 w-16">
                    Entrance:
                  </span>
                  {TARGET_TRACKS.filter((t) => t.group === "Competitive").map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => chooseTrack(track.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        selectedTrack === track.id
                          ? "bg-[#C2410C] text-white shadow-sm ring-1 ring-[#C2410C]"
                          : "bg-amber-50/80 text-amber-900 hover:bg-amber-100 border border-amber-200"
                      }`}
                    >
                      {track.label}
                    </button>
                  ))}
                </div>

                {/* US college admission tests (SAT, ACT) */}
                <div className="flex items-center gap-1.5 flex-wrap pt-0.5 border-t border-slate-200/60">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-violet-700 w-16">
                    SAT/ACT:
                  </span>
                  {TARGET_TRACKS.filter((t) => t.group === "International").map((track) => (
                    <button
                      key={track.id}
                      type="button"
                      aria-pressed={selectedTrack === track.id}
                      onClick={() => chooseTrack(track.id)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        selectedTrack === track.id
                          ? "bg-violet-700 text-white shadow-sm ring-1 ring-violet-700"
                          : "bg-violet-50/80 text-violet-900 hover:bg-violet-100 border border-violet-200"
                      }`}
                    >
                      {track.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Subject (lessons are taught in English, ADR-038) */}
            <div>
              <div>
                <label htmlFor="wb-subject" className="text-xs font-bold text-slate-700 block mb-1">
                  {satActExam ? `${satActExam} section:` : "Subject:"}
                </label>
                <select
                  id="wb-subject"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 focus:border-[#1D4ED8] focus:outline-none"
                >
                  {trackSubjects.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

            </div>

            {/* AI Teacher Persona */}
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                AI Teacher:
              </label>
              <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50/80 via-blue-50/60 to-purple-50/40 p-3 shadow-xs">
                <div className="flex items-center gap-3">
                  <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-indigo-400 bg-slate-900 shadow-md">
                    <img
                      src="/avatars/nilaa-ai-portrait.jpg"
                      alt="Nilaa AI"
                      className="h-full w-full object-cover"
                    />
                    <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-white bg-emerald-500" title="Active" />
                  </div>
                  <div className="flex-1">
                    <span className="text-sm font-bold text-[#0A48CD]">Nilaa AI</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Topic Input Box */}
            <div>
              <label htmlFor="topic-input" className="text-xs font-bold text-slate-700 block mb-1">
                Enter Chapter or Topic:
              </label>
              <div className="relative flex items-center">
                <input
                  id="topic-input"
                  type="text"
                  value={topicInput}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTopicInput(val);
                    if (validationError) setValidationError(null);
                    if (val.trim()) {
                      const inferred = inferSubjectFromTopic(val);
                      if (inferred && trackSubjects.includes(inferred)) {
                        setSelectedSubject(inferred);
                      }
                    }
                  }}
                  placeholder={
                    satActExam === "SAT"
                      ? "e.g. Systems of equations, Words in context, Transitions..."
                      : satActExam === "ACT"
                        ? "e.g. Comma rules, Trigonometry, Reading data tables..."
                        : "e.g. Laws of Motion, Photosynthesis, Quadratic Equations..."
                  }
                  className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-900 shadow-inner placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>
              {validationError && (
                <p className="mt-1.5 text-xs text-rose-600 font-medium">{validationError}</p>
              )}
            </div>

            <button
              type="submit"
              className="w-full rounded-2xl bg-[#1565E8] py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#1D4ED8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1565E8]"
            >
              Start Interactive Lesson →
            </button>
          </form>

          {/* Quick Starter Topics */}
          <div className="mt-6 border-t border-slate-100 pt-5">
            <div className="text-xs font-bold text-slate-600 mb-2.5">
              {satActExam ? `Popular ${satActExam} Topics:` : "Popular CBSE, NEET & JEE Topics:"}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {visibleStarters.slice(0, 6).map((chip) => (
                <button
                  key={chip.topic}
                  type="button"
                  onClick={() => handleSelectChip(chip.topic, chip.subject)}
                  className="rounded-full border border-slate-200 bg-slate-50/80 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-[#1D4ED8] hover:bg-white"
                >
                  <span>{chip.topic}</span>
                  <span className="ml-1 text-[10px] text-slate-400">({chip.subject})</span>
                </button>
              ))}
            </div>
          </div>

          {/* Resume active session if exists */}
          {activeSession && (
            <div className="mt-6 rounded-2xl border border-amber-200/80 bg-amber-50/70 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <div className="text-xs font-bold text-amber-900">
                    Resume Previous Lesson: {activeSession.displayTitle}
                  </div>
                  <div className="text-[11px] text-amber-700">
                    {activeSession.isPaused ? "⏸ Paused at " : ""}Step {activeSession.currentSegmentIndex + 1} · {activeSession.subject}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onResumeSaved}
                  className="rounded-xl bg-amber-800 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-amber-900"
                >
                  Resume
                </button>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
