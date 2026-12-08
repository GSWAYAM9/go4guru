import {
  isValidWhiteboardAction,
  type WhiteboardAction,
} from "@go4guru/whiteboard-schema";

export type WhiteboardTeachingLanguage =
  | "English"
  | "Hindi"
  | "Hinglish"
  | "Tamil"
  | "Telugu"
  | "Kannada"
  | "Spanish";

export type WhiteboardVoicePersona =
  | "Studio Tutor"
  | "Warm Mentor"
  | "Concise Coach";

export type WhiteboardSpeechInputLanguage =
  | "Detect language"
  | "English"
  | "Hindi"
  | "Tamil"
  | "Telugu"
  | "Spanish";

export interface WhiteboardPreferences {
  captionsEnabled: boolean;
  teachingLanguage: WhiteboardTeachingLanguage;
  voicePersona: WhiteboardVoicePersona;
  voiceSpeed: number;
  speechInputLanguage: WhiteboardSpeechInputLanguage;
  voiceMuted: boolean;
}

export interface WhiteboardCheckpoint {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface WhiteboardLessonSegment {
  id: string;
  stepNumber: number;
  title: string;
  spokenText: string;
  durationMs: number;
  noteSummary: string;
  formulaLatex?: string;
  keyTakeaway: string;
  actions: WhiteboardAction[];
  checkpoint?: WhiteboardCheckpoint;
}

export interface WhiteboardLesson {
  id: string;
  topic: string;
  displayTitle: string;
  subject: string;
  gradeLabel: string;
  estimatedMinutes: number;
  mode: "guided_ai" | "demo_offline";
  segments: WhiteboardLessonSegment[];
}

export interface LessonNoteEntry {
  id: string;
  role: "tutor" | "student" | "homework";
  title?: string;
  text: string;
  formulaLatex?: string;
  stepNumber?: number;
  createdAt: string;
}

export interface StudentStrokePoint {
  x: number;
  y: number;
}

export interface StudentBoardAnnotation {
  id: string;
  kind: "pen" | "highlighter" | "line" | "arrow" | "rect" | "circle" | "note";
  color: string;
  strokeWidth: number;
  points: StudentStrokePoint[];
  text?: string;
  createdAt: string;
}

export interface SavedWhiteboardSession {
  id: string;
  topic: string;
  displayTitle: string;
  subject: string;
  mode: "guided_ai" | "demo_offline";
  currentSegmentIndex: number;
  remainingSeconds: number;
  notes: LessonNoteEntry[];
  customActions: WhiteboardAction[];
  studentAnnotations: StudentBoardAnnotation[];
  updatedAt: string;
  /** Progress within the current board, so playback can continue mid-board. */
  segmentProgressMs?: number;
  /** The lesson being taught, so a reload resumes the same boards (ADR-028). */
  lesson?: WhiteboardLesson | null;
  /** Pause state, stamped by the server. */
  isPaused?: boolean;
  pausedAt?: string | null;
  pauseCount?: number;
  totalPausedSeconds?: number;
}

export interface PersistedWhiteboardState {
  preferences: WhiteboardPreferences;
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
}

export interface KaraokeCaptionState {
  words: string[];
  activeWordIndex: number;
  windowStart: number;
  windowEnd: number;
}

export const TEACHING_LANGUAGES: Array<{
  id: WhiteboardTeachingLanguage;
  nativeLabel: string;
  speechLang: string;
}> = [
  { id: "English", nativeLabel: "English", speechLang: "en-IN" },
  { id: "Hindi", nativeLabel: "हिन्दी (Hindi)", speechLang: "hi-IN" },
  { id: "Hinglish", nativeLabel: "Hinglish (English + Hindi)", speechLang: "en-IN" },
  { id: "Tamil", nativeLabel: "தமிழ் (Tamil)", speechLang: "ta-IN" },
  { id: "Telugu", nativeLabel: "తెలుగు (Telugu)", speechLang: "te-IN" },
  { id: "Kannada", nativeLabel: "ಕನ್ನಡ (Kannada)", speechLang: "kn-IN" },
  { id: "Spanish", nativeLabel: "Español (Spanish)", speechLang: "es-ES" },
];

export const VOICE_PERSONAS: Array<{
  id: WhiteboardVoicePersona;
  subtitle: string;
  pitch: number;
  baseRate: number;
}> = [
  {
    id: "Studio Tutor",
    subtitle: "Clear structured pacing for board derivations",
    pitch: 1.0,
    baseRate: 0.98,
  },
  {
    id: "Warm Mentor",
    subtitle: "Encouraging classroom voice with gentle pauses",
    pitch: 1.06,
    baseRate: 0.94,
  },
  {
    id: "Concise Coach",
    subtitle: "Crisp exam-focused delivery for quick revision",
    pitch: 0.95,
    baseRate: 1.08,
  },
];

export const SPEECH_INPUT_LANGUAGES: Array<{
  id: WhiteboardSpeechInputLanguage;
  bcp47: string;
}> = [
  { id: "Detect language", bcp47: "en-IN" },
  { id: "English", bcp47: "en-IN" },
  { id: "Hindi", bcp47: "hi-IN" },
  { id: "Tamil", bcp47: "ta-IN" },
  { id: "Telugu", bcp47: "te-IN" },
  { id: "Spanish", bcp47: "es-ES" },
];

export const DEFAULT_WHITEBOARD_PREFERENCES: WhiteboardPreferences = {
  captionsEnabled: true,
  teachingLanguage: "English",
  voicePersona: "Studio Tutor",
  voiceSpeed: 1,
  speechInputLanguage: "Detect language",
  voiceMuted: false,
};

export function createDefaultWhiteboardState(): PersistedWhiteboardState {
  return {
    preferences: { ...DEFAULT_WHITEBOARD_PREFERENCES },
    activeSession: null,
    recentSessions: [],
  };
}

export function formatSessionTimer(remainingSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(remainingSeconds) ? remainingSeconds : 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function getKaraokeCaptionState(
  text: string,
  progressRatio: number
): KaraokeCaptionState {
  const words = text
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  if (words.length === 0) {
    return { words: [], activeWordIndex: -1, windowStart: 0, windowEnd: 0 };
  }
  const clamped = Math.max(
    0,
    Math.min(0.9999, Number.isFinite(progressRatio) ? progressRatio : 0)
  );
  const activeWordIndex = Math.min(
    words.length - 1,
    Math.floor(clamped * words.length)
  );
  const windowSize = 18;
  const windowStart =
    words.length <= windowSize
      ? 0
      : Math.min(
          Math.max(0, activeWordIndex - 5),
          Math.max(0, words.length - windowSize)
        );
  const windowEnd = Math.min(words.length, windowStart + windowSize);
  return { words, activeWordIndex, windowStart, windowEnd };
}

export function buildSmoothSvgPath(points: StudentStrokePoint[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    const p = points[0];
    return `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} L ${(p.x + 0.5).toFixed(1)} ${(p.y + 0.5).toFixed(1)}`;
  }
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const curr = points[i];
    const next = points[i + 1];
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    d += ` Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}, ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

export function getStarterTopicsForProfile(
  gradeLabel?: string,
  subjects?: string[]
): Array<{ topic: string; subject: string; badge: string }> {
  const normalizedSubjects = new Set(
    (subjects ?? []).map((s) => s.toLowerCase())
  );

  const catalog: Array<{ topic: string; subject: string; badge: string }> = [
    { topic: "Real Numbers", subject: "Mathematics", badge: "Foundations" },
    {
      topic: "Chemical Reactions and Equations",
      subject: "Science",
      badge: "Balancing",
    },
    { topic: "Polynomials", subject: "Mathematics", badge: "Graphs" },
    { topic: "Photosynthesis", subject: "Science", badge: "Process" },
    {
      topic: "Quadratic Equations",
      subject: "Mathematics",
      badge: "Parabolas",
    },
    {
      topic: "Ohm's Law & Circuits",
      subject: "Physics",
      badge: "Lab Model",
    },
    { topic: "English skills", subject: "English", badge: "Writing" },
  ];

  if (normalizedSubjects.size === 0) {
    return catalog.slice(0, 6);
  }

  const prioritized = catalog.filter((item) => {
    const lower = item.subject.toLowerCase();
    if (normalizedSubjects.has(lower)) return true;
    if (lower === "physics" && normalizedSubjects.has("science")) return true;
    return false;
  });

  const rest = catalog.filter((item) => !prioritized.includes(item));
  const merged = [...prioritized, ...rest].slice(0, 6);

  if (gradeLabel && /11|12/.test(gradeLabel)) {
    return merged.map((item) =>
      item.topic === "Real Numbers"
        ? {
            topic: "Quadratic Equations",
            subject: "Mathematics",
            badge: "JEE / Boards",
          }
        : item
    );
  }
  return merged;
}

function localizeGreeting(
  studentName: string,
  topicTitle: string,
  language: WhiteboardTeachingLanguage
): string {
  const safeName = studentName.trim() || "there";
  switch (language) {
    case "Hindi":
      return `नमस्ते ${safeName}! आज हम ${topicTitle} को बोर्ड पर चित्र और समीकरण के साथ समझेंगे।`;
    case "Hinglish":
      return `Hello ${safeName}! Aaj hum ${topicTitle} ko step-by-step board par diagram aur examples ke saath samjhenge.`;
    case "Tamil":
      return `வணக்கம் ${safeName}! இன்று நாம் ${topicTitle} பாடத்தை படிப்படியாக பலகையில் கற்றுக்கொள்வோம்.`;
    case "Telugu":
      return `నమస్కారం ${safeName}! ఈరోజు మనం ${topicTitle} గురించి బోర్డుపై దశలవారీగా నేర్చుకుందాం.`;
    case "Kannada":
      return `ನಮಸ್ಕಾರ ${safeName}! ಇಂದು ನಾವು ${topicTitle} ವಿಷಯವನ್ನು ಹಂತ ಹಂತವಾಗಿ ಬೋರ್ಡ್‌ನಲ್ಲಿ ಕಲಿಯೋಣ.`;
    case "Spanish":
      return `¡Hola, ${safeName}! Hoy vamos a explorar ${topicTitle} paso a paso en la pizarra.`;
    default:
      return `Hello, ${safeName}! Today, we're going to explore ${topicTitle} step by step on the board.`;
  }
}

function makeAction(
  id: string,
  opcode: WhiteboardAction["opcode"],
  sequence: number,
  atMs: number,
  ariaSummary: string,
  payload: Record<string, unknown>
): WhiteboardAction {
  const candidate: WhiteboardAction = {
    id,
    opcode,
    sequence,
    at_ms: atMs,
    aria_summary: ariaSummary,
    payload,
  };
  if (!isValidWhiteboardAction(candidate)) {
    throw new Error(`Invalid whiteboard action generated: ${id}`);
  }
  return candidate;
}

function buildRealNumbersLesson(
  studentName: string,
  gradeLabel: string,
  language: WhiteboardTeachingLanguage,
  mode: "guided_ai" | "demo_offline"
): WhiteboardLesson {
  const greeting = localizeGreeting(studentName, "Real Numbers", language);
  return {
    id: `wb-real-numbers-${mode}`,
    topic: "Real Numbers",
    displayTitle: "Understanding Real Numbers",
    subject: "Mathematics",
    gradeLabel,
    estimatedMinutes: 30,
    mode,
    segments: [
      {
        id: "rn-seg-1",
        stepNumber: 1,
        title: "1. Try it first: Where Real Numbers Live",
        spokenText: `${greeting} Every point on the continuous number line belongs to the set of Real Numbers — split into Rational numbers you can write as fractions and Irrational numbers whose decimals never repeat.`,
        durationMs: 11000,
        noteSummary:
          "Real numbers (ℝ) unite Rational numbers (ℚ = p/q, q ≠ 0) and Irrational numbers (like √2 and π) so every point on the number line is accounted for.",
        formulaLatex: "\\mathbb{R} = \\mathbb{Q} \\cup (\\mathbb{R} \\setminus \\mathbb{Q})",
        keyTakeaway: "Every point on the number line is either rational or irrational.",
        actions: [
          makeAction("rn-title", "WRITE_TEXT", 1, 0, "Lesson title: Understanding Real Numbers", {
            x: 56,
            y: 62,
            text: "Understanding Real Numbers (ℝ)",
            fontSize: 28,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("rn-sub", "WRITE_TEXT", 2, 1200, "Subtitle explaining number line taxonomy", {
            x: 56,
            y: 94,
            text: "Every point on the continuous number line belongs to ℝ",
            fontSize: 15,
            color: "#475569",
          }),
          makeAction("rn-diagram", "DRAW_DIAGRAM", 3, 2800, "Hierarchy diagram of Real Numbers splitting into Rational and Irrational numbers", {
            nodes: [
              { id: "R", label: "Real Numbers (ℝ)", x: 350, y: 140, width: 220, height: 48, fill: "#EEF2FF", stroke: "#1D4ED8" },
              { id: "Q", label: "Rational (ℚ = p/q)", x: 130, y: 245, width: 220, height: 50, fill: "#ECFDF5", stroke: "#059669" },
              { id: "I", label: "Irrational (√2, π)", x: 540, y: 245, width: 220, height: 50, fill: "#FFF7ED", stroke: "#C2410C" },
              { id: "Z", label: "Integers (ℤ: ...-2,0,3)", x: 130, y: 345, width: 220, height: 46, fill: "#F8FAFC", stroke: "#475569" },
            ],
            edges: [
              { from: "R", to: "Q", label: "Terminating / Repeating" },
              { from: "R", to: "I", label: "Non-repeating" },
              { from: "Q", to: "Z", label: "q = 1" },
            ],
          }),
          makeAction("rn-f1", "INSERT_FORMULA", 4, 5800, "Set notation for real numbers", {
            x: 540,
            y: 340,
            latex: "\\mathbb{R} = \\mathbb{Q} \\cup \\mathbb{I}, \\quad \\mathbb{Q} \\cap \\mathbb{I} = \\emptyset",
          }),
        ],
      },
      {
        id: "rn-seg-2",
        stepNumber: 2,
        title: "2. Bottom line and plain words: Euclid's Lemma & Prime DNA",
        spokenText:
          "Step 2: Let's state the bottom line rule. Euclid's Division Lemma guarantees that for any positive integers a and b, there exist unique integers q and r such that a equals bq plus r, with remainder r strictly between zero and b.",
        durationMs: 12000,
        noteSummary:
          "Euclid's Division Lemma: For integers a and b (b > 0), a = bq + r (0 ≤ r < b). Fundamental Theorem of Arithmetic: Every composite number factors into primes uniquely.",
        formulaLatex: "a = bq + r \\quad (0 \\le r < b)",
        keyTakeaway: "Euclid's Lemma formalizes division and powers the Euclidean Algorithm for finding HCF.",
        actions: [
          makeAction("rn-clear-1", "ERASE", 5, 11000, "Clear intro diagram for lemma definition", {
            clear_all: true,
          }),
          makeAction("rn-s2-title", "WRITE_TEXT", 6, 11200, "Step 2 heading: Euclid's Division Lemma", {
            x: 56,
            y: 62,
            text: "Step 2: Euclid's Division Lemma & Prime Building Blocks",
            fontSize: 25,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("rn-lemma-card", "DRAW_SHAPE", 7, 12000, "Lemma Definition Box", {
            shape: "rect",
            x: 56,
            y: 110,
            width: 500,
            height: 120,
            fill: "#ECFDF5",
            stroke: "#059669",
            strokeWidth: 2,
            rx: 12,
          }),
          makeAction("rn-lemma-text", "WRITE_TEXT", 8, 12400, "Lemma Statement", {
            x: 76,
            y: 145,
            text: "Given positive integers a and b, there exist unique integers q and r satisfying:",
            fontSize: 14,
            fontWeight: "bold",
            color: "#065F46",
          }),
          makeAction("rn-lemma-formula", "INSERT_FORMULA", 9, 13200, "Lemma Formula", {
            x: 76,
            y: 175,
            latex: "a = bq + r, \\quad 0 \\le r < b",
          }),
        ],
      },
      {
        id: "rn-seg-3",
        stepNumber: 3,
        title: "3. Analogies, diagrams & structure: Prime Factor Tree",
        spokenText:
          "Step 3: The Fundamental Theorem of Arithmetic guarantees that every composite number factors into a unique product of primes — like the DNA of a number! Watch how 140 breaks down into primes on our factor tree.",
        durationMs: 13000,
        noteSummary:
          "Fundamental Theorem of Arithmetic: Every composite number has a unique prime factorization. HCF(a, b) * LCM(a, b) = a * b.",
        formulaLatex: "140 = 2^2 \\times 5 \\times 7 \\quad\\text{and}\\quad \\mathrm{HCF}(a,b) \\times \\mathrm{LCM}(a,b) = a \\times b",
        keyTakeaway: "Unique prime factorization lets us find HCF & LCM reliably.",
        actions: [
          makeAction("rn-tree", "DRAW_DIAGRAM", 10, 14000, "Factor tree breaking 140 into 2, 2, 5, and 7", {
            nodes: [
              { id: "n140", label: "140", x: 185, y: 112, width: 100, height: 42, fill: "#EEF2FF", stroke: "#1D4ED8" },
              { id: "n2a", label: "2 (Prime)", x: 85, y: 196, width: 110, height: 40, fill: "#ECFDF5", stroke: "#059669" },
              { id: "n70", label: "70", x: 265, y: 196, width: 100, height: 40, fill: "#F8FAFC", stroke: "#475569" },
              { id: "n2b", label: "2 (Prime)", x: 175, y: 280, width: 110, height: 40, fill: "#ECFDF5", stroke: "#059669" },
              { id: "n35", label: "35", x: 345, y: 280, width: 100, height: 40, fill: "#F8FAFC", stroke: "#475569" },
              { id: "n5", label: "5 (Prime)", x: 265, y: 364, width: 110, height: 40, fill: "#ECFDF5", stroke: "#059669" },
              { id: "n7", label: "7 (Prime)", x: 420, y: 364, width: 110, height: 40, fill: "#ECFDF5", stroke: "#059669" },
            ],
            edges: [
              { from: "n140", to: "n2a" },
              { from: "n140", to: "n70" },
              { from: "n70", to: "n2b" },
              { from: "n70", to: "n35" },
              { from: "n35", to: "n5" },
              { from: "n35", to: "n7" },
            ],
          }),
          makeAction("rn-box", "DRAW_SHAPE", 11, 15000, "Key identity card for HCF and LCM", {
            shape: "rect",
            x: 540,
            y: 120,
            width: 340,
            height: 215,
            fill: "#FFFBEB",
            stroke: "#D97706",
            strokeWidth: 2,
            rx: 14,
          }),
          makeAction("rn-box-label", "WRITE_TEXT", 12, 15400, "Worked formula box heading", {
            x: 564,
            y: 156,
            text: "Board Formula & Worked Pair",
            fontSize: 16,
            fontWeight: "bold",
            color: "#92400E",
          }),
          makeAction("rn-f2", "INSERT_FORMULA", 13, 16000, "Prime factorization of 140", {
            x: 564,
            y: 184,
            latex: "140 = 2^2 \\times 5^1 \\times 7^1",
          }),
          makeAction("rn-f3", "INSERT_FORMULA", 14, 17000, "HCF times LCM identity", {
            x: 564,
            y: 248,
            latex: "\\mathrm{HCF}(a,b) \\times \\mathrm{LCM}(a,b) = a \\times b",
          }),
        ],
      },
      {
        id: "rn-seg-4",
        stepNumber: 4,
        title: "4. Worked examples & derivations: Proving √2 is Irrational",
        spokenText:
          "Step 4: Now for the classic CBSE/Board derivation: proving √2 is irrational. We use proof by contradiction. Assume √2 is rational as p/q in lowest terms. Squaring gives p² = 2q², proving p is even. Substituting p = 2k shows q is also even — contradicting that p and q were co-prime!",
        durationMs: 14000,
        noteSummary:
          "Proof by contradiction: Assume √2 = p/q with gcd(p, q) = 1. Then 2q² = p², so 2 | p. Put p = 2k ⇒ q² = 2k², so 2 | q. Contradiction! Hence √2 is irrational.",
        formulaLatex: "\\sqrt{2} = \\frac{p}{q} \\implies p^2 = 2q^2 \\implies 2 \\mid p \\text{ and } 2 \\mid q \\; (\\text{Contradiction!})",
        keyTakeaway: "If a prime divides p², it must divide p — forcing both to share a common factor.",
        actions: [
          makeAction("rn-clear-2", "ERASE", 15, 23000, "Clear board for contradiction derivation", {
            clear_all: true,
          }),
          makeAction("rn-s4-title", "WRITE_TEXT", 16, 23200, "Step 4 heading: Proving root 2 is irrational", {
            x: 56,
            y: 62,
            text: "Step 4: Classic Proof by Contradiction — Why √2 ∉ ℚ",
            fontSize: 24,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("rn-p1", "INSERT_FORMULA", 17, 24200, "Step 1 assumption root 2 equals p over q", {
            x: 64,
            y: 108,
            latex: "\\text{1. Assume } \\sqrt{2} = \\frac{p}{q}, \\quad \\gcd(p, q) = 1",
          }),
          makeAction("rn-p2", "INSERT_FORMULA", 18, 26000, "Step 2 square both sides", {
            x: 64,
            y: 186,
            latex: "\\text{2. Square both sides: } p^2 = 2q^2 \\implies 2 \\mid p",
          }),
          makeAction("rn-p3", "INSERT_FORMULA", 19, 28000, "Step 3 substitute p equals 2k", {
            x: 64,
            y: 264,
            latex: "\\text{3. Put } p = 2k \\implies 4k^2 = 2q^2 \\implies q^2 = 2k^2 \\implies 2 \\mid q",
          }),
          makeAction("rn-contra", "DRAW_SHAPE", 20, 30400, "Contradiction conclusion box", {
            shape: "rect",
            x: 560,
            y: 270,
            width: 315,
            height: 122,
            fill: "#FEF2F2",
            stroke: "#DC2626",
            strokeWidth: 2,
            rx: 14,
          }),
          makeAction("rn-contra-text", "WRITE_TEXT", 21, 30800, "Contradiction explanation", {
            x: 582,
            y: 310,
            text: "Both p & q share factor 2!",
            fontSize: 17,
            fontWeight: "bold",
            color: "#991B1B",
          }),
        ],
      },
      {
        id: "rn-seg-5",
        stepNumber: 5,
        title: "5. Check you were understood: Decimals & HCF Mastery",
        spokenText:
          "Step 5: Checkpoint time! Let's test your conceptual grip with a practice question on prime factorization and HCF. Look at the question on the right and pick your answer!",
        durationMs: 12000,
        noteSummary:
          "Practice Checkpoint: HCF is the product of smallest powers of each common prime. Decimal terminating condition: q = 2^n * 5^m.",
        formulaLatex: "q = 2^n \\times 5^m \\iff \\text{Terminating decimal}",
        keyTakeaway: "Rational number p/q has a terminating decimal if and only if q factors into only 2s and 5s.",
        actions: [
          makeAction("rn-check-header", "WRITE_TEXT", 22, 0, "Checkpoint Header", {
            x: 56,
            y: 420,
            text: "Practice Checkpoint: Test your understanding in the right pane!",
            fontSize: 16,
            fontWeight: "bold",
            color: "#4338CA",
          }),
        ],
        checkpoint: {
          question: "Using prime factorization, what is the HCF of 24 (2³ × 3) and 36 (2² × 3²)?",
          options: ["6", "12", "18", "72"],
          correctIndex: 1,
          explanation:
            "Take the smallest power of each common prime: 2² × 3¹ = 4 × 3 = 12.",
        },
      },
    ],
  };
}

function buildQuadraticLesson(
  studentName: string,
  gradeLabel: string,
  language: WhiteboardTeachingLanguage,
  mode: "guided_ai" | "demo_offline"
): WhiteboardLesson {
  const greeting = localizeGreeting(studentName, "Quadratic Equations", language);
  return {
    id: `wb-quadratic-${mode}`,
    topic: "Quadratic Equations",
    displayTitle: "Quadratic Equations & Parabolas",
    subject: "Mathematics",
    gradeLabel,
    estimatedMinutes: 30,
    mode,
    segments: [
      {
        id: "qe-seg-1",
        stepNumber: 1,
        title: "Shape of a Parabola & Roots",
        spokenText: `${greeting} Every quadratic ax² + bx + c = 0 draws a symmetric U-shaped parabola. Wherever that curve crosses the x-axis, those x-values are the roots of the equation!`,
        durationMs: 11000,
        noteSummary:
          "Standard form: ax² + bx + c = 0 (a ≠ 0). For y = x² − 2x − 3, the parabola opens upward with vertex at (1, −4) and crosses the x-axis at x = −1 and x = 3.",
        formulaLatex: "y = x^2 - 2x - 3 = (x - 3)(x + 1)",
        keyTakeaway: "Real roots are the exact x-intercepts of the parabola.",
        actions: [
          makeAction("qe-title", "WRITE_TEXT", 1, 0, "Lesson title: Quadratic Equations and Parabolas", {
            x: 56,
            y: 58,
            text: "Quadratic Equations: Visualising Roots on a Parabola",
            fontSize: 25,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("qe-graph", "DRAW_GRAPH", 2, 1600, "Parabola graph of y equals x squared minus 2x minus 3 with roots at minus 1 and 3", {
            x: 60,
            y: 100,
            width: 470,
            height: 310,
            xMin: -3,
            xMax: 5,
            yMin: -5,
            yMax: 6,
            xLabel: "x",
            yLabel: "y = x² − 2x − 3",
            stroke: "#1D4ED8",
            points: [
              { x: -2, y: 5 },
              { x: -1, y: 0 },
              { x: 0, y: -3 },
              { x: 1, y: -4 },
              { x: 2, y: -3 },
              { x: 3, y: 0 },
              { x: 4, y: 5 },
            ],
            highlights: [
              { x: -1, y: 0, label: "Root (-1, 0)", color: "#059669" },
              { x: 3, y: 0, label: "Root (3, 0)", color: "#059669" },
              { x: 1, y: -4, label: "Vertex (1, -4)", color: "#C2410C" },
            ],
          }),
          makeAction("qe-f1", "INSERT_FORMULA", 3, 4200, "Factored form of the quadratic", {
            x: 560,
            y: 120,
            latex: "x^2 - 2x - 3 = 0",
          }),
          makeAction("qe-f2", "INSERT_FORMULA", 4, 6200, "Factored roots", {
            x: 560,
            y: 196,
            latex: "(x - 3)(x + 1) = 0 \\implies x = 3,\\; -1",
          }),
          makeAction("qe-note", "WRITE_TEXT", 5, 8200, "Symmetry axis note", {
            x: 560,
            y: 288,
            text: "Axis of symmetry: x = -b / 2a = 1",
            fontSize: 15,
            fontWeight: "bold",
            color: "#059669",
          }),
        ],
      },
      {
        id: "qe-seg-2",
        stepNumber: 2,
        title: "The Discriminant Detective (D = b² − 4ac)",
        spokenText:
          "Before even solving, one tiny expression inside the square root tells us how many real roots exist: the Discriminant, D = b² minus 4ac. Positive means two distinct crossings, zero means the vertex kisses the x-axis, and negative means no real x-crossing.",
        durationMs: 12000,
        noteSummary:
          "Quadratic Formula: x = (−b ± √(b² − 4ac)) / 2a. Discriminant D > 0 gives 2 distinct real roots; D = 0 gives 2 equal real roots; D < 0 gives no real roots.",
        formulaLatex: "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}, \\qquad D = b^2 - 4ac",
        keyTakeaway: "Check D = b² − 4ac first to predict the exact nature of roots.",
        actions: [
          makeAction("qe-clear", "ERASE", 6, 11000, "Clear parabola for discriminant board", {
            clear_all: true,
          }),
          makeAction("qe-s2-title", "WRITE_TEXT", 7, 11200, "Step 2 heading: Quadratic Formula and Discriminant", {
            x: 56,
            y: 58,
            text: "Step 2: Quadratic Formula & Discriminant (D)",
            fontSize: 25,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("qe-qf", "INSERT_FORMULA", 8, 12200, "Quadratic formula", {
            x: 64,
            y: 102,
            latex: "x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}",
          }),
          makeAction("qe-cases", "DRAW_DIAGRAM", 9, 14200, "Three discriminant outcomes diagram", {
            nodes: [
              { id: "d", label: "Discriminant D = b² − 4ac", x: 320, y: 185, width: 260, height: 48, fill: "#EEF2FF", stroke: "#1D4ED8" },
              { id: "pos", label: "D > 0: 2 Distinct Real Roots", x: 52, y: 300, width: 245, height: 54, fill: "#ECFDF5", stroke: "#059669" },
              { id: "zero", label: "D = 0: 1 Repeated Root", x: 332, y: 300, width: 235, height: 54, fill: "#FFFBEB", stroke: "#D97706" },
              { id: "neg", label: "D < 0: No Real Roots", x: 602, y: 300, width: 245, height: 54, fill: "#FEF2F2", stroke: "#DC2626" },
            ],
            edges: [
              { from: "d", to: "pos" },
              { from: "d", to: "zero" },
              { from: "d", to: "neg" },
            ],
          }),
          makeAction("qe-hl", "HIGHLIGHT", 10, 17800, "Highlight quadratic formula", {
            target_id: "qe-qf",
            color: "#1D4ED8",
          }),
        ],
        checkpoint: {
          question: "For 2x² − 4x + 2 = 0, what is the discriminant D and what does it mean?",
          options: [
            "D = 16 → two distinct real roots",
            "D = 0 → two equal (repeated) real roots",
            "D = −8 → no real roots",
            "D = 4 → two irrational roots",
          ],
          correctIndex: 1,
          explanation:
            "D = (−4)² − 4(2)(2) = 16 − 16 = 0, so the parabola touches the x-axis at exactly one point (x = 1).",
        },
      },
    ],
  };
}

function buildChemicalReactionsLesson(
  studentName: string,
  gradeLabel: string,
  language: WhiteboardTeachingLanguage,
  mode: "guided_ai" | "demo_offline"
): WhiteboardLesson {
  const greeting = localizeGreeting(
    studentName,
    "Chemical Reactions and Equations",
    language
  );
  return {
    id: `wb-chem-reactions-${mode}`,
    topic: "Chemical Reactions and Equations",
    displayTitle: "Chemical Reactions & Balancing",
    subject: "Science",
    gradeLabel,
    estimatedMinutes: 30,
    mode,
    segments: [
      {
        id: "cr-seg-1",
        stepNumber: 1,
        title: "Conservation of Mass on the Board",
        spokenText: `${greeting} In every chemical reaction, atoms are never created or destroyed — they only rearrange partners. That is why we balance equations by adjusting coefficients in front, never changing chemical subscripts!`,
        durationMs: 11500,
        noteSummary:
          "Law of Conservation of Mass: total atoms of each element on the reactant side must equal total atoms on the product side. Balance by changing coefficients only.",
        formulaLatex: "3\\mathrm{Fe}(s) + 4\\mathrm{H_2O}(g) \\longrightarrow \\mathrm{Fe_3O_4}(s) + 4\\mathrm{H_2}(g)",
        keyTakeaway: "Change coefficients in front — never touch subscripts inside formulas.",
        actions: [
          makeAction("cr-title", "WRITE_TEXT", 1, 0, "Lesson title: Balancing Chemical Equations", {
            x: 56,
            y: 58,
            text: "Chemical Reactions & Step-by-Step Balancing",
            fontSize: 26,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("cr-unbal", "INSERT_FORMULA", 2, 1600, "Unbalanced skeletal equation of iron and steam", {
            x: 64,
            y: 102,
            latex: "\\text{Skeletal: } \\mathrm{Fe} + \\mathrm{H_2O} \\longrightarrow \\mathrm{Fe_3O_4} + \\mathrm{H_2}",
          }),
          makeAction("cr-diag", "DRAW_DIAGRAM", 3, 3800, "Atom balance tracker showing Iron, Oxygen, and Hydrogen counts", {
            nodes: [
              { id: "lhs", label: "Reactants: 3 Fe, 4 O, 8 H", x: 75, y: 215, width: 270, height: 58, fill: "#EEF2FF", stroke: "#1D4ED8" },
              { id: "arrow", label: "Conservation of Mass", x: 385, y: 215, width: 190, height: 58, fill: "#FFFBEB", stroke: "#D97706" },
              { id: "rhs", label: "Products: 3 Fe, 4 O, 8 H", x: 615, y: 215, width: 265, height: 58, fill: "#ECFDF5", stroke: "#059669" },
            ],
            edges: [
              { from: "lhs", to: "arrow", label: "Equal atoms" },
              { from: "arrow", to: "rhs", label: "Balanced" },
            ],
          }),
          makeAction("cr-bal", "INSERT_FORMULA", 4, 6500, "Balanced chemical equation", {
            x: 64,
            y: 315,
            latex: "\\text{Balanced: } 3\\mathrm{Fe}(s) + 4\\mathrm{H_2O}(g) \\longrightarrow \\mathrm{Fe_3O_4}(s) + 4\\mathrm{H_2}(g)",
          }),
          makeAction("cr-hl", "HIGHLIGHT", 5, 8500, "Highlight balanced equation", {
            target_id: "cr-bal",
            color: "#059669",
          }),
        ],
        checkpoint: {
          question: "When balancing H₂ + O₂ → H₂O, why can we NOT write H₂ + O₂ → H₂O₂?",
          options: [
            "Because oxygen cannot bond with hydrogen twice",
            "Because changing subscripts changes the substance itself (water becomes hydrogen peroxide)",
            "Because coefficients must always be odd numbers",
            "Because gases cannot be balanced",
          ],
          correctIndex: 1,
          explanation:
            "H₂O₂ is hydrogen peroxide, a completely different chemical! Always place coefficients in front: 2H₂ + O₂ → 2H₂O.",
        },
      },
      {
        id: "cr-seg-2",
        stepNumber: 2,
        title: "Four Major Types of Reactions",
        spokenText:
          "Once you can balance atoms, you can spot the 4 signature reaction patterns on sight: Combination builds one product, Decomposition breaks one reactant apart, Displacement swaps a more reactive element in, and Double Displacement exchanges ions.",
        durationMs: 11000,
        noteSummary:
          "Reaction taxonomy: Combination (A + B → AB), Decomposition (AB → A + B), Displacement (A + BC → AC + B), Double Displacement (AB + CD → AD + CB).",
        formulaLatex: "\\mathrm{Zn}(s) + \\mathrm{CuSO_4}(aq) \\longrightarrow \\mathrm{ZnSO_4}(aq) + \\mathrm{Cu}(s)",
        keyTakeaway: "Match reactants and products to the A/B partner pattern to identify reaction type quickly.",
        actions: [
          makeAction("cr-clear", "ERASE", 6, 11500, "Clear board for reaction types", {
            clear_all: true,
          }),
          makeAction("cr-s2-title", "WRITE_TEXT", 7, 11700, "Four reaction types heading", {
            x: 56,
            y: 58,
            text: "Step 2: Spotting the 4 Core Reaction Patterns",
            fontSize: 25,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("cr-types", "DRAW_DIAGRAM", 8, 12800, "Four reaction types diagram", {
            nodes: [
              { id: "comb", label: "Combination: A + B → AB", x: 70, y: 128, width: 350, height: 52, fill: "#EEF2FF", stroke: "#1D4ED8" },
              { id: "decomp", label: "Decomposition: AB → A + B", x: 485, y: 128, width: 355, height: 52, fill: "#FFF7ED", stroke: "#C2410C" },
              { id: "disp", label: "Displacement: A + BC → AC + B", x: 70, y: 235, width: 350, height: 52, fill: "#ECFDF5", stroke: "#059669" },
              { id: "ddisp", label: "Double Disp: AB + CD → AD + CB", x: 485, y: 235, width: 355, height: 52, fill: "#F5F3FF", stroke: "#4F46E5" },
            ],
            edges: [
              { from: "comb", to: "decomp", label: "Reverse" },
              { from: "disp", to: "ddisp", label: "Ion swap" },
            ],
          }),
          makeAction("cr-ex", "INSERT_FORMULA", 9, 16500, "Zinc displacing copper example", {
            x: 110,
            y: 332,
            latex: "\\mathrm{Zn}(s) + \\mathrm{CuSO_4}(aq) \\longrightarrow \\mathrm{ZnSO_4}(aq) + \\mathrm{Cu}(s)",
          }),
        ],
      },
    ],
  };
}

function buildPhotosynthesisLesson(
  studentName: string,
  gradeLabel: string,
  language: WhiteboardTeachingLanguage,
  mode: "guided_ai" | "demo_offline"
): WhiteboardLesson {
  const greeting = localizeGreeting(studentName, "Photosynthesis", language);
  return {
    id: `wb-photosynthesis-${mode}`,
    topic: "Photosynthesis",
    displayTitle: "How Photosynthesis Works",
    subject: "Science",
    gradeLabel,
    estimatedMinutes: 30,
    mode,
    segments: [
      {
        id: "ps-seg-1",
        stepNumber: 1,
        title: "Inside the Leaf Solar Factory",
        spokenText: `${greeting} Inside tiny green organelles called chloroplasts, chlorophyll captures sunlight to turn carbon dioxide from the air and water from the roots into energy-rich glucose and fresh oxygen.`,
        durationMs: 11500,
        noteSummary:
          "Photosynthesis converts light energy into chemical energy inside chloroplasts: 6CO₂ + 6H₂O —(light, chlorophyll)→ C₆H₁₂O₆ + 6O₂.",
        formulaLatex: "6\\mathrm{CO_2} + 6\\mathrm{H_2O} \\xrightarrow{\\text{Sunlight, Chlorophyll}} \\mathrm{C_6H_{12}O_6} + 6\\mathrm{O_2}",
        keyTakeaway: "Inputs: CO₂ + H₂O + Sunlight → Outputs: Glucose + O₂.",
        actions: [
          makeAction("ps-title", "WRITE_TEXT", 1, 0, "Lesson title: Photosynthesis", {
            x: 56,
            y: 58,
            text: "Photosynthesis: Converting Sunlight into Glucose",
            fontSize: 25,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("ps-diag", "DRAW_DIAGRAM", 2, 1800, "Chloroplast inputs and outputs process diagram", {
            nodes: [
              { id: "sun", label: "Sunlight + Chlorophyll", x: 64, y: 120, width: 220, height: 48, fill: "#FFFBEB", stroke: "#D97706" },
              { id: "co2", label: "6 CO₂ (via Stomata)", x: 64, y: 196, width: 220, height: 48, fill: "#EEF2FF", stroke: "#1D4ED8" },
              { id: "h2o", label: "6 H₂O (via Xylem)", x: 64, y: 272, width: 220, height: 48, fill: "#ECFEFF", stroke: "#0891B2" },
              { id: "chloro", label: "Chloroplast (Thylakoid & Stroma)", x: 348, y: 190, width: 235, height: 64, fill: "#ECFDF5", stroke: "#059669" },
              { id: "gluc", label: "C₆H₁₂O₆ (Glucose)", x: 648, y: 146, width: 215, height: 50, fill: "#FEF3C7", stroke: "#B45309" },
              { id: "o2", label: "6 O₂ (Released)", x: 648, y: 244, width: 215, height: 50, fill: "#ECFDF5", stroke: "#047857" },
            ],
            edges: [
              { from: "sun", to: "chloro" },
              { from: "co2", to: "chloro" },
              { from: "h2o", to: "chloro" },
              { from: "chloro", to: "gluc", label: "Food" },
              { from: "chloro", to: "o2", label: "By-product" },
            ],
          }),
          makeAction("ps-eq", "INSERT_FORMULA", 3, 5200, "Balanced photosynthesis equation", {
            x: 84,
            y: 350,
            latex: "6\\mathrm{CO_2} + 6\\mathrm{H_2O} \\xrightarrow{\\text{Light + Chlorophyll}} \\mathrm{C_6H_{12}O_6} + 6\\mathrm{O_2}",
          }),
        ],
        checkpoint: {
          question: "Where does the oxygen (O₂) released during photosynthesis come from?",
          options: [
            "Splitting of water (H₂O) during the light reaction",
            "Breaking apart glucose molecules",
            "Directly from nitrogen in the soil",
            "From stomata closing at night",
          ],
          correctIndex: 0,
          explanation:
            "Photolysis splits H₂O in the light-dependent stage inside thylakoids, releasing O₂ gas.",
        },
      },
      {
        id: "ps-seg-2",
        stepNumber: 2,
        title: "Light Reaction vs. Calvin Cycle",
        spokenText:
          "Photosynthesis actually runs in two coordinated shifts: the Light-Dependent Reaction in thylakoids charges up ATP and NADPH batteries, and the Calvin Cycle in the stroma uses those batteries to fix CO₂ into glucose!",
        durationMs: 10500,
        noteSummary:
          "Two stages: (1) Light Reaction in thylakoid membranes splits H₂O and generates ATP + NADPH; (2) Light-Independent Calvin Cycle in the stroma uses ATP + NADPH to reduce CO₂ into glucose.",
        keyTakeaway: "Thylakoids make ATP/NADPH energy carriers; Stroma builds sugar from CO₂.",
        actions: [
          makeAction("ps-clear", "ERASE", 4, 11500, "Clear board for two-stage diagram", {
            clear_all: true,
          }),
          makeAction("ps-s2-title", "WRITE_TEXT", 5, 11700, "Step 2 heading: Two stages of photosynthesis", {
            x: 56,
            y: 58,
            text: "Step 2: Two Stages — Light Reaction → Calvin Cycle",
            fontSize: 25,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("ps-stage-diag", "DRAW_DIAGRAM", 6, 13000, "Light reaction feeding ATP and NADPH into Calvin Cycle", {
            nodes: [
              { id: "light", label: "1. Light Reaction (Thylakoids)\nSplits H₂O → Releases O₂", x: 75, y: 155, width: 320, height: 82, fill: "#FFFBEB", stroke: "#D97706" },
              { id: "calvin", label: "2. Calvin Cycle (Stroma)\nFixes CO₂ → Builds Glucose", x: 515, y: 155, width: 320, height: 82, fill: "#ECFDF5", stroke: "#059669" },
            ],
            edges: [
              { from: "light", to: "calvin", label: "ATP + NADPH" },
            ],
          }),
          makeAction("ps-takeaway", "WRITE_TEXT", 7, 16500, "Summary note about stomata", {
            x: 75,
            y: 298,
            text: "Exam Tip: Guard cells open stomata in daylight to admit CO₂ while limiting water loss.",
            fontSize: 16,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
        ],
      },
    ],
  };
}

function buildGenericTopicLesson(
  rawTopic: string,
  studentName: string,
  gradeLabel: string,
  language: WhiteboardTeachingLanguage,
  mode: "guided_ai" | "demo_offline"
): WhiteboardLesson {
  const cleanTopic = rawTopic.trim() || "Real Numbers";
  const lower = cleanTopic.toLowerCase();
  const subject =
    /polynom|trigon|geometr|algebra|calculus|statist|probab|triangle|circle|matrix|vector|number/.test(lower)
      ? "Mathematics"
      : /ohm|circuit|force|motion|light|optic|magnet|energy|wave|electric|gravity/.test(lower)
        ? "Physics"
        : /acid|base|metal|carbon|atom|mole|periodic|bond|chem/.test(lower)
          ? "Chemistry"
          : /cell|dna|respir|heart|brain|heredit|ecolog|bio|plant/.test(lower)
            ? "Biology"
            : /english|grammar|essay|poem|writing|comprehension|literature/.test(lower)
              ? "English"
              : "STEM Studio";

  const greeting = localizeGreeting(studentName, cleanTopic, language);
  const formula =
    subject === "Physics"
      ? "V = I \\cdot R \\quad\\Longleftrightarrow\\quad I = \\frac{V}{R}"
      : subject === "Mathematics"
        ? "P(x) = a_n x^n + a_{n-1} x^{n-1} + \\dots + a_0"
        : subject === "Chemistry"
          ? "\\text{Reactants} \\longrightarrow \\text{Products} \\; (\\Delta m = 0)"
          : undefined;

  return {
    id: `wb-topic-${cleanTopic.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 32)}-${mode}`,
    topic: cleanTopic,
    displayTitle: `Understanding ${cleanTopic}`,
    subject,
    gradeLabel,
    estimatedMinutes: 30,
    mode,
    segments: [
      {
        id: "gen-seg-1",
        stepNumber: 1,
        title: `Core Concept Map: ${cleanTopic}`,
        spokenText: `${greeting} Let's map out the big idea behind ${cleanTopic} first: what it means, how its parts connect, and why it shows up in exams and real life.`,
        durationMs: 11000,
        noteSummary: `Core mental model for ${cleanTopic}: break the topic into (1) Definition & visual intuition, (2) Key rule or relationship, and (3) Worked exam application.`,
        formulaLatex: formula,
        keyTakeaway: `Master the visual relationship behind ${cleanTopic} before memorizing formulas.`,
        actions: [
          makeAction("gen-title", "WRITE_TEXT", 1, 0, `Lesson title: Understanding ${cleanTopic}`, {
            x: 56,
            y: 58,
            text: `Understanding ${cleanTopic}`,
            fontSize: 27,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("gen-sub", "WRITE_TEXT", 2, 1200, `Subject and grade subtitle`, {
            x: 56,
            y: 92,
            text: `${subject} · ${gradeLabel} · Structured Visual Walkthrough`,
            fontSize: 15,
            color: "#475569",
          }),
          makeAction("gen-map", "DRAW_DIAGRAM", 3, 2500, `Three-pillar concept map for ${cleanTopic}`, {
            nodes: [
              { id: "core", label: cleanTopic.slice(0, 28), x: 325, y: 132, width: 255, height: 50, fill: "#EEF2FF", stroke: "#1D4ED8" },
              { id: "def", label: "1. Core Meaning & Intuition", x: 62, y: 248, width: 235, height: 54, fill: "#ECFDF5", stroke: "#059669" },
              { id: "rule", label: "2. Governing Rule / Pattern", x: 332, y: 248, width: 240, height: 54, fill: "#FFFBEB", stroke: "#D97706" },
              { id: "app", label: "3. Worked Exam Problem", x: 608, y: 248, width: 235, height: 54, fill: "#FFF7ED", stroke: "#C2410C" },
            ],
            edges: [
              { from: "core", to: "def" },
              { from: "core", to: "rule" },
              { from: "core", to: "app" },
            ],
          }),
          ...(formula
            ? [
                makeAction("gen-f1", "INSERT_FORMULA", 4, 5800, `Key equation for ${cleanTopic}`, {
                  x: 220,
                  y: 344,
                  latex: formula,
                }),
              ]
            : [
                makeAction("gen-claim", "WRITE_TEXT", 4, 5800, "Structured argument takeaway", {
                  x: 110,
                  y: 356,
                  text: "Structure Tip: State your main idea → back it with evidence → explain the link clearly.",
                  fontSize: 16,
                  fontWeight: "bold",
                  color: "#0A48CD",
                }),
              ]),
        ],
      },
      {
        id: "gen-seg-2",
        stepNumber: 2,
        title: `Visual Model & Worked Example`,
        spokenText: `Now let's test ${cleanTopic} with a concrete visual curve and worked example. Notice how changing the input creates a predictable, proportional response — use this check to catch sign or unit mistakes fast!`,
        durationMs: 11500,
        noteSummary: `Worked walkthrough for ${cleanTopic}: verify known values first, apply the governing relationship step by step, and double-check units/bounds on the final answer.`,
        keyTakeaway: "Write given values → pick the matching relation → verify your final step.",
        actions: [
          makeAction("gen-clear", "ERASE", 5, 11000, "Clear board for worked graph and checklist", {
            clear_all: true,
          }),
          makeAction("gen-s2-title", "WRITE_TEXT", 6, 11200, "Worked walkthrough heading", {
            x: 56,
            y: 58,
            text: `Step 2: Visual Model & Exam Strategy — ${cleanTopic}`,
            fontSize: 23,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("gen-graph", "DRAW_GRAPH", 7, 12500, `Trend relationship graph for ${cleanTopic}`, {
            x: 60,
            y: 100,
            width: 450,
            height: 290,
            xMin: 0,
            xMax: 6,
            yMin: 0,
            yMax: 12,
            xLabel: "Input (x)",
            yLabel: "Response f(x)",
            stroke: "#1D4ED8",
            points: [
              { x: 0, y: 0 },
              { x: 1, y: 2 },
              { x: 2, y: 4 },
              { x: 3, y: 6 },
              { x: 4, y: 8 },
              { x: 5, y: 10 },
            ],
            highlights: [
              { x: 2, y: 4, label: "Check (2, 4)", color: "#059669" },
              { x: 4, y: 8, label: "Double (4, 8)", color: "#C2410C" },
            ],
          }),
          makeAction("gen-box", "DRAW_SHAPE", 8, 14800, "Three-step solution card", {
            shape: "rect",
            x: 545,
            y: 105,
            width: 335,
            height: 265,
            fill: "#F8FAFC",
            stroke: "#1D4ED8",
            strokeWidth: 2,
            rx: 14,
          }),
          makeAction("gen-b1", "WRITE_TEXT", 9, 15200, "Checklist step 1", {
            x: 568,
            y: 145,
            text: "1. List Given & Target clearly",
            fontSize: 16,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("gen-b2", "WRITE_TEXT", 10, 16200, "Checklist step 2", {
            x: 568,
            y: 192,
            text: "2. Sketch a quick diagram first",
            fontSize: 15,
            color: "#334155",
          }),
          makeAction("gen-b3", "WRITE_TEXT", 11, 17200, "Checklist step 3", {
            x: 568,
            y: 238,
            text: "3. Substitute values step-by-step",
            fontSize: 15,
            color: "#334155",
          }),
          makeAction("gen-b4", "WRITE_TEXT", 12, 18200, "Checklist step 4", {
            x: 568,
            y: 288,
            text: "4. Sanity-check signs & units",
            fontSize: 15,
            fontWeight: "bold",
            color: "#059669",
          }),
        ],
        checkpoint: {
          question: `What is the best first habit when solving a tough exam problem on ${cleanTopic}?`,
          options: [
            "Guess the final number immediately",
            "Write the given quantities and draw a quick visual sketch before calculating",
            "Skip units until the end",
            "Memorize answers without checking steps",
          ],
          correctIndex: 1,
          explanation:
            "Organizing known facts and sketching the relationship prevents careless sign and concept mistakes.",
        },
      },
    ],
  };
}

export function inferSubjectFromTopic(
  topic: string,
  fallbackSubject: string = "Science"
): string {
  const lower = topic.trim().toLowerCase();
  // Keywords match at the START of a word only, so e.g. "rotational" is not read as "rational".
  // Checked most-specific first: Chemistry → Biology → Physics → Mathematics → Social Science.
  const rules: Array<[string, RegExp]> = [
    [
      "Chemistry",
      /\b(crystal field|ligand|octahedral|tetrahedral|cfse|hybridi[sz]ation|vsepr|chemical|reaction|acid|bases?\b|salt|metals?\b|non-metal|carbon|atom|molecul|periodic|bond|mole\b|moles\b|solution|electrochem|organic|inorganic|sn1|sn2|alkane|alkene|alkyne|alcohol|aldehyde|ketone|carboxyl|amine|polymer|isomer|stoichiometr|equilibri|thermochem|redox|hydrocarbon|coordination compound|biomolecul|haloalkane|haloarene|p-block|d-block|s-block|chemical kinetics|surface chemistry)/,
    ],
    [
      "Biology",
      /\b(hardy|allele|population genetic|cardiac|ecg|pulmonary|nephron|renal|neural|synap|photosynth|cells?\b|life process|reproduc|heredit|inherit|mendel|genetic|genes?\b|dna|rna|evolution|respiration|circulation|digest|heart|brain|eyes?\b|plant|ecolog|ecosystem|organism|nutrition|excret|kidney|hormon|neur|tissue|biodivers|microb|blood|immun|biotech|human health|enzyme)/,
    ],
    [
      "Physics",
      /\b(motion|force|newton|inertia|gravit|light|optic|current|electric|circuit|magnet|wave|energy|work\b|kinematic|thermodynamic|sound|rays?\b|rotation|torque|momentum|induction|capacitor|semiconductor|fluid|pressure|oscillat|friction|projectile|relativity|nuclear|nucle|photoelectric|heat|temperature|electrostatic|alternating current|dual nature)/,
    ],
    [
      "Mathematics",
      /\b(numbers?\b|real\b|euclid|prime|factor|rational|irrational|hcf|lcm|quadrat|polynomial|trigon|geometr|algebra|calculus|statist|probab|triangle|circle|matri|determinant|arithmetic|progression|integra|derivat|differentia|vector|logarithm|binomial|permutation|combination|complex number|conic|parabola|ellipse|hyperbola|mensuration|fraction|decimal|ratio|percent|linear equation|coordinate geometry|sequences?\b|3d geometry|limits?\b)/,
    ],
    [
      "Social Science",
      /\b(revolution|history|war\b|empire|democra|constitution|parliament|econom|climate|resource|agricultur|nationalism|globali|federalism|civics|geograph|freedom struggle|mughal|colonial)/,
    ],
  ];
  for (const [subject, re] of rules) {
    if (re.test(lower)) return subject;
  }
  return fallbackSubject;
}

function buildMotionLesson(
  studentName: string,
  gradeLabel: string,
  language: WhiteboardTeachingLanguage,
  mode: "guided_ai" | "demo_offline"
): WhiteboardLesson {
  const isHindi = language === "Hindi" || language === "Hinglish";
  const isTamil = language === "Tamil";

  const seg1Spoken = isHindi
    ? `नमस्ते ${studentName}! आज हम न्यूटन के गति के नियमों को बिल्कुल बेसिक से समझेंगे। क्या आपने कभी सोचा है कि चलती बस के अचानक रुकने पर हम आगे की तरफ क्यों झुक जाते हैं? यही है इनर्शिया का रहस्य!`
    : isTamil
      ? `வணக்கம் ${studentName}! இன்று நாம் நியூட்டனின் இயக்க விதிகள் பற்றி தெளிவாகக் கற்றுக் கொள்வோம். பஸ் திடீரென நிற்கும்போது நாம் ஏன் முன்னோக்கி சாய்கிறோம் என்று யோசித்திருக்கிறீர்களா? அதுதான் நிலைமம்!`
      : `Welcome ${studentName}! Today we master Newton's Laws of Motion. Have you wondered why your body lurches forward when a moving bus suddenly brakes? That is the heart of inertia!`;

  const seg2Spoken = isHindi
    ? `स्टेप 2: न्यूटन का पहला नियम कहता है कि कोई भी वस्तु अपनी स्थिति तब तक नहीं बदलती जब तक उस पर कोई बाहरी असंतुलित बल न लगे। गणितीय रूप से, यदि नेट फोर्स शून्य है, तो त्वरण भी शून्य होता है।`
    : isTamil
      ? `படி 2: நியூட்டனின் முதல் விதி: புற விசை செயல்படாதவரை எந்தப் பொருளும் தனது ஓய்வு அல்லது இயக்க நிலையை மாற்றாது. நிகர விசை பூஜ்ஜியம் எனில், முடுக்கமும் பூஜ்ஜியம்.`
      : `Step 2: Newton's First Law states an object remains at rest or in uniform motion unless acted upon by an external unbalanced force. Mathematically: if net force is zero, acceleration is zero.`;

  const seg3Spoken = isHindi
    ? `स्टेप 3: आइए बोर्ड पर बल और त्वरण का संबंध देखें। दूसरा नियम हमें सूत्र देता है: एफ बराबर एम गुणा ए। जितना अधिक द्रव्यमान, उतना ही अधिक बल चाहिए त्वरण उत्पन्न करने के लिए!`
    : isTamil
      ? `படி 3: விசை மற்றும் முடுக்கத்தின் தொடர்பைப் பாருங்கள்: F = m × a. நிறை அதிகமாக இருந்தால், அதே முடுக்கத்தை உண்டாக்க அதிக விசை தேவைப்படுகிறது.`
      : `Step 3: Look at the visual board breakdown: F = m × a. Net force produces acceleration proportional to force and inversely proportional to mass. Watch how the force vectors balance.`;

  const seg4Spoken = isHindi
    ? `स्टेप 4: एक उदाहरण हल करते हैं। यदि 5 किलोग्राम द्रव्यमान की वस्तु पर 20 न्यूटन का बल लगाया जाए, तो त्वरण कितना होगा? a = F / m = 20 / 5 = 4 मीटर प्रति सेकंड स्क्वायर!`
    : isTamil
      ? `படி 4: ஒரு கணக்கு தீர்ப்போம். 5 கிலோகிராம் நிறைக்கு 20 நியூட்டன் விசை செலுத்தப்பட்டால், முடுக்கம் a = 20 / 5 = 4 m/s² ஆகும்.`
      : `Step 4: Worked Example: A constant net force of 20 Newtons acts on a 5 kilogram block. Acceleration = Force divided by mass = 20 / 5 = 4 meters per second squared.`;

  const seg5Spoken = isHindi
    ? `स्टेप 5: अब एक क्विक चेक प्रश्न आपके लिए। यदि किसी चलती हुई कार पर लगने वाले सभी बल आपस में संतुलित हो जाएं, तो कार की गति में क्या होगा? ध्यान से सोचकर उत्तर दें!`
    : isTamil
      ? `படி 5: விரைவுச் சோதனை: ஒரு காரின் மீது செயல்படும் அனைத்து விசைகளும் சமநிலையில் இருந்தால், அதன் வேகம் என்னவாகும்? யோசித்து விடையளியுங்கள்!`
      : `Step 5: Quick practice check. If all horizontal forces on a moving vehicle become completely balanced, what happens to its velocity? Pick your answer!`;

  return {
    id: `wb-motion-${mode}`,
    topic: "Laws of Motion",
    displayTitle: "Newton's Laws of Motion",
    subject: "Physics",
    gradeLabel,
    estimatedMinutes: 30,
    mode,
    segments: [
      {
        id: "mot-seg-1",
        stepNumber: 1,
        title: "1. Try it first: Intuition & Hook",
        spokenText: seg1Spoken,
        durationMs: 12000,
        noteSummary: "Inertia is the natural tendency of an object to resist changes in its state of rest or motion.",
        keyTakeaway: "Inertia depends directly on the mass of the object.",
        actions: [
          makeAction("mot_1_title", "WRITE_TEXT", 1, 0, "Lesson Title: Laws of Motion", {
            x: 56,
            y: 62,
            text: "Newton's Laws of Motion (Physics)",
            fontSize: 27,
            fontWeight: "bold",
            color: "#0A48CD",
          }),
          makeAction("mot_1_sub", "WRITE_TEXT", 2, 1200, "Subtitle", {
            x: 56,
            y: 94,
            text: `${gradeLabel} · Physics Foundation & Problem Solving`,
            fontSize: 15,
            color: "#475569",
          }),
          makeAction("mot_1_hook", "DRAW_SHAPE", 3, 2200, "Hook Card", {
            shape: "rect",
            x: 56,
            y: 130,
            width: 440,
            height: 90,
            fill: "#EEF2FF",
            stroke: "#1D4ED8",
            strokeWidth: 2,
            rx: 10,
          }),
          makeAction("mot_1_hook_txt", "WRITE_TEXT", 4, 2800, "Hook Text", {
            x: 74,
            y: 165,
            text: "Real-world Hook: Why do we lurch forward when a bus stops?",
            fontSize: 14,
            fontWeight: "bold",
            color: "#1E3A8A",
          }),
        ],
      },
      {
        id: "mot-seg-2",
        stepNumber: 2,
        title: "2. Bottom line and plain words",
        spokenText: seg2Spoken,
        durationMs: 13000,
        noteSummary: "First Law: If net external force is zero, velocity remains constant (acceleration = 0).",
        formulaLatex: "\\sum \\vec{F} = 0 \\iff \\vec{a} = \\frac{d\\vec{v}}{dt} = 0",
        keyTakeaway: "Zero net force means constant velocity (or remaining at rest).",
        actions: [
          makeAction("mot_2_box", "DRAW_SHAPE", 5, 0, "Definition Container", {
            shape: "rect",
            x: 56,
            y: 235,
            width: 580,
            height: 105,
            fill: "#ECFDF5",
            stroke: "#059669",
            strokeWidth: 2,
            rx: 10,
          }),
          makeAction("mot_2_txt", "WRITE_TEXT", 6, 800, "First Law Definition", {
            x: 74,
            y: 268,
            text: "First Law: In the absence of net external force, an object persists in its state.",
            fontSize: 14,
            fontWeight: "bold",
            color: "#065F46",
          }),
          makeAction("mot_2_formula", "INSERT_FORMULA", 7, 2200, "First Law Formula", {
            x: 74,
            y: 300,
            latex: "\\sum \\vec{F} = 0 \\iff \\vec{a} = 0, \\quad \\vec{v} = \\text{constant}",
          }),
        ],
      },
      {
        id: "mot-seg-3",
        stepNumber: 3,
        title: "3. Analogies, diagrams & structure",
        spokenText: seg3Spoken,
        durationMs: 14000,
        noteSummary: "Second Law relates force, mass, and acceleration: F_net = m * a.",
        formulaLatex: "\\vec{F}_{\\mathrm{net}} = m\\vec{a} = \\frac{d\\vec{p}}{dt}",
        keyTakeaway: "Acceleration is directly proportional to net force and inversely proportional to mass.",
        actions: [
          makeAction("mot_3_diagram", "DRAW_DIAGRAM", 8, 1000, "Force and Mass Diagram", {
            nodes: [
              { id: "f_node", label: "Net Force (F in N)", x: 260, y: 360, width: 180, height: 44, fill: "#FEF3C7", stroke: "#D97706" },
              { id: "m_node", label: "Mass (m in kg)", x: 110, y: 440, width: 160, height: 42, fill: "#EEF2FF", stroke: "#1D4ED8" },
              { id: "a_node", label: "Accel (a in m/s²)", x: 410, y: 440, width: 170, height: 42, fill: "#ECFDF5", stroke: "#059669" },
            ],
            edges: [
              { from: "f_node", to: "m_node", label: "Inertial measure" },
              { from: "f_node", to: "a_node", label: "Produces acceleration" },
            ],
          }),
        ],
      },
      {
        id: "mot-seg-4",
        stepNumber: 4,
        title: "4. Worked examples & derivations",
        spokenText: seg4Spoken,
        durationMs: 13000,
        noteSummary: "Numerical: Given m = 5 kg, F = 20 N. Using a = F / m -> a = 4 m/s².",
        formulaLatex: "a = \\frac{F}{m} = \\frac{20\\,\\mathrm{N}}{5\\,\\mathrm{kg}} = 4\\,\\mathrm{m/s^2}",
        keyTakeaway: "Isolate the target variable first and verify SI units.",
        actions: [
          makeAction("mot_4_card", "DRAW_SHAPE", 9, 0, "Worked Numerical Box", {
            shape: "rect",
            x: 520,
            y: 130,
            width: 380,
            height: 195,
            fill: "#FFFBEB",
            stroke: "#F59E0B",
            strokeWidth: 2,
            rx: 12,
          }),
          makeAction("mot_4_head", "WRITE_TEXT", 10, 600, "Example Title", {
            x: 540,
            y: 162,
            text: "Worked Numerical (CBSE / NEET Standard)",
            fontSize: 14,
            fontWeight: "bold",
            color: "#92400E",
          }),
          makeAction("mot_4_given", "WRITE_TEXT", 11, 1400, "Given quantities", {
            x: 540,
            y: 192,
            text: "Given: m = 5 kg, Net Force F = 20 N. Find: a",
            fontSize: 13,
            color: "#78350F",
          }),
          makeAction("mot_4_formula", "INSERT_FORMULA", 12, 2600, "Acceleration Formula", {
            x: 540,
            y: 226,
            latex: "a = \\frac{20\\,\\mathrm{N}}{5\\,\\mathrm{kg}} = 4\\,\\mathrm{m/s^2}",
          }),
        ],
      },
      {
        id: "mot-seg-5",
        stepNumber: 5,
        title: "5. Check you were understood",
        spokenText: seg5Spoken,
        durationMs: 12000,
        noteSummary: "Practice Checkpoint: Balanced forces maintain velocity; unbalanced forces cause acceleration.",
        formulaLatex: "\\vec{F}_{\\mathrm{net}} = 0 \\implies \\Delta \\vec{v} = 0",
        keyTakeaway: "Balanced forces mean no change in speed or direction.",
        actions: [
          makeAction("mot_5_tag", "WRITE_TEXT", 13, 0, "Checkpoint Header", {
            x: 56,
            y: 520,
            text: "Practice Checkpoint: Test your understanding!",
            fontSize: 15,
            fontWeight: "bold",
            color: "#4338CA",
          }),
        ],
        checkpoint: {
          question: "A car is traveling along a straight road at 60 km/h. If all horizontal forces on the car suddenly become balanced, the car will:",
          options: [
            "Immediately come to a stop",
            "Continue moving at 60 km/h in the same direction",
            "Slow down gradually and then stop",
            "Accelerate because friction disappears",
          ],
          correctIndex: 1,
          explanation: "According to Newton's First Law, when the net force is zero, acceleration is zero, so the object continues at constant velocity (60 km/h) indefinitely.",
        },
      },
    ],
  };
}

export function generateWhiteboardLesson(
  topic: string,
  options?: {
    studentName?: string;
    gradeLabel?: string;
    language?: WhiteboardTeachingLanguage;
    mode?: "guided_ai" | "demo_offline";
  }
): WhiteboardLesson {
  const studentName = options?.studentName?.trim() || "Learner";
  const gradeLabel = options?.gradeLabel?.trim() || "Class 10 · CBSE";
  const language = options?.language ?? "English";
  const mode = options?.mode ?? "guided_ai";
  const lower = topic.trim().toLowerCase();

  if (
    lower.includes("real number") ||
    lower === "" ||
    lower.includes("euclid") ||
    lower.includes("prime factor") ||
    lower.includes("rational") ||
    lower.includes("irrational") ||
    lower.includes("hcf") ||
    lower.includes("lcm")
  ) {
    return buildRealNumbersLesson(studentName, gradeLabel, language, mode);
  }
  if (
    lower.includes("motion") ||
    lower.includes("newton") ||
    lower.includes("force") ||
    lower.includes("inertia") ||
    lower.includes("kinematic")
  ) {
    return buildMotionLesson(studentName, gradeLabel, language, mode);
  }
  if (lower.includes("quadratic") || lower.includes("parabola") || lower.includes("discriminant")) {
    return buildQuadraticLesson(studentName, gradeLabel, language, mode);
  }
  if (lower.includes("chemical") || lower.includes("reaction") || lower.includes("balancing")) {
    return buildChemicalReactionsLesson(studentName, gradeLabel, language, mode);
  }
  if (lower.includes("photosynth") || lower.includes("chloroplast")) {
    return buildPhotosynthesisLesson(studentName, gradeLabel, language, mode);
  }
  return buildGenericTopicLesson(topic, studentName, gradeLabel, language, mode);
}

export type DoubtResponseMode =
  | "explain_last_step"
  | "show_example"
  | "quick_check"
  | "custom"
  | "homework";

export function buildWhiteboardDoubtResponse(params: {
  lesson: WhiteboardLesson;
  segmentIndex: number;
  prompt: string;
  mode: DoubtResponseMode;
  existingCustomCount: number;
}): {
  studentLabel: string;
  tutorReply: string;
  formulaLatex?: string;
  boardAction: WhiteboardAction;
} {
  const { lesson, segmentIndex, prompt, mode, existingCustomCount } = params;
  const seg =
    lesson.segments[Math.min(Math.max(0, segmentIndex), lesson.segments.length - 1)] ??
    lesson.segments[0];
  const cleanPrompt = prompt.trim();
  const seq = 100 + existingCustomCount * 2;
  const offsetY = 438;

  if (mode === "explain_last_step") {
    const reply = `Let's slow down on Step ${seg.stepNumber} (${seg.title}): ${seg.keyTakeaway} Think of it in two bite-sized parts — first verify the starting setup, then trace how each step follows logically: ${seg.noteSummary}`;
    const action = makeAction(
      `doubt-explain-${seq}`,
      "WRITE_TEXT",
      seq,
      0,
      `Clarification note for step ${seg.stepNumber}`,
      {
        x: 56,
        y: offsetY,
        text: `Recap Step ${seg.stepNumber}: ${seg.keyTakeaway.slice(0, 74)}`,
        fontSize: 15,
        fontWeight: "bold",
        color: "#C2410C",
      }
    );
    return {
      studentLabel: "Explain the last step",
      tutorReply: reply,
      formulaLatex: seg.formulaLatex,
      boardAction: action,
    };
  }

  if (mode === "show_example") {
    const topicLower = lesson.topic.toLowerCase();
    const exampleText = topicLower.includes("real number")
      ? "Worked Example: Find HCF & LCM of 12 and 18. Prime factors: 12 = 2² × 3 and 18 = 2 × 3². Smallest common powers give HCF = 2 × 3 = 6; highest powers give LCM = 2² × 3² = 36. Check: 6 × 36 = 216 = 12 × 18!"
      : topicLower.includes("quadratic")
        ? "Worked Example: Solve x² − 5x + 6 = 0. Look for two numbers multiplying to +6 and adding to −5 → −2 and −3. So (x − 2)(x − 3) = 0, giving x = 2 or x = 3."
        : topicLower.includes("chemical")
          ? "Worked Example: Balance Mg + O₂ → MgO. Oxygen has 2 atoms on the left, so place 2 in front of MgO, then 2 in front of Mg: 2Mg + O₂ → 2MgO."
          : `Worked Example for ${lesson.topic}: Start with small, clean numbers, label each step explicitly, and verify that left-hand and right-hand relationships stay balanced at the end.`;

    const exampleFormula = topicLower.includes("real number")
      ? "12 = 2^2 \\cdot 3,\\; 18 = 2 \\cdot 3^2 \\implies \\mathrm{HCF}=6,\\; \\mathrm{LCM}=36"
      : topicLower.includes("quadratic")
        ? "x^2 - 5x + 6 = (x - 2)(x - 3) = 0 \\implies x = 2, 3"
        : topicLower.includes("chemical")
          ? "2\\mathrm{Mg} + \\mathrm{O_2} \\longrightarrow 2\\mathrm{MgO}"
          : seg.formulaLatex;

    const action = makeAction(
      `doubt-example-${seq}`,
      "WRITE_TEXT",
      seq,
      0,
      `Worked example added to board for ${lesson.topic}`,
      {
        x: 56,
        y: offsetY,
        text: `Example: ${exampleText.slice(0, 78)}`,
        fontSize: 15,
        fontWeight: "bold",
        color: "#059669",
      }
    );
    return {
      studentLabel: "Show me an example",
      tutorReply: exampleText,
      formulaLatex: exampleFormula,
      boardAction: action,
    };
  }

  if (mode === "homework") {
    // Socratic spoiler guard: never dump final answer on Turn 1
    const snippet = cleanPrompt || "your uploaded homework question";
    const reply = `I've pinned "${snippet.slice(0, 90)}" onto our board. Let's solve it together without spoiling the answer! Hint 1 (Setup): Identify what is given and what quantity you need to find first. Which formula or rule from ${lesson.topic} connects those two? Try writing the very first step on the board or in the chat!`;
    const action = makeAction(
      `homework-hint-${seq}`,
      "WRITE_TEXT",
      seq,
      0,
      `Homework Socratic hint pinned to whiteboard`,
      {
        x: 56,
        y: offsetY,
        text: `Homework Hint 1: List given values for "${snippet.slice(0, 44)}" first`,
        fontSize: 15,
        fontWeight: "bold",
        color: "#1D4ED8",
      }
    );
    return {
      studentLabel: `Homework: ${snippet.slice(0, 120)}`,
      tutorReply: reply,
      boardAction: action,
    };
  }

  if (mode === "quick_check") {
    const q =
      seg.checkpoint?.question ??
      `In your own words, what is the key rule in Step ${seg.stepNumber} (${seg.title})?`;
    const action = makeAction(
      `doubt-check-${seq}`,
      "WRITE_TEXT",
      seq,
      0,
      `Quick check question pinned to whiteboard`,
      {
        x: 56,
        y: offsetY,
        text: `Quick Check: ${q.slice(0, 74)}`,
        fontSize: 15,
        fontWeight: "bold",
        color: "#0A48CD",
      }
    );
    return {
      studentLabel: "Try a quick check",
      tutorReply: `Quick check on ${seg.title}: ${q} Take a moment and reply with your reasoning — I'll check each step with you!`,
      boardAction: action,
    };
  }

  const questionText = cleanPrompt || `Can you clarify ${seg.title}?`;
  const reply = `Great question about "${questionText}". Connecting it to ${seg.title}: ${seg.keyTakeaway} Let's adapt the next step on the board — check the highlighted note below, and try testing one small case to see why the pattern holds.`;
  const action = makeAction(
    `doubt-custom-${seq}`,
    "WRITE_TEXT",
    seq,
    0,
    `Custom Q and A annotation added to whiteboard`,
    {
      x: 56,
      y: offsetY,
      text: `Q&A Note: ${questionText.slice(0, 68)}`,
      fontSize: 15,
      fontWeight: "bold",
      color: "#1D4ED8",
    }
  );
  return {
    studentLabel: questionText,
    tutorReply: reply,
    formulaLatex: seg.formulaLatex,
    boardAction: action,
  };
}

export function formatLessonNotesMarkdown(
  lesson: WhiteboardLesson,
  notes: LessonNoteEntry[],
  language: WhiteboardTeachingLanguage
): string {
  const lines: string[] = [
    `# Nilaa AI Lesson Notes — ${lesson.displayTitle}`,
    "",
    `- **Topic**: ${lesson.topic}`,
    `- **Subject**: ${lesson.subject}`,
    `- **Track**: ${lesson.gradeLabel}`,
    `- **Teaching Language**: ${language}`,
    `- **Exported**: ${new Date().toISOString().slice(0, 10)}`,
    "",
    "---",
    "",
  ];

  if (notes.length === 0) {
    lines.push("_No lesson notes recorded yet._");
  } else {
    for (const entry of notes) {
      const prefix =
        entry.role === "student"
          ? "**You asked**"
          : entry.role === "homework"
            ? "**Homework Check**"
            : entry.title
              ? `### ${entry.title}`
              : "**Nilaa AI**";
      lines.push(prefix);
      lines.push(entry.text);
      if (entry.formulaLatex) {
        lines.push("");
        lines.push(`$$${entry.formulaLatex}$$`);
      }
      lines.push("");
    }
  }

  lines.push("---");
  lines.push("Generated by Nilaa AI Whiteboard Studio");
  return lines.join("\n");
}
