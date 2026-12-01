import { describe, expect, it } from "vitest";
import { isValidWhiteboardAction } from "@go4guru/whiteboard-schema";
import {
  assembleLesson,
  isMostlyDevanagari,
  isMostlyTamilScript,
  sanitizeLatex,
  validateRawLesson,
  type RobustLessonRequest,
} from "../src/lib/lesson-generator";

const req: RobustLessonRequest = {
  topic: "Rotational dynamics",
  subject: "Physics",
  targetClass: "JEE Advanced",
  curriculum: "JEE Advanced",
  difficultyGuideline: "DIFFICULTY: EXTREME IIT-JEE RIGOR",
  language: "English",
  proficiency: "advanced",
  durationMinutes: 30,
};

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
const long = (n: number) => "Very long board text ".repeat(n).trim();

function rawLesson(overrides: Record<string, unknown> = {}) {
  const segments = Array.from({ length: 5 }, (_, i) => ({
    title: `Stage ${i + 1}: Title ${i}`,
    spokenText: words(90),
    noteSummary: "Moment of inertia measures how mass is distributed about the axis.",
    bullets: ["I depends on the axis", "Torque causes angular acceleration", "Parallel axis theorem"],
    formulaLatex: "\\tau = I\\alpha",
    diagramNodes: ["Torque", "Angular accel.", "Rotation"],
    diagramEdgeLabels: ["causes", "changes"],
    keyTakeaway: "Torque is to rotation what force is to translation.",
    ...(i === 4
      ? { checkpoint: { question: "Which quantity is rotational inertia?", options: ["m", "I", "v", "a"], correctIndex: 1, explanation: "I is moment of inertia." } }
      : {}),
  }));
  return { displayTitle: "Rotational dynamics — Master Class", segments, ...overrides };
}

describe("lesson-generator validation", () => {
  it("accepts a complete 5-stage lesson", () => {
    const v = validateRawLesson(rawLesson());
    expect(v).not.toBeNull();
    expect(v!.segments).toHaveLength(5);
    expect(v!.segments[4].checkpoint?.correctIndex).toBe(1);
  });

  it("rejects fewer than 5 stages, empty narration, or a missing checkpoint", () => {
    const short = rawLesson();
    short.segments = short.segments.slice(0, 3);
    expect(validateRawLesson(short)).toBeNull();

    const thin = rawLesson();
    thin.segments[2].spokenText = "too short";
    expect(validateRawLesson(thin)).toBeNull();

    expect(validateRawLesson(null)).toBeNull();
  });

  it("keeps a good lesson even without a checkpoint, and uses a top-level checkpoint", () => {
    const noCheck = rawLesson();
    delete (noCheck.segments[4] as Record<string, unknown>).checkpoint;
    const v = validateRawLesson(noCheck);
    expect(v).not.toBeNull();
    expect(v!.segments[4].checkpoint).toBeUndefined();

    const top = { ...noCheck, checkpoint: { question: "Q?", options: ["a", "b", "c", "d"], correctIndex: 2, explanation: "c" } };
    expect(validateRawLesson(top)!.segments[4].checkpoint?.correctIndex).toBe(2);
  });

  it("moves a misplaced checkpoint to stage 5", () => {
    const l = rawLesson();
    const cp = (l.segments[4] as Record<string, unknown>).checkpoint;
    delete (l.segments[4] as Record<string, unknown>).checkpoint;
    (l.segments[1] as Record<string, unknown>).checkpoint = cp;
    const v = validateRawLesson(l)!;
    expect(v.segments[4].checkpoint).toBeDefined();
    expect(v.segments[1].checkpoint).toBeUndefined();
  });
});

describe("sanitizeLatex", () => {
  it("keeps valid KaTeX, strips $ delimiters, drops invalid input", () => {
    expect(sanitizeLatex("$E = mc^2$")).toBe("E = mc^2");
    expect(sanitizeLatex("\\int_0^1 x\\,dx = \\frac{1}{2}")).toContain("\\int");
    expect(sanitizeLatex("\\frac{1}{")).toBe("");
    expect(sanitizeLatex("")).toBe("");
    expect(sanitizeLatex(undefined)).toBe("");
  });
});

