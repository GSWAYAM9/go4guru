/**
 * Content for the public home page.
 *
 * All wording here is written for Go4Guru. Do not copy or closely paraphrase another
 * company's website copy, section order or demo examples (ADR-026). Coverage figures must
 * match the seeded curriculum and question pack; update them when those change.
 */

export type PricingCurrency = "USD" | "INR";
export type BillingCycle = "monthly" | "yearly";

export interface PricingTier {
  id: string;
  name: string;
  tagline: string;
  monthlyUsd: number;
  yearlyMonthlyUsd: number;
  monthlyInr: number;
  yearlyMonthlyInr: number;
  tutoringSummary: string;
  cadenceNote: string;
  highlighted?: boolean;
  ctaHref: string;
}

export interface CoverageRow {
  subject: string;
  classes: string;
  chapters: number;
}

export interface ToolCard {
  id: string;
  title: string;
  body: string;
  href: string;
  linkLabel: string;
}

export interface ProgressStage {
  id: string;
  title: string;
  body: string;
}

export interface ExamTrack {
  id: string;
  title: string;
  papers: string;
  focus: string;
  href: string;
}

export interface AudienceColumn {
  id: string;
  title: string;
  points: readonly string[];
  href: string;
  linkLabel: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

/** Chapters per subject in the seeded NCERT-aligned curriculum (315 in total). */
export const COVERAGE: readonly CoverageRow[] = [
  { subject: "Mathematics", classes: "6–12", chapters: 94 },
  { subject: "Science", classes: "6–10", chapters: 63 },
  { subject: "Social Science", classes: "6–10", chapters: 79 },
  { subject: "Physics", classes: "11–12", chapters: 28 },
  { subject: "Chemistry", classes: "11–12", chapters: 19 },
  { subject: "Biology", classes: "11–12", chapters: 32 },
] as const;

export const TOTAL_CHAPTERS = COVERAGE.reduce((sum, row) => sum + row.chapters, 0);

/** Auto-marked practice questions seeded at deploy (question pack, ADR-023/024). */
export const PRACTICE_QUESTION_COUNT = 32691;

export const TOOL_CARDS: readonly ToolCard[] = [
  {
    id: "practice",
    title: "Chapter practice",
    body: "Pick a class, subject and chapter and answer questions that are marked the moment you submit, with a worked solution after each one.",
    href: "/practice",
    linkLabel: "Start practising",
  },
  {
    id: "bank",
    title: "Question bank",
    body: "Search NCERT-aligned questions by chapter and difficulty. Previous-year questions are shown only when the paper and year have been verified.",
    href: "/pyq",
    linkLabel: "Search the bank",
  },
  {
    id: "homework",
    title: "Homework help",
    body: "Upload a photo of your working. Go4Guru points to the step that went wrong and offers hints one at a time instead of the final answer.",
    href: "/homework",
    linkLabel: "Get homework help",
  },
  {
    id: "tutor",
    title: "AI tutor",
    body: "Ask about any topic in your syllabus and get an explanation grounded in the chapter, with maths and units checked by a calculator, not guessed.",
    href: "/tutor",
    linkLabel: "Ask the tutor",
  },
  {
    id: "tests",
    title: "Timed tests",
    body: "Sit chapter tests and full mock papers with a server-side timer, negative marking where the exam uses it, and a score breakdown by topic.",
    href: "/exams",
    linkLabel: "See exam tracks",
  },
  {
    id: "revision",
    title: "Revision cards",
    body: "Questions you get wrong become flashcards automatically and are scheduled for review, so weak chapters get attention first.",
    href: "/revision",
    linkLabel: "Open revision",
  },
] as const;

export const PROGRESS_STAGES: readonly ProgressStage[] = [
  {
    id: "answer",
    title: "You answer",
    body: "Every practice and test answer is recorded against its chapter.",
  },
  {
    id: "score",
    title: "Chapter score updates",
    body: "Accuracy, difficulty, hints used and recent trend combine into a mastery score.",
  },
  {
    id: "flag",
    title: "Weak chapters are flagged",
    body: "Chapters below the target level move to the top of your list.",
  },
  {
    id: "plan",
    title: "Your plan adjusts",
    body: "Revision cards and a daily study plan focus on those chapters first.",
  },
  {
    id: "share",
    title: "Adults see a summary",
    body: "Linked parents, teachers and mentors see progress, never private tutor chats.",
  },
] as const;

export const EXAM_TRACKS: readonly ExamTrack[] = [
  {
    id: "cbse-10",
    title: "CBSE Class 10",
    papers: "Mathematics, Science, Social Science",
    focus: "Chapter-wise practice and board-style papers with step marking.",
    href: "/exams",
  },
  {
    id: "cbse-12",
    title: "CBSE Class 12",
    papers: "Mathematics, Physics, Chemistry, Biology",
    focus: "Full syllabus revision and sample papers in the board format.",
    href: "/exams",
  },
  {
    id: "jee-main",
    title: "JEE Main",
    papers: "Physics, Chemistry, Mathematics",
    focus: "Numerical-answer and single-correct practice with timed mocks.",
    href: "/exams",
  },
  {
    id: "jee-adv",
    title: "JEE Advanced",
    papers: "Physics, Chemistry, Mathematics",
    focus: "Multi-correct and partial-marking questions for paper 1 and 2.",
    href: "/exams",
  },
  {
    id: "neet",
    title: "NEET UG",
    papers: "Physics, Chemistry, Biology",
    focus: "Speed and accuracy drills with NEET negative marking.",
    href: "/exams",
  },
] as const;

export const AUDIENCES: readonly AudienceColumn[] = [
  {
    id: "parents",
    title: "Parents and guardians",
    points: [
      "Link to your child's account after giving consent",
      "See chapters practised, test scores and weak areas",
      "Tutor chat stays private to the student",
    ],
    href: "/parent",
    linkLabel: "Parent portal",
  },
  {
    id: "teachers",
    title: "Teachers and mentors",
    points: [
      "Class reports by chapter and by student",
      "AI-suggested marks you can review and override",
      "Goals, follow-ups and intervention notes for mentees",
    ],
    href: "/teacher",
    linkLabel: "Teacher hub",
  },
  {
    id: "schools",
    title: "Schools",
    points: [
      "Branches, classes and sections in one account",
      "Each school's data kept separate from others",
      "Cohort results across classes and subjects",
    ],
    href: "/institution",
    linkLabel: "Institution portal",
  },
] as const;

export const PRICING_TIERS: readonly PricingTier[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "For a few study sessions a week.",
    monthlyUsd: 19,
    yearlyMonthlyUsd: 15,
    monthlyInr: 1199,
    yearlyMonthlyInr: 949,
    tutoringSummary: "8–12 hours of tutoring a month",
    cadenceNote: "Chapter practice, revision cards and homework hints",
    ctaHref: "/register",
  },
  {
    id: "scholar",
    name: "Scholar",
    tagline: "For daily study across all school subjects.",
    monthlyUsd: 35,
    yearlyMonthlyUsd: 29,
    monthlyInr: 1899,
    yearlyMonthlyInr: 1599,
    tutoringSummary: "20–28 hours of tutoring a month",
    cadenceNote: "Everything in Starter, plus a weekly parent summary",
    highlighted: true,
    ctaHref: "/register",
  },
  {
    id: "exam-pro",
    name: "Exam Pro",
    tagline: "For CBSE board, JEE and NEET preparation.",
    monthlyUsd: 55,
    yearlyMonthlyUsd: 45,
    monthlyInr: 2899,
    yearlyMonthlyInr: 2399,
    tutoringSummary: "Up to 50 hours of tutoring a month",
    cadenceNote: "Everything in Scholar, plus full mock papers and exam analytics",
    ctaHref: "/register",
  },
] as const;

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "who-is-go4guru",
    question: "What is Go4Guru and how does GO4GURU Inc. operate across USA & India?",
    answer:
      "GO4GURU Inc. is an online tutoring company and international educational tour operator based in the USA and India (www.go4guru.com). This web platform brings our structured tutoring methodology online with interactive whiteboards, curriculum-aligned practice, competitive exam prep, and multilingual support.",
  },
  {
    id: "answers-checked",
    question: "How are practice answers and solutions checked?",
    answer:
      "Answers are marked by the server, not by the AI. Calculated questions are generated with their answers computed in code, and the AI tutor's maths, units and chemical equations are checked with calculation tools before they are shown. Questions written with AI help are labelled for review and are never presented as previous-year questions.",
  },
  {
    id: "parent-visibility",
    question: "What can parents see in the Parent Portal?",
    answer:
      "Verified parents and guardians see chapters practised, test scores, weak chapters and revision activity. The student's conversations with the AI tutor are not shared, so learners can ask questions freely.",
  },
  {
    id: "exam-coverage",
    question: "Which classes and exams are covered?",
    answer:
      "Classes 6 to 12 on the NCERT syllabus: Mathematics, Science and Social Science up to Class 10, and Mathematics, Physics, Chemistry and Biology in Classes 11 and 12. Exam tracks cover CBSE Class 10 and 12 boards, JEE Main, JEE Advanced and NEET UG.",
  },
  {
    id: "educational-tours",
    question: "Does GO4GURU Inc. also organize International Educational Tours?",
    answer:
      "Yes. Alongside online tutoring, GO4GURU Inc. operates international STEM and academic educational tours—including NASA Space Camp and global university exposure programs for schools and student cohorts. Visit www.go4guru.com for upcoming tour itineraries.",
  },
] as const;

