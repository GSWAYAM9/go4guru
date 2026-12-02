import { afterEach, describe, expect, it, vi } from "vitest";
import { evaluateArithmetic, numbersAgree } from "../src/lib/safe-arithmetic";
import {
  arithmeticIssues,
  checkpointIssues,
  generateRobustLesson,
  validateRawLesson,
  type RobustLessonRequest,
} from "../src/lib/lesson-generator";

describe("safe arithmetic evaluator", () => {
  it("evaluates the operators and functions lessons use", () => {
    expect(evaluateArithmetic("0.5*5*10*2^2")).toBe(100);
    expect(evaluateArithmetic("1200*(1-300/600)")).toBe(600);
    expect(evaluateArithmetic("2*0.6*0.4")).toBeCloseTo(0.48);
    expect(evaluateArithmetic("60/72")).toBeCloseTo(0.8333, 3);
    expect(evaluateArithmetic("sqrt(2*9.8*20)")).toBeCloseTo(19.799, 2);
    expect(evaluateArithmetic("2^3^2")).toBe(512); // right-associative
    expect(evaluateArithmetic("-3^2")).toBe(-9);
    expect(evaluateArithmetic("sind(30)")).toBeCloseTo(0.5);
    expect(evaluateArithmetic("6.022e23*2")).toBeCloseTo(1.2044e24, -20);
    expect(evaluateArithmetic("5 × 10 ÷ 2")).toBe(25);
  });

  it("refuses anything that is not plain arithmetic (no code execution, no variables)", () => {
    expect(evaluateArithmetic("B*omega*l^2")).toBeNull();
    expect(evaluateArithmetic("process.exit(1)")).toBeNull();
    expect(evaluateArithmetic("constructor")).toBeNull();
    expect(evaluateArithmetic("(1+2")).toBeNull();
    expect(evaluateArithmetic("1/0")).toBeNull();
    expect(evaluateArithmetic("")).toBeNull();
  });

  it("compares with a 1% tolerance", () => {
    expect(numbersAgree(0.83, 60 / 72)).toBe(true);
    expect(numbersAgree(50, 100)).toBe(false);
  });
});

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(" ");
function lessonJson(opts: { emf: number; correctIndex: number }) {
  return {
    displayTitle: "Motional EMF — Master Class",
    segments: Array.from({ length: 5 }, (_, i) => ({
      title: `Stage ${i + 1}: T${i}`,
      spokenText: words(60),
      noteSummary: "A rotating rod in a magnetic field develops an EMF of half B omega l squared.",
      bullets: ["EMF = ½ B ω l²", "B along the axis is perpendicular to every velocity"],
      formulaLatex: "\\varepsilon = \\tfrac{1}{2} B \\omega l^2",
      diagramNodes: [],
      diagramEdgeLabels: [],
      keyTakeaway: "Integrate B v dr along the rod.",
      workedSteps: i === 3 ? [{ expression: "0.5*5*10*2^2", result: opts.emf, unit: "V" }] : [],
    })),
    checkpoint: {
      question: "A rod rotates about one end with B parallel to the rotation axis. EMF across it?",
      options: ["½ B ω l²", "B ω l²", "Zero", "¼ B ω l²"],
      correctIndex: opts.correctIndex,
      explanation: "B along the axis is perpendicular to v, so EMF = ½ B ω l².",
    },
  };
}

const geminiReply = (obj: unknown) =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(obj) }] }, finishReason: "STOP" }] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const req: RobustLessonRequest = {
  topic: "Motional EMF in a rotating rod",
  subject: "Physics",
  targetClass: "JEE Advanced",
  curriculum: "JEE Advanced",
  difficultyGuideline: "EXTREME",
  language: "English",
  proficiency: "advanced",
  durationMinutes: 30,
  rigorous: true,
};

