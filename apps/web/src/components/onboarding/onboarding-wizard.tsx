"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useAuth } from "@/lib/auth-context";
import { getDefaultRedirectForRole } from "@/lib/auth-helpers";
import {
  BOARD_OPTIONS,
  EXAM_OPTIONS,
  getSubjectsForGrade,
  GRADE_GROUPS,
  LANGUAGE_OPTIONS,
  type OnboardingProfileRecord,
  promotePrimaryLanguage,
  RELATIONSHIP_OPTIONS,
  toggleLanguageSelection,
  validateCityName,
  validateEmailAddress,
  validateLettersOnlyName,
  validateSchoolName,
} from "@/lib/onboarding-logic";
import { InteractiveLabPreview } from "./interactive-lab-preview";

const TOTAL_STEPS = 7;

export function OnboardingWizard() {
  const router = useRouter();
  const { user, token, initializing, clearSession } = useAuth();

  const [step, setStep] = useState(1);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Step 1: Guardian / Family setup
  const [guardianName, setGuardianName] = useState("");
  const [guardianNameTouched, setGuardianNameTouched] = useState(false);
  const [guardianEmail, setGuardianEmail] = useState("");
  const [guardianEmailTouched, setGuardianEmailTouched] = useState(false);
  const [guardianRelationship, setGuardianRelationship] = useState<string>("Parent");
  const [guardianConsent, setGuardianConsent] = useState(true);
  const [step1Error, setStep1Error] = useState<string | null>(null);

  // Step 2: Grade
  const [gradeLabel, setGradeLabel] = useState("Class 8");

  // Step 3: Board
  const [board, setBoard] = useState("CBSE");

  // Step 4: Exams
  const [exams, setExams] = useState<string[]>([]);

  // Step 5: Subjects
  const [subjects, setSubjects] = useState<string[]>(["Mathematics", "Science"]);

  // Step 6: School & City
  const [schoolName, setSchoolName] = useState("");
  const [city, setCity] = useState("");
  const [step6Error, setStep6Error] = useState<string | null>(null);

  // Step 7: Languages
  const [languages, setLanguages] = useState<string[]>(["en"]);

  const availableSubjects = useMemo(
    () => getSubjectsForGrade(gradeLabel),
    [gradeLabel]
  );

  // Load any previously saved onboarding profile
  useEffect(() => {
    if (initializing) return;
    if (!token || !user) {
      router.replace("/login?next=/onboarding");
      return;
    }

    let active = true;
    async function loadExisting() {
      setLoadingProfile(true);
      try {
        const res = await fetch("/api/onboarding", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as {
          completed?: boolean;
          profile?: OnboardingProfileRecord | null;
        };
        if (!active) return;

        if (data.profile) {
          setGuardianName(data.profile.guardianName);
          setGuardianEmail(data.profile.guardianEmail);
          setGuardianRelationship(data.profile.guardianRelationship);
          setGuardianConsent(data.profile.guardianConsent);
          setGradeLabel(data.profile.gradeLabel);
          setBoard(data.profile.board);
          setExams(data.profile.exams);
          setSubjects(data.profile.subjects);
          setSchoolName(data.profile.schoolName);
          setCity(data.profile.city);
          setLanguages(
            data.profile.languages.length > 0 ? data.profile.languages : ["en"]
          );
        } else if (user) {
          // Pre-fill only if the user's display name passes letters-only validation
          const nameCheck = validateLettersOnlyName(user.display_name);
          if (nameCheck.valid) {
            setGuardianName(nameCheck.normalized);
          }
          if (user.email) {
            setGuardianEmail(user.email);
          }
        }
      } catch {
        // Non-blocking: user can still complete fresh onboarding
      } finally {
        if (active) setLoadingProfile(false);
      }
    }

    void loadExisting();
    return () => {
      active = false;
    };
  }, [initializing, token, user, router]);

  // Keep subjects aligned when grade tier changes
  function handleGradeChange(nextGrade: string) {
    setGradeLabel(nextGrade);
    const nextAllowed = getSubjectsForGrade(nextGrade);
    const retained = subjects.filter((s) => nextAllowed.includes(s));
    setSubjects(retained.length > 0 ? retained : nextAllowed.slice(0, 2));
  }

  const nameValidation = useMemo(
    () => validateLettersOnlyName(guardianName),
    [guardianName]
  );
  const emailValidation = useMemo(
    () => validateEmailAddress(guardianEmail),
    [guardianEmail]
  );

  function handleStep1Continue(e: FormEvent) {
    e.preventDefault();
    setGuardianNameTouched(true);
    setGuardianEmailTouched(true);
    setStep1Error(null);

    if (!nameValidation.valid) {
      setStep1Error(nameValidation.message);
      return;
    }
    if (!emailValidation.valid) {
      setStep1Error(emailValidation.message);
      return;
    }
    if (!guardianConsent) {
      setStep1Error(
        "Please confirm parent or guardian consent before continuing."
      );
      return;
    }
    setGuardianName(nameValidation.normalized);
    setGuardianEmail(emailValidation.normalized);
    setStep(2);
  }

  function handleToggleExam(examId: string) {
    if (examId === "School Exams Only") {
      setExams((prev) =>
        prev.includes("School Exams Only") ? [] : ["School Exams Only"]
      );
      return;
    }
    setExams((prev) => {
      const cleaned = prev.filter((item) => item !== "School Exams Only");
      return cleaned.includes(examId)
        ? cleaned.filter((item) => item !== examId)
        : [...cleaned, examId];
    });
  }

  function handleToggleSubject(subject: string) {
    setSubjects((prev) =>
      prev.includes(subject)
        ? prev.filter((s) => s !== subject)
        : [...prev, subject]
    );
  }

  function handleStep6Continue(e: FormEvent) {
    e.preventDefault();
    setStep6Error(null);
    const schoolCheck = validateSchoolName(schoolName);
    if (!schoolCheck.valid) {
      setStep6Error(schoolCheck.message);
      return;
    }
    const cityCheck = validateCityName(city);
    if (!cityCheck.valid) {
      setStep6Error(cityCheck.message);
      return;
    }
    setSchoolName(schoolCheck.normalized);
    setCity(cityCheck.normalized);
    setStep(7);
  }

  async function handleFinish() {
    setSaving(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          guardianName: nameValidation.normalized || guardianName.trim(),
          guardianEmail: emailValidation.normalized || guardianEmail.trim(),
          guardianRelationship,
          guardianConsent,
          gradeLabel,
          board,
          exams,
          subjects,
          schoolName: schoolName.trim(),
          city: city.trim(),
          languages,
          primaryLanguage: languages[0] ?? "en",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        field?: string;
      };
      if (!res.ok || !data.ok) {
        setSubmitError(data.error || "Unable to save your learning setup.");
        if (data.field === "guardianName" || data.field === "guardianEmail") {
          setStep(1);
          setStep1Error(data.error || null);
        } else if (data.field === "schoolName" || data.field === "city") {
          setStep(6);
          setStep6Error(data.error || null);
        }
        return;
      }

      const dest = user ? getDefaultRedirectForRole(user.roles) : "/dashboard";
      router.push(dest);
    } catch {
      setSubmitError("Network error while saving your profile. Please retry.");
    } finally {
      setSaving(false);
    }
  }

  const progressPct = Math.round((step / TOTAL_STEPS) * 100);

  if (initializing || loadingProfile) {
    return (
      <main
        id="main-content"
        className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4"
      >
        <div className="text-center">
          <p className="font-display text-xl font-bold text-[#0B104A]">
            Preparing your Go4Guru setup...
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Loading your learning profile and interactive whiteboard.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main
      id="main-content"
      className="grid min-h-screen grid-cols-1 bg-white lg:grid-cols-12"
    >
      {/* Left Interactive Form Column */}
      <section className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:col-span-5 lg:px-14 lg:py-10">
        <div className="mx-auto w-full max-w-md">
          {/* Header: Brand + Quiet Sign Out */}
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#0B104A]"
            >
              <img
                src="/assets/aistudio/image_2e20d262.png"
                alt="Go4Guru"
                referrerPolicy="no-referrer"
                className="h-7 w-16 rounded bg-[#090B46] object-cover object-center"
              />
              <span className="font-display">Go4Guru</span>
            </Link>

            <button
              type="button"
              onClick={async () => {
                await clearSession();
                router.push("/login");
              }}
              className="text-xs font-medium text-slate-500 underline-offset-4 hover:text-[#0B104A] hover:underline"
            >
              Sign out
            </button>
          </div>

          {/* Progress Bar + Step Counter */}
          <div className="mt-8 flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => (step > 1 ? setStep(step - 1) : router.push("/"))}
              aria-label={step > 1 ? "Previous step" : "Return to home"}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:border-[#0B104A] hover:text-[#0B104A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M10 3.5L5.5 8L10 12.5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>

            <div
              className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-200"
              role="progressbar"
              aria-valuenow={step}
              aria-valuemin={1}
              aria-valuemax={TOTAL_STEPS}
              aria-label={`Onboarding step ${step} of ${TOTAL_STEPS}`}
            >
              <div
                className="h-full rounded-full bg-[#1D4ED8] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            <span className="shrink-0 font-mono text-xs font-medium text-slate-500 tabular-nums">
              {step} of {TOTAL_STEPS}
            </span>
          </div>

          {submitError ? (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
            >
              {submitError}
            </div>
          ) : null}

          {/* STEP 1: Guardian & Family Safety */}
          {step === 1 ? (
            <form onSubmit={handleStep1Continue} className="mt-8 space-y-5" noValidate>
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-[#0B104A]">
                  A safe start, together.
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  Have a parent or guardian confirm these details so we can
                  personalize your Go4Guru study workspace safely.
                </p>
              </div>

              <div>
                <label
                  htmlFor="onb-guardian-name"
                  className="block text-sm font-semibold text-[#0B104A]"
                >
                  Parent or guardian&apos;s name
                </label>
                <input
                  id="onb-guardian-name"
                  type="text"
                  autoComplete="name"
                  value={guardianName}
                  onChange={(e) => {
                    setGuardianName(e.target.value);
                    setGuardianNameTouched(true);
                    if (step1Error) setStep1Error(null);
                  }}
                  onBlur={() => setGuardianNameTouched(true)}
                  placeholder="e.g. Rajesh Gupta"
                  aria-invalid={
                    guardianNameTouched && !nameValidation.valid ? "true" : "false"
                  }
                  aria-describedby="onb-guardian-name-hint"
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 transition focus:outline-none focus:ring-2 ${
                    guardianNameTouched && !nameValidation.valid
                      ? "border-red-500 bg-red-50/40 focus:border-red-600 focus:ring-red-200"
                      : guardianNameTouched && nameValidation.valid
                        ? "border-emerald-500 bg-white focus:border-emerald-600 focus:ring-emerald-100"
                        : "border-slate-300 bg-white focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/15"
                  }`}
                />
                {guardianNameTouched && !nameValidation.valid ? (
                  <p
                    id="onb-guardian-name-hint"
                    role="alert"
                    className="mt-1.5 text-xs font-medium text-red-700"
                  >
                    {nameValidation.message}
                  </p>
                ) : (
                  <p
                    id="onb-guardian-name-hint"
                    className="mt-1.5 text-xs text-slate-500"
                  >
                    Letters and spaces only — no numbers or special characters.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="onb-guardian-email"
                  className="block text-sm font-semibold text-[#0B104A]"
                >
                  Parent or guardian&apos;s email
                </label>
                <input
                  id="onb-guardian-email"
                  type="email"
                  autoComplete="email"
                  value={guardianEmail}
                  onChange={(e) => {
                    setGuardianEmail(e.target.value);
                    setGuardianEmailTouched(true);
                    if (step1Error) setStep1Error(null);
                  }}
                  onBlur={() => setGuardianEmailTouched(true)}
                  placeholder="parent@example.com"
                  aria-invalid={
                    guardianEmailTouched && !emailValidation.valid
                      ? "true"
                      : "false"
                  }
                  className={`mt-1.5 w-full rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 transition focus:outline-none focus:ring-2 ${
                    guardianEmailTouched && !emailValidation.valid
                      ? "border-red-500 bg-red-50/40 focus:border-red-600 focus:ring-red-200"
                      : "border-slate-300 bg-white focus:border-[#1D4ED8] focus:ring-[#1D4ED8]/15"
                  }`}
                />
                {guardianEmailTouched && !emailValidation.valid ? (
                  <p role="alert" className="mt-1.5 text-xs font-medium text-red-700">
                    {emailValidation.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label
                  htmlFor="onb-relationship"
                  className="block text-sm font-semibold text-[#0B104A]"
                >
                  Relationship to the learner
                </label>
                <select
                  id="onb-relationship"
                  value={guardianRelationship}
                  onChange={(e) => setGuardianRelationship(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                >
                  {RELATIONSHIP_OPTIONS.map((rel) => (
                    <option key={rel} value={rel}>
                      {rel}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs leading-relaxed text-slate-700">
                <input
                  type="checkbox"
                  checked={guardianConsent}
                  onChange={(e) => setGuardianConsent(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-[#0B104A] focus:ring-[#1D4ED8]"
                />
                <span>
                  I am the learner&apos;s parent, legal guardian, or an adult
                  learner (18+). I agree to Go4Guru&apos;s Terms, Privacy
                  Policy, and Child Safety Policy.
                </span>
              </label>

              {step1Error ? (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {step1Error}
                </p>
              ) : null}

              <button
                type="submit"
                className="w-full rounded-xl bg-[#0B104A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#17217A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
              >
                Continue together
              </button>
            </form>
          ) : null}

          {/* STEP 2: Grade / Class */}
          {step === 2 ? (
            <div className="mt-8 space-y-6">
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-[#0B104A]">
                  Which class are you in?
                </h1>
                <p className="mt-2 text-sm text-slate-600">
                  Go4Guru tailors live whiteboard lessons, practice problems,
                  and examples to your grade level.
                </p>
              </div>

              <div className="space-y-4">
                {GRADE_GROUPS.map((group) => (
                  <div key={group.stage}>
                    <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500">
                      {group.stage}
                    </p>
                    <div className="grid grid-cols-3 gap-2.5">
                      {group.grades.map((grade) => {
                        const selected = gradeLabel === grade;
                        return (
                          <button
                            key={grade}
                            type="button"
                            onClick={() => handleGradeChange(grade)}
                            aria-pressed={selected}
                            className={`rounded-xl border px-3 py-3 text-sm font-semibold transition ${
                              selected
                                ? "border-[#1D4ED8] bg-[#EEF3FF] text-[#0B104A] ring-1 ring-[#1D4ED8]"
                                : "border-slate-200 bg-white text-slate-800 hover:border-slate-300 hover:bg-slate-50"
                            }`}
                          >
                            {grade}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setStep(3)}
                className="w-full rounded-xl bg-[#0B104A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#17217A]"
              >
                Continue with {gradeLabel}
              </button>
            </div>
          ) : null}

          {/* STEP 3: Board / Curriculum */}
          {step === 3 ? (
            <div className="mt-8 space-y-6">
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-[#0B104A]">
                  Which board do you study?
                </h1>
                <p className="mt-2 text-sm text-slate-600">
                  Pick your school curriculum across India or the United States.
                </p>
              </div>

              <div className="space-y-2.5">
                {BOARD_OPTIONS.map((opt) => {
                  const selected = board === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBoard(opt.id)}
                      aria-pressed={selected}
                      className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left transition ${
                        selected
                          ? "border-[#1D4ED8] bg-[#EEF3FF] ring-1 ring-[#1D4ED8]"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#0B104A]">
                          {opt.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {opt.subtitle}
                        </p>
                      </div>
                      {selected ? (
                        <span className="text-xs font-semibold text-[#1D4ED8]">
                          Selected
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setStep(4)}
                className="w-full rounded-xl bg-[#0B104A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#17217A]"
              >
                Continue with {board}
              </button>
            </div>
          ) : null}

          {/* STEP 4: Competitive Exams */}
          {step === 4 ? (
            <div className="mt-8 space-y-5">
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-[#0B104A]">
                  Preparing for a competitive exam?
                </h1>
                <p className="mt-2 text-sm text-slate-600">
                  Optional. Pick any entrance tracks you are aiming for and
                  Go4Guru adds targeted mock tests and practice drills.
                </p>
              </div>

              <div className="space-y-2.5">
                {EXAM_OPTIONS.map((opt) => {
                  const selected = exams.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleToggleExam(opt.id)}
                      aria-pressed={selected}
                      className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition ${
                        selected
                          ? "border-[#1D4ED8] bg-[#EEF3FF] ring-1 ring-[#1D4ED8]"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#0B104A]">
                          {opt.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {opt.subtitle}
                        </p>
                      </div>
                      {selected ? (
                        <span className="text-xs font-semibold text-[#1D4ED8]">
                          Added
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(5)}
                  className="w-full rounded-xl bg-[#0B104A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#17217A]"
                >
                  Continue
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExams([]);
                    setStep(5);
                  }}
                  className="w-full py-2 text-center text-xs font-medium text-slate-500 hover:text-[#0B104A]"
                >
                  Skip for now
                </button>
              </div>
            </div>
          ) : null}

          {/* STEP 5: Focus Subjects */}
          {step === 5 ? (
            <div className="mt-8 space-y-6">
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-[#0B104A]">
                  Which subjects do you want help with?
                </h1>
                <p className="mt-2 text-sm text-slate-600">
                  Pick one or more for {gradeLabel}. Go4Guru builds lessons,
                  drills, and revision reminders around your choices.
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {availableSubjects.map((subject) => {
                  const selected = subjects.includes(subject);
                  return (
                    <button
                      key={subject}
                      type="button"
                      onClick={() => handleToggleSubject(subject)}
                      aria-pressed={selected}
                      className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                        selected
                          ? "border-[#1D4ED8] bg-[#EEF3FF] text-[#0B104A] ring-1 ring-[#1D4ED8]"
                          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {subject}
                    </button>
                  );
                })}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() =>
                    setSubjects(
                      subjects.length === availableSubjects.length
                        ? [availableSubjects[0]]
                        : [...availableSubjects]
                    )
                  }
                  className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  {subjects.length === availableSubjects.length
                    ? "Keep only first subject"
                    : "Select all of them"}
                </button>
              </div>

              <button
                type="button"
                disabled={subjects.length === 0}
                onClick={() => setStep(6)}
                className="w-full rounded-xl bg-[#0B104A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#17217A] disabled:opacity-50"
              >
                Continue ({subjects.length} selected)
              </button>
            </div>
          ) : null}

          {/* STEP 6: School & City */}
          {step === 6 ? (
            <form onSubmit={handleStep6Continue} className="mt-8 space-y-5" noValidate>
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-[#0B104A]">
                  Where do you learn?
                </h1>
                <p className="mt-2 text-sm text-slate-600">
                  Tell us your school name and city. If you learn independently
                  at home, click &ldquo;Use Homeschool&rdquo;.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="onb-school"
                    className="block text-sm font-semibold text-[#0B104A]"
                  >
                    School name
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setSchoolName("Homeschool");
                      setStep6Error(null);
                    }}
                    className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Use Homeschool
                  </button>
                </div>
                <input
                  id="onb-school"
                  type="text"
                  value={schoolName}
                  onChange={(e) => {
                    setSchoolName(e.target.value);
                    if (step6Error) setStep6Error(null);
                  }}
                  placeholder="e.g. Delhi Public School, Oakridge High, or Homeschool"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="onb-city"
                  className="block text-sm font-semibold text-[#0B104A]"
                >
                  City
                </label>
                <input
                  id="onb-city"
                  type="text"
                  value={city}
                  onChange={(e) => {
                    setCity(e.target.value);
                    if (step6Error) setStep6Error(null);
                  }}
                  placeholder="e.g. Bengaluru, Mumbai, Austin, Edison"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/15"
                />
              </div>

              {step6Error ? (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {step6Error}
                </p>
              ) : null}

              <button
                type="submit"
                className="w-full rounded-xl bg-[#0B104A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#17217A]"
              >
                Continue
              </button>
            </form>
          ) : null}

          {/* STEP 7: Learning Languages */}
          {step === 7 ? (
            <div className="mt-8 space-y-5">
              <div>
                <h1 className="font-display text-3xl font-bold tracking-tight text-[#0B104A]">
                  Which languages should Go4Guru teach in?
                </h1>
                <p className="mt-2 text-sm text-slate-600">
                  Pick one or more. Your first choice becomes your primary tutor
                  voice and whiteboard language. Last step, then you&apos;re in.
                </p>
              </div>

              <div className="space-y-2.5">
                {LANGUAGE_OPTIONS.map((lang) => {
                  const selected = languages.includes(lang.code);
                  const isPrimary = languages[0] === lang.code;
                  return (
                    <div
                      key={lang.code}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 transition ${
                        selected
                          ? "border-[#1D4ED8] bg-[#EEF3FF] ring-1 ring-[#1D4ED8]"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setLanguages((prev) =>
                            toggleLanguageSelection(prev, lang.code)
                          )
                        }
                        aria-pressed={selected}
                        className="flex flex-1 items-start gap-2.5 text-left"
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] font-bold ${
                            selected
                              ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                              : "border-slate-300 bg-white text-transparent"
                          }`}
                        >
                          ✓
                        </span>
                        <span>
                          <span className="block text-sm font-semibold text-[#0B104A]">
                            {lang.title}
                          </span>
                          <span className="mt-0.5 block text-xs text-slate-600">
                            {lang.subtitle}
                          </span>
                        </span>
                      </button>

                      {isPrimary ? (
                        <span className="shrink-0 text-xs font-semibold text-[#1D4ED8]">
                          Primary
                        </span>
                      ) : selected ? (
                        <button
                          type="button"
                          onClick={() =>
                            setLanguages((prev) =>
                              promotePrimaryLanguage(prev, lang.code)
                            )
                          }
                          className="shrink-0 text-xs font-medium text-slate-600 underline hover:text-[#0B104A]"
                        >
                          Make primary
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={saving}
                onClick={() => void handleFinish()}
                className="w-full rounded-xl bg-[#0B104A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#17217A] disabled:opacity-60"
              >
                {saving ? "Saving your workspace..." : "Finish & Open Go4Guru"}
              </button>
            </div>
          ) : null}
        </div>

        {/* Quiet Legal Footer */}
        <p className="mx-auto mt-10 max-w-md text-center text-xs text-slate-500">
          Go4Guru by GO4GURU Inc. (USA &amp; India) ·{" "}
          <Link href="/account" className="underline hover:text-[#0B104A]">
            Account &amp; Privacy
          </Link>
        </p>
      </section>

      {/* Right Interactive Whiteboard Column */}
      <div className="lg:col-span-7">
        <InteractiveLabPreview
          gradeLabel={gradeLabel}
          board={board}
          exams={exams}
          subjects={subjects}
          schoolName={schoolName}
          city={city}
          languages={languages}
        />
      </div>
    </main>
  );
}