export function formatPlanPrice(
  tier: PricingTier,
  currency: PricingCurrency,
  cycle: BillingCycle
): string {
  const amount =
    currency === "USD"
      ? cycle === "monthly"
        ? tier.monthlyUsd
        : tier.yearlyMonthlyUsd
      : cycle === "monthly"
        ? tier.monthlyInr
        : tier.yearlyMonthlyInr;

  if (currency === "USD") {
    return `$${amount.toLocaleString("en-US")}`;
  }
  return `₹${amount.toLocaleString("en-IN")}`;
}

export function formatAlternatePriceNote(
  tier: PricingTier,
  currency: PricingCurrency,
  cycle: BillingCycle
): string {
  if (cycle === "monthly") {
    const yearlyRate = formatPlanPrice(tier, currency, "yearly");
    return `${yearlyRate}/month if paid for a year`;
  }
  const annualTotal =
    currency === "USD"
      ? `$${(tier.yearlyMonthlyUsd * 12).toLocaleString("en-US")}`
      : `₹${(tier.yearlyMonthlyInr * 12).toLocaleString("en-IN")}`;
  return `${annualTotal} charged once a year`;
}

export function computeYearlySavingsPercent(
  tier: PricingTier,
  currency: PricingCurrency
): number {
  const monthly = currency === "USD" ? tier.monthlyUsd : tier.monthlyInr;
  const yearlyMonthly =
    currency === "USD" ? tier.yearlyMonthlyUsd : tier.yearlyMonthlyInr;
  if (monthly <= 0) return 0;
  return Math.round(((monthly - yearlyMonthly) / monthly) * 100);
}
