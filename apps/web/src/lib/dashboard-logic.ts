export type DashboardMode = "daily" | "exam" | "skills";

export type ChapterMasteryStatus =
  | "not_started"
  | "familiar"
  | "proficient"
  | "mastered";

export interface StudyTaskItem {
  id: string;
  title: string;
  subject: string;
  durationMin: number;
  dueLabel: string;
  mode: DashboardMode;
  completed: boolean;
  source: "plan" | "school_lesson" | "revision";
  targetRoute: "/practice" | "/whiteboard" | "/classroom" | "/revision" | "/homework";
}

export interface QuickCheckQuestion {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface SyllabusChapter {
  id: string;
  title: string;
  subject: string;
  /** Where the chapter sits, e.g. "Chapter 3" for textbook chapters or "Mechanics". */
  unit: string;
  examWeight?: "Core" | "High Yield" | "Olympiad";
  /** Present only when a reviewed 1-question check exists for this chapter. */
  quickQuestion?: QuickCheckQuestion;
  /** Textbook order (1-based) for chapters that come from the published curriculum. */
  sequenceNo?: number;
  /** Published curriculum ids, when the chapter comes from a textbook. */
  curriculumChapterId?: string;
  curriculumSubjectId?: string;
  bookTitle?: string;
}

export interface WeeklySkillGoal {
  id: string;
  title: string;
  subject: string;
  chapter: string;
  completedDrills: number;
  targetDrills: number;
}

export interface FoundationTopic {
  id: string;
  title: string;
  subject: string;
  masteryPct: number;
}

export interface SchoolLessonEntry {
  id: string;
  topic: string;
  subject: string;
  loggedAt: string;
}

export interface PersistedDashboardState {
  activeMode: DashboardMode;
  examPlannerDismissed: boolean;
  completedTaskIds: string[];
  chapterMastery: Record<string, ChapterMasteryStatus>;
  weeklyGoalDrills: Record<string, number>;
  schoolLessons: SchoolLessonEntry[];
  reviewCardsDoneToday: number;
  streakDays: number;
  selectedExams?: string[];
}

export interface SubjectMasterySummary {
  total: number;
  mastered: number;
  proficient: number;
  familiar: number;
  notStarted: number;
  progressPct: number;
}

export function getTimeGreeting(hour: number): string {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

export function createDefaultPersistedState(): PersistedDashboardState {
  return {
    activeMode: "daily",
    examPlannerDismissed: false,
    completedTaskIds: [],
    chapterMastery: {},
    weeklyGoalDrills: {},
    schoolLessons: [],
    reviewCardsDoneToday: 0,
    streakDays: 1,
    selectedExams: [],
  };
}

type CuratedChapter = Omit<SyllabusChapter, "id" | "subject" | "quickQuestion"> & {
  quickQuestion: QuickCheckQuestion;
};

const CHAPTER_BANK: Record<string, Record<string, CuratedChapter[]>> = {
  senior: {
    Physics: [
      {
        title: "Kinematics & Projectile Motion",
        unit: "Mechanics",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "At the highest point of a projectile's flight, which quantity is zero?",
          options: ["Vertical velocity (vy)", "Horizontal velocity (vx)", "Gravitational acceleration (g)"],
          correctIndex: 0,
          explanation: "Gravity slows vertical velocity to 0 m/s at the apex while horizontal velocity stays constant.",
        },
      },
      {
        title: "Laws of Motion & Friction",
        unit: "Mechanics",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "Static friction adjusts to match applied force up to which maximum value?",
          options: ["μs · N", "μk · m", "m · g / μs"],
          correctIndex: 0,
          explanation: "Limiting static friction equals the coefficient of static friction times normal reaction (μs·N).",
        },
      },
      {
        title: "Work, Energy & Power",
        unit: "Mechanics",
        examWeight: "Core",
        quickQuestion: {
          prompt: "Work done by a conservative force over a closed loop is always:",
          options: ["Zero", "Positive", "Equal to kinetic energy"],
          correctIndex: 0,
          explanation: "Conservative forces depend only on endpoints, so net work around any closed path is zero.",
        },
      },
      {
        title: "Electrostatics & Gauss's Law",
        unit: "Electromagnetism",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "Electric field inside a hollow charged conducting sphere in electrostatic equilibrium is:",
          options: ["Zero", "Constant non-zero", "Proportional to 1/r²"],
          correctIndex: 0,
          explanation: "Charges reside on the outer surface of a conductor, making the interior field zero.",
        },
      },
      {
        title: "Ray Optics & Optical Instruments",
        unit: "Optics",
        examWeight: "Core",
        quickQuestion: {
          prompt: "Total internal reflection happens when light travels from:",
          options: ["Denser to rarer medium above critical angle", "Rarer to denser medium", "Vacuum to glass"],
          correctIndex: 0,
          explanation: "Light must move from higher to lower refractive index at an angle exceeding the critical angle.",
        },
      },
    ],
    Chemistry: [
      {
        title: "Atomic Structure & Quantum Numbers",
        unit: "Physical Chemistry",
        examWeight: "Core",
        quickQuestion: {
          prompt: "Which quantum number determines the shape of an atomic orbital?",
          options: ["Azimuthal (l)", "Principal (n)", "Spin (ms)"],
          correctIndex: 0,
          explanation: "The azimuthal quantum number l (0=s, 1=p, 2=d, 3=f) defines orbital shape.",
        },
      },
      {
        title: "Chemical Bonding & Molecular Geometry",
        unit: "Inorganic Chemistry",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "What is the hybridization of carbon in methane (CH₄)?",
          options: ["sp³", "sp²", "sp"],
          correctIndex: 0,
          explanation: "Four sigma bonds around carbon yield tetrahedral sp³ hybridization (109.5°).",
        },
      },
      {
        title: "Chemical Equilibrium & Le Chatelier",
        unit: "Physical Chemistry",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "Adding a catalyst to a reversible reaction at equilibrium:",
          options: ["Speeds up both forward and reverse rates equally", "Shifts K higher", "Shifts equilibrium to products"],
          correctIndex: 0,
          explanation: "A catalyst lowers activation energy equally in both directions without changing the equilibrium constant.",
        },
      },
      {
        title: "Organic Reaction Mechanisms",
        unit: "Organic Chemistry",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "SN2 reactions proceed with which stereochemical outcome?",
          options: ["Walden inversion", "Racemization", "Complete retention"],
          correctIndex: 0,
          explanation: "Backside nucleophilic attack in a single concerted step inverts the stereocenter.",
        },
      },
    ],
    Mathematics: [
      {
        title: "Limits, Continuity & Differentiability",
        unit: "Calculus",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "What is lim (x → 0) of sin(x) / x?",
          options: ["1", "0", "∞"],
          correctIndex: 0,
          explanation: "By the squeeze theorem, sin(x)/x approaches 1 as x approaches 0 (in radians).",
        },
      },
      {
        title: "Definite & Indefinite Integrals",
        unit: "Calculus",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "The integral of 1/x dx for x > 0 is:",
          options: ["ln(x) + C", "x⁰ + C", "-1/x² + C"],
          correctIndex: 0,
          explanation: "Since d/dx [ln(x)] = 1/x, the antiderivative is ln|x| + C.",
        },
      },
      {
        title: "Matrices, Determinants & Linear Systems",
        unit: "Algebra",
        examWeight: "Core",
        quickQuestion: {
          prompt: "A square matrix A is invertible if and only if:",
          options: ["det(A) ≠ 0", "det(A) = 0", "All entries are positive"],
          correctIndex: 0,
          explanation: "Non-zero determinant guarantees full rank and a unique inverse matrix A⁻¹.",
        },
      },
      {
        title: "Vectors & 3D Analytical Geometry",
        unit: "Geometry",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "Two non-zero vectors a and b are perpendicular when:",
          options: ["a · b = 0", "a × b = 0", "|a| = |b|"],
          correctIndex: 0,
          explanation: "Dot product |a||b|cos(90°) equals 0 for orthogonal vectors.",
        },
      },
    ],
    Biology: [
      {
        title: "Cell Cycle, Mitosis & Meiosis",
        unit: "Cell Biology",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "Crossing over of homologous chromosomes occurs during:",
          options: ["Pachytene of Prophase I", "Metaphase II", "Anaphase I"],
          correctIndex: 0,
          explanation: "Genetic recombination takes place at pachytene in Prophase I of meiosis.",
        },
      },
      {
        title: "Molecular Basis of Inheritance",
        unit: "Genetics",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "DNA replication in living cells is described as:",
          options: ["Semiconservative", "Conservative", "Dispersive"],
          correctIndex: 0,
          explanation: "Meselson and Stahl proved each daughter DNA retains one original template strand.",
        },
      },
      {
        title: "Human Physiology: Neural Control",
        unit: "Physiology",
        examWeight: "Core",
        quickQuestion: {
          prompt: "Rapid depolarization of a neuron membrane is caused by influx of:",
          options: ["Na⁺ ions", "K⁺ ions", "Cl⁻ ions"],
          correctIndex: 0,
          explanation: "Opening voltage-gated sodium channels drives Na⁺ inward, creating the action potential.",
        },
      },
    ],
  },
  secondary: {
    Mathematics: [
      {
        title: "Quadratic Equations & Discriminant",
        unit: "Algebra",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "If b² − 4ac = 0 in ax² + bx + c = 0, what kind of roots does it have?",
          options: ["Two equal real roots", "Two distinct real roots", "No real roots"],
          correctIndex: 0,
          explanation: "A zero discriminant gives one repeated real root at x = −b / (2a).",
        },
      },
      {
        title: "Trigonometric Ratios & Identities",
        unit: "Trigonometry",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "For any acute angle θ, what does sin²θ + cos²θ equal?",
          options: ["1", "0", "tan θ"],
          correctIndex: 0,
          explanation: "By the Pythagorean theorem on a right triangle, opposite² + adjacent² = hypotenuse², so sin²θ + cos²θ = 1.",
        },
      },
      {
        title: "Coordinate Geometry & Distance Formula",
        unit: "Geometry",
        examWeight: "Core",
        quickQuestion: {
          prompt: "What is the distance between (0, 0) and (6, 8)?",
          options: ["10 units", "14 units", "7 units"],
          correctIndex: 0,
          explanation: "√(6² + 8²) = √(36 + 64) = √100 = 10 units.",
        },
      },
      {
        title: "Arithmetic Progressions",
        unit: "Algebra",
        examWeight: "Core",
        quickQuestion: {
          prompt: "In an AP with first term a = 3 and common difference d = 4, what is the 5th term?",
          options: ["19", "23", "15"],
          correctIndex: 0,
          explanation: "a₅ = a + 4d = 3 + 4(4) = 19.",
        },
      },
      {
        title: "Surface Areas, Volumes & Circles",
        unit: "Mensuration",
        examWeight: "Olympiad",
        quickQuestion: {
          prompt: "A tangent to a circle meets the radius at the point of contact at:",
          options: ["90°", "45°", "60°"],
          correctIndex: 0,
          explanation: "The radius drawn to the point of tangency is always perpendicular to the tangent.",
        },
      },
    ],
    Science: [
      {
        title: "Chemical Reactions & Balancing Equations",
        unit: "Chemistry",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "Balancing a chemical equation directly obeys which fundamental law?",
          options: ["Conservation of Mass", "Ohm's Law", "Boyle's Law"],
          correctIndex: 0,
          explanation: "Atoms are neither created nor destroyed, so reactant and product atom counts must match.",
        },
      },
      {
        title: "Life Processes: Photosynthesis & Respiration",
        unit: "Biology",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "Where do light-dependent reactions of photosynthesis occur?",
          options: ["Thylakoid membranes of chloroplasts", "Mitochondria", "Ribosomes"],
          correctIndex: 0,
          explanation: "Chlorophyll inside thylakoid stacks captures light energy to split water and generate ATP/NADPH.",
        },
      },
      {
        title: "Electricity: Ohm's Law & Circuits",
        unit: "Physics",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "If voltage across a 4 Ω resistor is 12 V, what current flows through it?",
          options: ["3 A", "48 A", "0.33 A"],
          correctIndex: 0,
          explanation: "By Ohm's Law, I = V / R = 12 / 4 = 3 A.",
        },
      },
      {
        title: "Light: Reflection, Refraction & Lenses",
        unit: "Physics",
        examWeight: "Core",
        quickQuestion: {
          prompt: "A convex lens of focal length 25 cm has what optical power?",
          options: ["+4.0 D", "+0.04 D", "−4.0 D"],
          correctIndex: 0,
          explanation: "Power P = 1 / f(in meters) = 1 / 0.25 = +4.0 dioptres.",
        },
      },
      {
        title: "Carbon & Its Compounds",
        unit: "Chemistry",
        examWeight: "Olympiad",
        quickQuestion: {
          prompt: "Carbon forms millions of compounds mainly due to tetravalency and:",
          options: ["Catenation", "Metallic bonding", "Radioactivity"],
          correctIndex: 0,
          explanation: "Catenation is carbon's ability to form strong covalent chains and rings with other carbon atoms.",
        },
      },
    ],
    English: [
      {
        title: "Analytical Reading & Inference Skills",
        unit: "Comprehension",
        examWeight: "Core",
        quickQuestion: {
          prompt: "An inference in reading comprehension is best supported by:",
          options: ["Textual evidence combined with logical reasoning", "Personal opinion alone", "The title only"],
          correctIndex: 0,
          explanation: "Strong inferences connect explicit clues in the passage with clear reasoning.",
        },
      },
      {
        title: "Grammar: Tenses, Modals & Reported Speech",
        unit: "Grammar",
        examWeight: "High Yield",
        quickQuestion: {
          prompt: "Convert to reported speech: She said, 'I am revising physics.'",
          options: ["She said that she was revising physics.", "She said that she is revising physics.", "She says she revised physics."],
          correctIndex: 0,
          explanation: "With a past reporting verb ('said'), present continuous shifts back to past continuous.",
        },
      },
      {
        title: "Structured Argument & Essay Writing",
        unit: "Composition",
        examWeight: "Core",
        quickQuestion: {
          prompt: "What is the primary job of a topic sentence in a body paragraph?",
          options: ["State the paragraph's central claim clearly", "List every bibliography source", "Repeat the conclusion word for word"],
          correctIndex: 0,
          explanation: "A clear topic sentence anchors every supporting detail that follows.",
        },
      },
      {
        title: "Literary Devices, Tone & Poetic Imagery",
        unit: "Literature",
        examWeight: "Core",
        quickQuestion: {
          prompt: "'The classroom buzzed like a beehive before the quiz' uses which device?",
          options: ["Simile", "Oxymoron", "Alliteration"],
          correctIndex: 0,
          explanation: "Comparing two unlike things using 'like' or 'as' is a simile.",
        },
      },
    ],
    "Coding & Robotics": [
      {
        title: "Algorithmic Thinking & Flowcharts",
        unit: "Problem Solving",
        examWeight: "Olympiad",
        quickQuestion: {
          prompt: "Binary search on a sorted list of 16 items takes at most how many comparisons?",
          options: ["4–5 comparisons", "16 comparisons", "1 comparison"],
          correctIndex: 0,
          explanation: "Binary search halves the search space each step: log₂(16) = 4 steps.",
        },
      },
      {
        title: "Python Loops, Functions & Lists",
        unit: "Programming",
        examWeight: "Core",
        quickQuestion: {
          prompt: "Why do programmers split logic into small reusable functions?",
          options: ["To test, read, and reuse logic cleanly", "To make files longer", "To avoid using variables"],
          correctIndex: 0,
          explanation: "Modular functions isolate behavior and reduce duplicated bugs.",
        },
      },
      {
        title: "Sensors, Feedback Loops & Logic Gates",
        unit: "Robotics",
        examWeight: "Olympiad",
        quickQuestion: {
          prompt: "An AND gate outputs 1 only when:",
          options: ["All inputs are 1", "At least one input is 1", "All inputs are 0"],
          correctIndex: 0,
          explanation: "Logical conjunction requires every input condition to be true.",
        },
      },
    ],
  },
  primary: {
    Mathematics: [
      {
        title: "Fractions, Decimals & Visual Models",
        unit: "Number Sense",
        examWeight: "Core",
        quickQuestion: {
          prompt: "Which fraction is equivalent to 1/2?",
          options: ["4/8", "3/5", "2/6"],
          correctIndex: 0,
          explanation: "Multiplying numerator and denominator of 1/2 by 4 gives 4/8.",
        },
      },
      {
        title: "Area, Perimeter & Geometric Shapes",
        unit: "Geometry",
        examWeight: "Core",
        quickQuestion: {
          prompt: "What is the perimeter of a square with side length 5 cm?",
          options: ["20 cm", "25 cm", "10 cm"],
          correctIndex: 0,
          explanation: "A square has 4 equal sides: 4 × 5 cm = 20 cm.",
        },
      },
      {
        title: "Word Problems & Multi-Step Reasoning",
        unit: "Applications",
        examWeight: "Olympiad",
        quickQuestion: {
          prompt: "If 3 notebooks cost ₹90, how much do 5 notebooks cost?",
          options: ["₹150", "₹120", "₹180"],
          correctIndex: 0,
          explanation: "One notebook costs ₹30, so 5 notebooks cost 5 × ₹30 = ₹150.",
        },
      },
    ],
    Science: [
      {
        title: "Plant Life, Seeds & Photosynthesis",
        unit: "Living World",
        examWeight: "Core",
        quickQuestion: {
          prompt: "Which gas do green plants take in from the air to make food?",
          options: ["Carbon dioxide", "Argon", "Helium"],
          correctIndex: 0,
          explanation: "Plants use carbon dioxide, water, and sunlight to make glucose and release oxygen.",
        },
      },
      {
        title: "Forces, Simple Machines & Motion",
        unit: "Physical World",
        examWeight: "Core",
        quickQuestion: {
          prompt: "A seesaw on a playground is an example of which simple machine?",
          options: ["Lever", "Pulley", "Screw"],
          correctIndex: 0,
          explanation: "A seesaw pivots around a central fulcrum, making it a classic first-class lever.",
        },
      },
      {
        title: "Solar System, Earth & Shadows",
        unit: "Earth & Space",
        examWeight: "Olympiad",
        quickQuestion: {
          prompt: "Day and night on Earth happen because Earth:",
          options: ["Spins on its axis", "Moves away from the Moon", "Changes color"],
          correctIndex: 0,
          explanation: "Earth's 24-hour rotation turns each side toward and away from the Sun.",
        },
      },
    ],
  },
};

