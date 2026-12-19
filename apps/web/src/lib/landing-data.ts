/**
 * Content for the public home page.
 *
 * All wording here is written for Nilaa AI. Do not copy or closely paraphrase another
 * company's website copy, section order or demo examples (ADR-026). Coverage figures must
 * match the seeded curriculum and question pack; update them when those change.
 */

export type PricingCurrency = "USD" | "INR";
export type BillingCycle = "monthly" | "yearly";

export interface PricingTier {
  id: string;
  /** Backend plan code (billing/student_plans.json). */
  planCode: string;
  name: string;
  tagline: string;
  monthlyUsd: number;
  yearlyMonthlyUsd: number;
  monthlyInr: number;
  yearlyMonthlyInr: number;
  /** Credits added on each billing date. Plan credits do not roll over. */
  monthlyCredits: number;
  /** Full 30-minute whiteboard lessons the monthly credits pay for. */
  maxLessons: number;
  features: readonly string[];
  highlighted?: boolean;
  ctaHref: string;
}

export interface FreePlan {
  name: string;
  signupCredits: number;
  monthlyCredits: number;
  features: readonly string[];
}

export interface CreditTopUp {
  id: string;
  credits: number;
  priceInr: number;
  priceUsd: number;
}

export interface CreditPrice {
  action: string;
  label: string;
  credits: number;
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
    body: "Upload a photo of your working. Nilaa AI points to the step that went wrong and offers hints one at a time instead of the final answer.",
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
  {
    id: "sat",
    title: "SAT",
    papers: "Reading and Writing, Math",
    focus: "Whiteboard lessons, original maths drills and official practice links.",
    href: "/pyq/sat-act",
  },
  {
    id: "act",
    title: "ACT",
    papers: "English, Math, Reading, Science (optional)",
    focus: "Whiteboard lessons, original maths drills and official practice links.",
    href: "/pyq/sat-act",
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

/*
 * Student plans and credits (ADR-029). These numbers must match the backend catalogue in
 * apps/api/src/modules/billing/student_plans.json; tests/landing-pricing.test.ts checks this.
 */
export const LESSON_MINUTES = 30;

export const CREDIT_PRICES: readonly CreditPrice[] = [
  { action: "whiteboard_lesson_step", label: "Whiteboard lesson step (5 per lesson)", credits: 30 },
  { action: "voice_doubt", label: "Spoken doubt with a spoken answer", credits: 8 },
  { action: "hard_doubt", label: "Step-by-step doubt", credits: 3 },
  { action: "mock_test", label: "Full mock test with analysis", credits: 12 },
  { action: "photo_doubt", label: "Photo or homework doubt", credits: 4 },
  { action: "chat_message", label: "Chat message to the tutor", credits: 1 },
  { action: "practice_set", label: "Practice set (10 questions)", credits: 3 },
  { action: "read_aloud", label: "Read-aloud audio (up to 1,000 characters)", credits: 26 },
] as const;

export const CREDITS_PER_LESSON = 150;

export const FREE_PLAN: FreePlan = {
  name: "Free",
  signupCredits: 200,
  monthlyCredits: 50,
  features: [
    "1 full whiteboard lesson to try",
    "AI chat doubts",
    "3 practice sets a month",
  ],
};

export const TOP_UPS: readonly CreditTopUp[] = [
  { id: "topup_500", credits: 500, priceInr: 299, priceUsd: 4 },
  { id: "topup_1500", credits: 1500, priceInr: 799, priceUsd: 10 },
] as const;

export const TOP_UP_VALIDITY_DAYS = 90;

export const PRICING_TIERS: readonly PricingTier[] = [
  {
    id: "starter",
    planCode: "student_starter",
    name: "Starter",
    tagline: "For a few study sessions a week.",
    monthlyUsd: 19,
    yearlyMonthlyUsd: 15,
    monthlyInr: 999,
    yearlyMonthlyInr: 849,
    monthlyCredits: 1500,
    maxLessons: 10,
    features: [
      "Or spend the credits on doubts and practice",
      "Chapter practice and revision cards",
      "Homework photo help",
      "1 mock test",
    ],
    ctaHref: "/register",
  },
  {
    id: "scholar",
    planCode: "student_scholar",
    name: "Scholar",
    tagline: "For daily study across all school subjects.",
    monthlyUsd: 35,
    yearlyMonthlyUsd: 29,
    monthlyInr: 1599,
    yearlyMonthlyInr: 1349,
    monthlyCredits: 2400,
    maxLessons: 16,
    features: [
      "All school subjects",
      "Spoken doubts with spoken answers",
      "Weekly parent summary",
      "Everything in Starter",
    ],
    highlighted: true,
    ctaHref: "/register",
  },
  {
    id: "exam-pro",
    planCode: "student_exam_pro",
    name: "Exam Pro",
    tagline: "For CBSE board, JEE and NEET preparation.",
    monthlyUsd: 55,
    yearlyMonthlyUsd: 45,
    monthlyInr: 2499,
    yearlyMonthlyInr: 2099,
    monthlyCredits: 3600,
    maxLessons: 24,
    features: [
      "Full JEE, NEET and board mock papers",
      "Exam analytics",
      "Everything in Scholar",
    ],
    ctaHref: "/register",
  },
] as const;

/** "Up to 10 whiteboard lessons a month (about 5 hours)". */
export function lessonAllowanceLabel(tier: PricingTier): string {
  const hours = (tier.maxLessons * LESSON_MINUTES) / 60;
  return `Up to ${tier.maxLessons} whiteboard lessons a month (about ${hours} hours)`;
}

export function formatCredits(credits: number): string {
  return `${credits.toLocaleString("en-IN")} credits`;
}

export function formatTopUpPrice(topUp: CreditTopUp, currency: PricingCurrency): string {
  return currency === "USD"
    ? `$${topUp.priceUsd.toLocaleString("en-US")}`
    : `₹${topUp.priceInr.toLocaleString("en-IN")}`;
}

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    id: "how-credits-work",
    question: "How do credits work?",
    answer:
      "Each plan adds credits on your billing date. A full 30-minute whiteboard lesson uses 150 credits (30 per step), a spoken doubt 8, a photo doubt 4, a chat message 1 and a practice set 3. Credits are only used when an answer or lesson is delivered. Plan credits do not roll over to the next month; top-up credits last 90 days and are used after your plan credits.",
  },
  {
    id: "who-is-go4guru",
    question: "What is Nilaa AI and how does GO4GURU Inc. operate across USA & India?",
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
      "Classes 6 to 12 on the NCERT syllabus: Mathematics, Science and Social Science up to Class 10, and Mathematics, Physics, Chemistry and Biology in Classes 11 and 12. Exam tracks cover CBSE Class 10 and 12 boards, JEE Main, JEE Advanced and NEET UG, plus the SAT and ACT for students applying to universities abroad.",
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

/*
 * Topic strip under the hero: two rows of real NCERT topics that slide past in opposite
 * directions. Each opens the whiteboard with the topic filled in (the lesson only starts,
 * and only uses credits, when the student presses Start).
 */
export type TopicSubject = "maths" | "physics" | "chemistry" | "biology" | "social";

export interface MarqueeTopic {
  label: string;
  subject: TopicSubject;
}

export const TOPIC_ROWS: readonly (readonly MarqueeTopic[])[] = [
  [
    { label: "Quadratic equations", subject: "maths" },
    { label: "Newton's laws of motion", subject: "physics" },
    { label: "Acids, bases and salts", subject: "chemistry" },
    { label: "Life processes", subject: "biology" },
    { label: "Federalism", subject: "social" },
    { label: "Trigonometry", subject: "maths" },
    { label: "Electricity", subject: "physics" },
    { label: "Carbon and its compounds", subject: "chemistry" },
    { label: "Heredity and evolution", subject: "biology" },
    { label: "Rise of nationalism in Europe", subject: "social" },
  ],
  [
    { label: "Probability", subject: "maths" },
    { label: "Light: reflection and refraction", subject: "physics" },
    { label: "Chemical reactions and equations", subject: "chemistry" },
    { label: "Photosynthesis", subject: "biology" },
    { label: "Democracy and diversity", subject: "social" },
    { label: "Integrals", subject: "maths" },
    { label: "Electrostatic potential", subject: "physics" },
    { label: "Chemical kinetics", subject: "chemistry" },
    { label: "Human reproduction", subject: "biology" },
    { label: "Resources and development", subject: "social" },
  ],
] as const;

export function topicLessonHref(topic: string): string {
  return `/whiteboard?topic=${encodeURIComponent(topic)}`;
}