describe("board layout", () => {
  it("produces valid actions that stay inside the 960x480 board, even for very long content", () => {
    const l = rawLesson();
    l.segments.forEach((s) => {
      s.noteSummary = long(20);
      s.bullets = [long(10), long(10), long(10)];
      s.keyTakeaway = long(10);
      s.diagramNodes = ["A very long node label one", "Another long node label", "Third long label", "Fourth"];
    });
    const lesson = assembleLesson(validateRawLesson(l)!, req);
    expect(lesson.segments).toHaveLength(5);
    for (const seg of lesson.segments) {
      expect(seg.actions.length).toBeGreaterThanOrEqual(4);
      for (const a of seg.actions) {
        expect(isValidWhiteboardAction(a)).toBe(true);
        const y = Number((a.payload as Record<string, unknown>).y ?? 0);
        const h = Number((a.payload as Record<string, unknown>).height ?? 0);
        expect(y + h).toBeLessThanOrEqual(480);
      }
      const times = seg.actions.map((a) => a.at_ms);
      expect([...times].sort((x, y) => x - y)).toEqual(times);
    }
    expect(lesson.segments[4].checkpoint).toBeDefined();
  });

  it("omits formulas for non-quantitative topics and keeps notes", () => {
    const l = rawLesson();
    l.segments.forEach((s) => (s.formulaLatex = ""));
    const lesson = assembleLesson(validateRawLesson(l)!, { ...req, topic: "French Revolution", subject: "Social Science" });
    expect(lesson.segments.every((s) => !s.actions.some((a) => a.opcode === "INSERT_FORMULA"))).toBe(true);
    expect(lesson.segments[0].noteSummary).toContain("•");
  });
});

describe("Tamil script enforcement", () => {
  it("accepts Tamil script with English science terms and rejects Romanized Tanglish", () => {
    expect(isMostlyTamilScript("inertia என்பது ஒரு பொருள் தன் நிலையை மாற்ற மறுக்கும் தன்மை ஆகும்")).toBe(true);
    expect(isMostlyTamilScript("Vanakkam nanba! Romba nalla question kettenga. Bus oru speed-la poogum pothu")).toBe(false);
    expect(isMostlyTamilScript("What is inertia?")).toBe(false);
  });

  it("rejects a Tamil lesson whose narration is in Latin letters", () => {
    const tanglish = rawLesson();
    tanglish.segments.forEach((s) => (s.spokenText = `Vanakkam nanba ${words(40)}`));
    expect(validateRawLesson(tanglish, "Tamil")).toBeNull();

    const tamil = rawLesson();
    tamil.segments.forEach((s) => (s.spokenText = "வணக்கம் மாணவர்களே இன்று நாம் inertia பற்றி படிக்கப் போகிறோம் ".repeat(6)));
    expect(validateRawLesson(tamil, "Tamil")).not.toBeNull();
    expect(validateRawLesson(tanglish, "English")).not.toBeNull();
  });

  it("accepts a real Tamil narration that has fewer than 25 words", () => {
    const l = rawLesson();
    const tamil =
      "நியூட்டனின் முதல் விதியின்படி, புறவிசை செயல்படாதவரை எந்தப் பொருளும் தனது ஓய்வு நிலையையோ அல்லது சீரான இயக்க நிலையையோ மாற்றிக்கொள்வதில்லை. இதுவே inertia. பேருந்து திடீரென நிற்கும்போது நாம் முன்னோக்கிச் சாய்வது இதனால்தான்.";
    expect(tamil.split(/\s+/).length).toBeLessThan(25);
    l.segments.forEach((s) => (s.spokenText = tamil));
    expect(validateRawLesson(l, "Tamil")).not.toBeNull();
  });
});

describe("Hindi Devanagari enforcement", () => {
  it("accepts Devanagari with English science terms and rejects Romanized Hinglish", () => {
    expect(isMostlyDevanagari("inertia का मतलब है कि कोई भी चीज़ अपनी अवस्था बदलना नहीं चाहती")).toBe(true);
    expect(isMostlyDevanagari("Arre, bahut hi badhiya sawal pucha aapne! Newton ka pehla niyam")).toBe(false);
  });

  it("rejects a Hindi lesson in Latin letters but allows it for the Hinglish option", () => {
    const hinglish = rawLesson();
    hinglish.segments.forEach((s) => (s.spokenText = `Arre bahut badhiya sawal hai ${words(40)}`));
    expect(validateRawLesson(hinglish, "Hindi")).toBeNull();
    expect(validateRawLesson(hinglish, "Hinglish")).not.toBeNull();

    const hindi = rawLesson();
    hindi.segments.forEach((s) => (s.spokenText = "आज हम inertia के बारे में पढ़ेंगे और समझेंगे कि चीज़ें क्यों रुकती हैं ".repeat(4)));
    expect(validateRawLesson(hindi, "Hindi")).not.toBeNull();
  });
});