function getGradeTier(gradeLabel: string): "primary" | "secondary" | "senior" {
  if (gradeLabel === "Class 11" || gradeLabel === "Class 12") return "senior";
  if (
    gradeLabel === "Class 3" ||
    gradeLabel === "Class 4" ||
    gradeLabel === "Class 5"
  ) {
    return "primary";
  }
  return "secondary";
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getCurriculumChaptersForGrade(
  gradeLabel: string,
  subjects: ReadonlyArray<string>
): SyllabusChapter[] {
  const tier = getGradeTier(gradeLabel);
  const tierBank = CHAPTER_BANK[tier];
  const fallbackBank = CHAPTER_BANK.secondary;

  const activeSubjects =
    subjects.length > 0 ? subjects : ["Mathematics", "Science", "English"];

  const chapters: SyllabusChapter[] = [];
  for (const subject of activeSubjects) {
    const rawList =
      tierBank[subject] ??
      fallbackBank[subject] ?? [
        {
          title: `${subject}: Core Concepts & Foundations`,
          unit: "Unit 1",
          examWeight: "Core" as const,
          quickQuestion: {
            prompt: `What is the best first step when learning a new ${subject} chapter?`,
            options: [
              "Connect the core rule to one worked example",
              "Skip straight to memorizing without understanding",
              "Avoid practicing problems",
            ],
            correctIndex: 0,
            explanation:
              "Working through one concrete example anchors concepts far better than rote memorization.",
          },
        },
        {
          title: `${subject}: Guided Problem Solving`,
          unit: "Unit 2",
          examWeight: "High Yield" as const,
          quickQuestion: {
            prompt: `How does Go4Guru verify mastery in ${subject}?`,
            options: [
              "Step-by-step practice and spaced recall",
              "Guessing answers quickly",
              "Skipping review questions",
            ],
            correctIndex: 0,
            explanation:
              "Active recall and guided checks catch misconceptions early.",
          },
        },
        {
          title: `${subject}: Chapter Revision & Mock Check`,
          unit: "Unit 3",
          examWeight: "Core" as const,
          quickQuestion: {
            prompt: "When is spaced revision most effective?",
            options: [
              "Right before you are about to forget a topic",
              "Only once a year",
              "Never reviewing after class",
            ],
            correctIndex: 0,
            explanation:
              "Reviewing at Day 1, Day 3, and Day 7 strengthens long-term retention dramatically.",
          },
        },
      ];

    rawList.forEach((item, index) => {
      chapters.push({
        id: `${slugify(subject)}-${index + 1}`,
        subject,
        ...item,
      });
    });
  }

  return chapters;
}

export function buildStudyQueue(
  gradeLabel: string,
  subjects: ReadonlyArray<string>,
  exams: ReadonlyArray<string>,
  persisted: PersistedDashboardState,
  chapterList?: ReadonlyArray<SyllabusChapter>
): StudyTaskItem[] {
  const chapters = chapterList ?? getCurriculumChaptersForGrade(gradeLabel, subjects);
  const completedSet = new Set(persisted.completedTaskIds);
  const primaryExam =
    exams.find((e) => e !== "School Exams Only") ?? "Board & School Mastery";

  const schoolTasks: StudyTaskItem[] = persisted.schoolLessons.map((entry) => ({
    id: `school-${entry.id}`,
    title: `Review today's class: ${entry.topic}`,
    subject: entry.subject,
    durationMin: 12,
    dueLabel: "Added from school",
    mode: "daily",
    completed: completedSet.has(`school-${entry.id}`),
    source: "school_lesson",
    targetRoute: "/whiteboard",
  }));

  const firstChapter = chapters[0];
  const secondChapter = chapters[1] ?? chapters[0];
  const thirdChapter = chapters.find((c) => c.subject !== firstChapter?.subject) ?? chapters[2] ?? chapters[0];

  const baseTasks: StudyTaskItem[] = [
    {
      id: "task-daily-1",
      title: firstChapter
        ? `${firstChapter.title} — guided walkthrough`
        : "Core concept walkthrough",
      subject: firstChapter?.subject ?? subjects[0] ?? "Mathematics",
      durationMin: 10,
      dueLabel: "Today's priority",
      mode: "daily",
      completed: completedSet.has("task-daily-1"),
      source: "plan",
      targetRoute: "/whiteboard",
    },
    {
      id: "task-daily-2",
      title: thirdChapter
        ? `Practice set: ${thirdChapter.title}`
        : "Guided practice check",
      subject: thirdChapter?.subject ?? subjects[1] ?? "Science",
      durationMin: 12,
      dueLabel: "Up next",
      mode: "daily",
      completed: completedSet.has("task-daily-2"),
      source: "plan",
      targetRoute: "/practice",
    },
    {
      id: "task-daily-3",
      title: "Spaced repetition: 4 due memory cards",
      subject: secondChapter?.subject ?? subjects[0] ?? "Mathematics",
      durationMin: 8,
      dueLabel: "Memory boost",
      mode: "daily",
      completed: completedSet.has("task-daily-3"),
      source: "revision",
      targetRoute: "/revision",
    },
    {
      id: "task-daily-4",
      title: secondChapter
        ? `Homework coaching: ${secondChapter.title}`
        : "Step-by-step homework coaching",
      subject: secondChapter?.subject ?? subjects[0] ?? "Mathematics",
      durationMin: 10,
      dueLabel: "Evening wrap-up",
      mode: "daily",
      completed: completedSet.has("task-daily-4"),
      source: "plan",
      targetRoute: "/homework",
    },
    // Exam Prep mode tasks
    {
      id: "task-exam-1",
      title: `${primaryExam}: High-yield timed drill (${firstChapter?.title ?? "Core Concepts"})`,
      subject: firstChapter?.subject ?? subjects[0] ?? "Mathematics",
      durationMin: 20,
      dueLabel: `${primaryExam} track`,
      mode: "exam",
      completed: completedSet.has("task-exam-1"),
      source: "plan",
      targetRoute: "/practice",
    },
    {
      id: "task-exam-2",
      title: `${gradeLabel} PYQ & error-analysis review`,
      subject: thirdChapter?.subject ?? subjects[1] ?? "Science",
      durationMin: 15,
      dueLabel: "Accuracy check",
      mode: "exam",
      completed: completedSet.has("task-exam-2"),
      source: "plan",
      targetRoute: "/practice",
    },
    {
      id: "task-exam-3",
      title: "Formula sheet & rapid recall sprint",
      subject: secondChapter?.subject ?? subjects[0] ?? "Mathematics",
      durationMin: 10,
      dueLabel: "Before mock test",
      mode: "exam",
      completed: completedSet.has("task-exam-3"),
      source: "revision",
      targetRoute: "/revision",
    },
    // Skill Builder mode tasks
    {
      id: "task-skill-1",
      title: "Interactive whiteboard lab: derive the rule visually",
      subject: firstChapter?.subject ?? subjects[0] ?? "Mathematics",
      durationMin: 15,
      dueLabel: "Visual thinking",
      mode: "skills",
      completed: completedSet.has("task-skill-1"),
      source: "plan",
      targetRoute: "/whiteboard",
    },
    {
      id: "task-skill-2",
      title: "Olympiad multi-step reasoning challenge",
      subject: thirdChapter?.subject ?? subjects[1] ?? "Science",
      durationMin: 15,
      dueLabel: "Deep reasoning",
      mode: "skills",
      completed: completedSet.has("task-skill-2"),
      source: "plan",
      targetRoute: "/practice",
    },
    {
      id: "task-skill-3",
      title: "Explain a concept back in your own words",
      subject: secondChapter?.subject ?? subjects[0] ?? "Mathematics",
      durationMin: 8,
      dueLabel: "Feynman check",
      mode: "skills",
      completed: completedSet.has("task-skill-3"),
      source: "plan",
      targetRoute: "/whiteboard",
    },
  ];

  return [...schoolTasks, ...baseTasks];
}

export function buildWeeklyGoals(
  gradeLabel: string,
  subjects: ReadonlyArray<string>,
  persisted: PersistedDashboardState,
  selectedSubject = "ALL",
  chapterList?: ReadonlyArray<SyllabusChapter>
): WeeklySkillGoal[] {
  const chapters = chapterList ?? getCurriculumChaptersForGrade(gradeLabel, subjects);
  const scoped =
    selectedSubject !== "ALL"
      ? chapters.filter((ch) => ch.subject === selectedSubject)
      : chapters;
  const picks = (scoped.length > 0 ? scoped : chapters).slice(0, 3);
  return picks.map((chapter) => {
    const id = `goal-${chapter.id}`;
    return {
      id,
      title: chapter.title,
      subject: chapter.subject,
      chapter: chapter.unit,
      completedDrills: persisted.weeklyGoalDrills[id] ?? 0,
      targetDrills: 3,
    };
  });
}

export function buildFoundationTopics(
  gradeLabel: string,
  subjects: ReadonlyArray<string>,
  persisted: PersistedDashboardState,
  selectedSubject = "ALL",
  chapterList?: ReadonlyArray<SyllabusChapter>
): FoundationTopic[] {
  const chapters = chapterList ?? getCurriculumChaptersForGrade(gradeLabel, subjects);
  const scoped =
    selectedSubject !== "ALL"
      ? chapters.filter((ch) => ch.subject === selectedSubject)
      : chapters;
  const source = scoped.length > 0 ? scoped : chapters;
  const statusToPct: Record<ChapterMasteryStatus, number> = {
    not_started: 0,
    familiar: 35,
    proficient: 70,
    mastered: 100,
  };

  return source
    .map((ch) => ({
      id: ch.id,
      title: ch.title,
      subject: ch.subject,
      masteryPct: statusToPct[persisted.chapterMastery[ch.id] ?? "not_started"],
    }))
    .filter((item) => item.masteryPct < 100)
    .slice(0, 4);
}

export function computeSubjectMasterySummary(
  chapters: ReadonlyArray<SyllabusChapter>,
  chapterMastery: Record<string, ChapterMasteryStatus>
): SubjectMasterySummary {
  let mastered = 0;
  let proficient = 0;
  let familiar = 0;
  let notStarted = 0;

  for (const ch of chapters) {
    const status = chapterMastery[ch.id] ?? "not_started";
    if (status === "mastered") mastered += 1;
    else if (status === "proficient") proficient += 1;
    else if (status === "familiar") familiar += 1;
    else notStarted += 1;
  }

  const total = chapters.length;
  const weightedPoints = mastered * 100 + proficient * 70 + familiar * 35;
  const progressPct = total > 0 ? Math.round(weightedPoints / total) : 0;

  return {
    total,
    mastered,
    proficient,
    familiar,
    notStarted,
    progressPct,
  };
}

export function cycleChapterMastery(
  current: ChapterMasteryStatus | undefined
): ChapterMasteryStatus {
  if (!current || current === "not_started") return "familiar";
  if (current === "familiar") return "proficient";
  if (current === "proficient") return "mastered";
  return "not_started";
}

export function toggleStudyTaskCompletion(
  state: PersistedDashboardState,
  taskId: string
): PersistedDashboardState {
  const exists = state.completedTaskIds.includes(taskId);
  const nextCompleted = exists
    ? state.completedTaskIds.filter((id) => id !== taskId)
    : [...state.completedTaskIds, taskId];
  return {
    ...state,
    completedTaskIds: nextCompleted,
  };
}

export function addSchoolLessonToState(
  state: PersistedDashboardState,
  rawTopic: string,
  subject: string
): { ok: true; state: PersistedDashboardState; entry: SchoolLessonEntry } | { ok: false; message: string } {
  const topic = rawTopic.trim().replace(/\s+/g, " ");
  if (topic.length < 2 || topic.length > 100) {
    return {
      ok: false,
      message: "Please enter a topic between 2 and 100 characters.",
    };
  }

  const duplicate = state.schoolLessons.find(
    (item) => item.topic.toLowerCase() === topic.toLowerCase()
  );
  if (duplicate) {
    return { ok: true, state, entry: duplicate };
  }

  const entry: SchoolLessonEntry = {
    id: `${slugify(topic)}-${Date.now().toString(36)}`,
    topic,
    subject: subject || "General",
    loggedAt: new Date().toISOString(),
  };

  return {
    ok: true,
    entry,
    state: {
      ...state,
      schoolLessons: [entry, ...state.schoolLessons].slice(0, 12),
    },
  };
}

export function filterTasksForView(
  tasks: ReadonlyArray<StudyTaskItem>,
  mode: DashboardMode,
  selectedSubject: string
): StudyTaskItem[] {
  const byMode = tasks.filter(
    (task) => task.mode === mode || (mode === "daily" && task.source === "school_lesson")
  );
  if (selectedSubject === "ALL") {
    return byMode;
  }
  const bySubject = byMode.filter((task) => task.subject === selectedSubject);
  return bySubject.length > 0 ? bySubject : byMode;
}

/** Looks up a curated chapter (and its reviewed quick-check question) by its exact title. */
export function findCuratedChapter(title: string): CuratedChapter | null {
  for (const tier of Object.values(CHAPTER_BANK)) {
    for (const list of Object.values(tier)) {
      const hit = list.find((item) => item.title === title);
      if (hit) return hit;
    }
  }
  return null;
}