function mockGemini(lessons: object[], verdicts: object[]) {
  const calls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init: RequestInit) => {
      const prompt: string = JSON.parse(String(init.body)).contents[0].parts[0].text;
      if (prompt.includes("strict senior examiner")) {
        calls.push("verify");
        return geminiReply(verdicts.shift());
      }
      calls.push(prompt.includes("independent examiner found these errors") ? "repair" : "generate");
      return geminiReply(lessons.shift());
    })
  );
  return calls;
}

afterEach(() => vi.unstubAllGlobals());

describe("lesson verification pipeline", () => {
  it("detects the wrong arithmetic deterministically", () => {
    const v = validateRawLesson(lessonJson({ emf: 50, correctIndex: 0 }))!;
    const issues = arithmeticIssues(v);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain("equals 100");
  });

  it("repairs a lesson with a wrong answer key and wrong arithmetic (the rotating-rod case)", async () => {
    const calls = mockGemini(
      [lessonJson({ emf: 50, correctIndex: 2 }), lessonJson({ emf: 100, correctIndex: 0 })],
      [
        { checkpointAnswerIndex: 0, errors: [{ stage: 5, problem: "Answer key says zero", correction: "EMF is ½Bωl²" }] },
        { checkpointAnswerIndex: 0, errors: [] },
      ]
    );
    const log: string[] = [];
    const lesson = (await generateRobustLesson(req, "test-key", 80000, log)) as unknown as {
      segments: { checkpoint?: { correctIndex: number } }[];
      quality: { verified: boolean; repaired: boolean; checkpointDropped: boolean; issuesFound: string[]; issuesRemaining: string[] };
    };
    expect(calls).toEqual(["generate", "verify", "repair", "verify"]);
    expect(lesson.quality.verified).toBe(true);
    expect(lesson.quality.repaired).toBe(true);
    expect(lesson.quality.issuesFound.some((i) => i.includes("equals 100"))).toBe(true);
    expect(lesson.quality.issuesFound.some((i) => i.includes("Stage 5 practice question"))).toBe(true);
    expect(lesson.quality.issuesRemaining).toEqual([]);
    expect(lesson.segments[4].checkpoint?.correctIndex).toBe(0);
  });

  it("removes the practice question (and its stage-5 formula) if still disputed after two repairs", async () => {
    const calls = mockGemini(
      [lessonJson({ emf: 100, correctIndex: 2 }), lessonJson({ emf: 100, correctIndex: 2 }), lessonJson({ emf: 100, correctIndex: 2 })],
      [
        { checkpointAnswerIndex: 0, errors: [] },
        { checkpointAnswerIndex: 0, errors: [] },
        { checkpointAnswerIndex: 0, errors: [] },
      ]
    );
    const lesson = (await generateRobustLesson(req, "test-key")) as unknown as {
      segments: { checkpoint?: unknown; formulaLatex?: string }[];
      quality: { checkpointDropped: boolean };
    };
    expect(calls).toEqual(["generate", "verify", "repair", "verify", "repair", "verify"]);
    expect(lesson.quality.checkpointDropped).toBe(true);
    expect(lesson.segments[4].checkpoint).toBeUndefined();
    expect(lesson.segments[4].formulaLatex).toBeUndefined();
  });

  it("uses a second repair round when the first one leaves the arithmetic wrong (live rotating-rod case)", async () => {
    const calls = mockGemini(
      [lessonJson({ emf: 50, correctIndex: 0 }), lessonJson({ emf: 50, correctIndex: 0 }), lessonJson({ emf: 100, correctIndex: 0 })],
      [
        { checkpointAnswerIndex: 0, errors: [] },
        { checkpointAnswerIndex: 0, errors: [] },
        { checkpointAnswerIndex: 0, errors: [] },
      ]
    );
    const lesson = (await generateRobustLesson(req, "test-key")) as unknown as { quality: { issuesRemaining: string[] } };
    expect(calls).toEqual(["generate", "verify", "repair", "verify", "repair", "verify"]);
    expect(lesson.quality.issuesRemaining).toEqual([]);
  });

  it("ignores examiner 'errors' whose correction says there is no error", async () => {
    const calls = mockGemini(
      [lessonJson({ emf: 100, correctIndex: 0 })],
      [{ checkpointAnswerIndex: 0, errors: [{ stage: 4, problem: "Let's check the numbers…", correction: "No error in Stage 4." }] }]
    );
    const lesson = (await generateRobustLesson(req, "test-key")) as unknown as { quality: { repaired: boolean; issuesFound: string[] } };
    expect(calls).toEqual(["generate", "verify"]);
    expect(lesson.quality.repaired).toBe(false);
    expect(lesson.quality.issuesFound).toEqual([]);
  });

  it("skips the examiner for non-rigorous lessons but still fixes arithmetic", async () => {
    const calls = mockGemini([lessonJson({ emf: 50, correctIndex: 0 }), lessonJson({ emf: 100, correctIndex: 0 })], []);
    const lesson = (await generateRobustLesson({ ...req, rigorous: false }, "test-key")) as unknown as {
      quality: { verified: boolean; repaired: boolean; issuesRemaining: string[] };
    };
    expect(calls).toEqual(["generate", "repair"]);
    expect(lesson.quality.verified).toBe(false);
    expect(lesson.quality.repaired).toBe(true);
    expect(lesson.quality.issuesRemaining).toEqual([]);
  });

  it("serves a clean verified lesson without any repair call", async () => {
    const calls = mockGemini([lessonJson({ emf: 100, correctIndex: 0 })], [{ checkpointAnswerIndex: 0, errors: [] }]);
    const lesson = (await generateRobustLesson(req, "test-key")) as unknown as { quality: { verified: boolean; repaired: boolean } };
    expect(calls).toEqual(["generate", "verify"]);
    expect(lesson.quality).toMatchObject({ verified: true, repaired: false });
  });
});

function carnotLesson(cp: Record<string, unknown>) {
  const l = lessonJson({ emf: 100, correctIndex: 0 }) as Record<string, unknown>;
  l.checkpoint = {
    question: "Source raised from 500 K to 600 K, sink 300 K. Percentage change in efficiency?",
    options: ["14.3%", "20.0%", "25.0%", "33.3%"],
    explanation: "Efficiency rises from 0.40 to 0.50, a 25% increase.",
    ...cp,
  };
  return validateRawLesson(l)!;
}

describe("practice-question answer-key checks (Carnot case from the live test)", () => {
  it("flags an answer key that does not match its own computed answer", () => {
    const v = carnotLesson({ correctIndex: 0, answerExpression: "(0.5-0.4)/0.4*100", answerValue: 25 });
    const issues = checkpointIssues(v);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain("computes to 25");
  });

  it("accepts a key whose option equals the computed answer", () => {
    const v = carnotLesson({ correctIndex: 2, answerExpression: "(0.5-0.4)/0.4*100", answerValue: 25 });
    expect(checkpointIssues(v)).toEqual([]);
  });

  it("flags an explanation that second-guesses itself", () => {
    const v = carnotLesson({ correctIndex: 2, explanation: "The change is 25%? Wait, let's recompute: option A is 14.3%..." });
    expect(checkpointIssues(v)[0]).toContain("second-guesses");
  });

  it("removes the practice question of a JEE lesson when no examiner is reachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init: RequestInit) => {
        const prompt: string = JSON.parse(String(init.body)).contents[0].parts[0].text;
        if (prompt.includes("strict senior examiner")) return new Response("overloaded", { status: 503 });
        return geminiReply(lessonJson({ emf: 100, correctIndex: 0 }));
      })
    );
    const lesson = (await generateRobustLesson(req, "test-key")) as unknown as {
      segments: { checkpoint?: unknown }[];
      quality: { verified: boolean; checkpointDropped: boolean };
    };
    expect(lesson.quality.verified).toBe(false);
    expect(lesson.quality.checkpointDropped).toBe(true);
    expect(lesson.segments[4].checkpoint).toBeUndefined();
  });
});
