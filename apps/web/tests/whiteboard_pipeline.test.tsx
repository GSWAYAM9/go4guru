import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  detectDoubtLanguage,
  generateLessonWithGemini,
  parseGeminiJsonResponse,
  resolveDoubtWithGemini,
} from "@/lib/gemini-lesson-service";
import {
  normalizeMathForSpeech,
  synthesizeLessonChunkSpeech,
} from "@/lib/elevenlabs-tts-service";
// These tests cover route behaviour for a signed-in user; tests/route-protection.test.ts
// covers the signed-out case.
vi.mock("@/lib/require-session", () => ({
  requireSession: async () => ({ session: { user: { id: "u1" } }, denied: null }),
}));
import { POST as transcribeAudioRoute } from "@/app/api/whiteboard/transcribe-audio/route";

describe("GO4GURU Whiteboard AI Teacher Pipeline", () => {
  it("Step 1: Gemini creates structured 5-stage lesson with whiteboard actions", async () => {
    const lesson = await generateLessonWithGemini({
      topic: "Laws of Motion",
      subject: "Physics",
      targetClass: "Class 10",
      curriculum: "CBSE & NCERT",
      teachingLanguage: "English",
      durationMinutes: 30,
    });

    expect(lesson).toBeDefined();
    expect(lesson.topic).toBe("Laws of Motion");
    expect(lesson.segments).toHaveLength(5);

    // Verify 5 stages
    const stageTitles = lesson.segments.map((s) => s.title);
    expect(stageTitles[0]).toMatch(/Try it first|Hook/i);
    expect(stageTitles[1]).toMatch(/Bottom line|plain words/i);
    expect(stageTitles[2]).toMatch(/Analogies|diagrams/i);
    expect(stageTitles[3]).toMatch(/Worked example|derivation/i);
    expect(stageTitles[4]).toMatch(/Check|understood/i);

    // Checkpoint in stage 5
    expect(lesson.segments[4].checkpoint).toBeDefined();
    expect(lesson.segments[4].checkpoint?.options).toHaveLength(4);

    // Whiteboard actions
    expect(lesson.segments[0].actions.length).toBeGreaterThan(0);
    expect(lesson.segments[0].actions[0].opcode).toBe("WRITE_TEXT");
  });

  it("Step 2: ElevenLabs chunk speech normalizes LaTeX and handles multilingual text", async () => {
    const englishMath = "Let's apply F = \\frac{m \\times a}{2} and x^2 + y^2 = r^2";
    const spoken = normalizeMathForSpeech(englishMath, "English");
    expect(spoken).toContain("over");
    expect(spoken).toContain("times");
    expect(spoken).toContain("squared");

    const chunkTts = await synthesizeLessonChunkSpeech({
      text: spoken,
      language: "English",
      voicePersona: "Riya Ma'am",
      chunkIndex: 1,
    });

    expect(chunkTts.durationMs).toBeGreaterThan(1000);
    expect(chunkTts.wordCues.length).toBeGreaterThan(0);
  });

  it("Step 4 & 5: Student interrupts with multilingual doubt -> Gemini resolves with board action", async () => {
    const doubt = await resolveDoubtWithGemini({
      doubtPrompt: "Why does inertia depend on mass?",
      topic: "Laws of Motion",
      subject: "Physics",
      gradeLabel: "Class 10 · CBSE",
      teachingLanguage: "English",
      currentSegmentTitle: "Step 1: Try it first",
      currentSegmentSummary: "Inertia is the natural tendency of an object to resist changes in motion.",
      currentFormulaLatex: "F = ma",
    });

    expect(doubt).toBeDefined();
    expect(doubt.spokenText).toBeTruthy();
    expect(doubt.boardAction).toBeDefined();
    expect(doubt.boardAction.opcode).toBe("WRITE_TEXT");
    expect(doubt.socraticHint).toBeTruthy();
  });

  it("Multilingual support: Tamil and Hindi doubt resolution produces culturally aligned explanations", async () => {
    const hindiDoubt = await resolveDoubtWithGemini({
      doubtPrompt: "इनर्शिया क्या होता है?",
      topic: "Laws of Motion",
      subject: "Physics",
      gradeLabel: "Class 10 · CBSE",
      teachingLanguage: "Hindi",
      currentSegmentTitle: "Step 1: Try it first",
      currentSegmentSummary: "Inertia is resistance to change of motion.",
    });

    expect(hindiDoubt.spokenText).toBeTruthy();
    expect(hindiDoubt.boardAction).toBeDefined();

    const tamilDoubt = await resolveDoubtWithGemini({
      doubtPrompt: "நிலைமம் என்றால் என்ன?",
      topic: "Laws of Motion",
      subject: "Physics",
      gradeLabel: "Class 10 · CBSE",
      teachingLanguage: "Tamil",
      currentSegmentTitle: "Step 1: Try it first",
      currentSegmentSummary: "Inertia is resistance to change of motion.",
    });

    expect(tamilDoubt.spokenText).toBeTruthy();
    expect(tamilDoubt.boardAction).toBeDefined();
  });

  it("Step 1: Real Numbers generates Mathematics content without physics/inertia notes", async () => {
    const lesson = await generateLessonWithGemini({
      topic: "Real Numbers",
      subject: "Mathematics",
      targetClass: "Class 10",
      curriculum: "CBSE & NCERT",
      teachingLanguage: "English",
      durationMinutes: 30,
    });

    expect(lesson).toBeDefined();
    expect(lesson.topic).toBe("Real Numbers");
    expect(lesson.subject).toBe("Mathematics");
    expect(lesson.segments).toHaveLength(5);

    // Verify spokenText and noteSummary contain math concepts, NOT bus/inertia physics
    const fullText = lesson.segments
      .map((s) => `${s.spokenText} ${s.noteSummary}`)
      .join(" ");

    expect(fullText.toLowerCase()).not.toContain("lurch forward");
    expect(fullText.toLowerCase()).not.toContain("moving bus");
    expect(fullText.toLowerCase()).not.toContain("heart of inertia");
  });

  it("Step 3: Notes Download Feature exports complete 5-stage markdown study guide", async () => {
    const { buildMarkdownNotesContent } = await import("@/lib/whiteboard-notes-export");
    const { generateWhiteboardLesson } = await import("@/lib/whiteboard-engine");

    const lesson = generateWhiteboardLesson("Real Numbers", {
      studentName: "Aarav",
      gradeLabel: "Class 10 · CBSE",
      language: "English",
      mode: "guided_ai",
    });

    const md = buildMarkdownNotesContent(lesson, [
      {
        id: "d1",
        role: "student",
        text: "Why is root 2 not rational?",
        createdAt: new Date().toISOString(),
      },
      {
        id: "d2",
        role: "tutor",
        title: "Contradiction Clarification",
        text: "Because assuming p/q leads to both p and q being even, contradicting co-prime.",
        formulaLatex: "\\sqrt{2} \\ne \\frac{p}{q}",
        createdAt: new Date().toISOString(),
      },
    ]);

    expect(md).toContain("# Understanding Real Numbers");
    expect(md).toContain("Stage 1");
    expect(md).toContain("Stage 5");
    expect(md).toContain("Why is root 2 not rational?");
    expect(md).toContain("\\sqrt{2} \\ne \\frac{p}{q}");
    expect(md).toContain("Live Doubts & Clarifications");
  });

  it("Step 6: parseGeminiJsonResponse safely escapes unescaped LaTeX backslashes from LLM output", () => {
    const rawWithLatex = '{"spokenText": "Notice \\vec{F} = m\\vec{a}", "formulaLatex": "\\frac{dp}{dt} = \\vec{F}"}';
    const parsed = parseGeminiJsonResponse<{ spokenText: string; formulaLatex: string }>(rawWithLatex);
    expect(parsed.spokenText).toContain("\\vec{F}");
    expect(parsed.formulaLatex).toContain("\\frac{dp}{dt}");
  });

  it("Step 7: resolveDoubtWithGemini resolves student doubt prompt 'can you explain once again'", async () => {
    const doubt = await resolveDoubtWithGemini({
      doubtPrompt: "can you explain once again",
      topic: "Laws of Motion",
      subject: "Physics",
      gradeLabel: "Class 10 · CBSE & NCERT",
      teachingLanguage: "English",
      currentSegmentTitle: "Stage 1: Hook & Try it first",
      currentSegmentSummary: "Inertia: The natural tendency of objects to resist changes in state of motion.",
      currentFormulaLatex: "F = m \\cdot a",
      teacherPersona: "Nilaa AI",
    });

    expect(doubt).toBeDefined();
    expect(doubt.spokenText).toBeTruthy();
    expect(doubt.writtenNote).toBeTruthy();
    expect(doubt.boardAction).toBeDefined();
    expect(doubt.boardAction.opcode).toBe("WRITE_TEXT");
  });

  it("Step 8: detectDoubtLanguage identifies English, Hindi (Devanagari & Hinglish), and Tamil (Tamil script & Tanglish)", () => {
    expect(detectDoubtLanguage("why is momentum conserved?", "English")).toBe("English");
    expect(detectDoubtLanguage("गति का दूसरा नियम समझाइए", "English")).toBe("Hindi");
    expect(detectDoubtLanguage("mujhe inertia samajh nahi aaya fir se samjhao", "English")).toBe("Hindi");
    expect(detectDoubtLanguage("நிலைமம் என்றால் என்ன?", "English")).toBe("Tamil");
    expect(detectDoubtLanguage("enaku puriyala innoru thadava sollunga", "English")).toBe("Tamil");
  });

  it("Step 9: resolveDoubtWithGemini handles speech synthesis fallback cleanly", async () => {
    const doubt = await resolveDoubtWithGemini({
      doubtPrompt: "what is the unit of force?",
      topic: "Laws of Motion",
      subject: "Physics",
      gradeLabel: "Class 10 · CBSE",
      teachingLanguage: "English",
      currentSegmentTitle: "Stage 2: Core Concept",
      currentSegmentSummary: "Force equals mass times acceleration.",
      teacherPersona: "Nilaa AI",
    });

    expect(doubt.spokenText).toBeTruthy();
    expect(doubt.boardAction.payload.color).toBe("#C2410C");
  });

  it("Step 10: Multimodal Audio Transcription API route handles base64 audio in Hindi, Tamil, and English", async () => {
    // English test
    const reqEn = new NextRequest("http://localhost:3000/api/whiteboard/transcribe-audio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        audioBase64: "dGVzdC1hdWRpby1ieXRlcw==",
        language: "English",
      }),
    });
    const resEn = await transcribeAudioRoute(reqEn);
    expect(resEn.status).toBe(200);
    const dataEn = await resEn.json();
    expect(dataEn.ok).toBe(true);
    expect(dataEn.transcript).toBeTruthy();

    // Hindi test
    const reqHi = new NextRequest("http://localhost:3000/api/whiteboard/transcribe-audio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        audioBase64: "dGVzdC1hdWRpby1oaW5kaQ==",
        language: "Hindi",
      }),
    });
    const resHi = await transcribeAudioRoute(reqHi);
    const dataHi = await resHi.json();
    expect(dataHi.ok).toBe(true);
    expect(dataHi.transcript).toMatch(/[\u0900-\u097F]|inertia|explain/i);

    // Tamil test
    const reqTa = new NextRequest("http://localhost:3000/api/whiteboard/transcribe-audio", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        audioBase64: "dGVzdC1hdWRpby10YW1pbA==",
        language: "Tamil",
      }),
    });
    const resTa = await transcribeAudioRoute(reqTa);
    const dataTa = await resTa.json();
    expect(dataTa.ok).toBe(true);
    expect(dataTa.transcript).toMatch(/[\u0B80-\u0BFF]|inertia|explain/i);
  });

  it("Step 11: 1-Click Quick Doubt chips resolve reliably for English, Hindi, and Tamil without mic hardware dependencies", async () => {
    const doubts = [
      { text: "Can you explain once again in simple words?", lang: "English" as const },
      { text: "क्या आप इसे दोबारा आसान शब्दों में समझा सकते हैं?", lang: "Hindi" as const },
      { text: "இதை மீண்டும் எளிய முறையில் விளக்க முடியுமா?", lang: "Tamil" as const },
    ];

    for (const item of doubts) {
      const res = await resolveDoubtWithGemini({
        doubtPrompt: item.text,
        topic: "Laws of Motion",
        subject: "Physics",
        gradeLabel: "Class 10 · CBSE",
        teachingLanguage: item.lang,
        currentSegmentTitle: "Stage 1: Hook & Try it first",
        currentSegmentSummary: "Inertia is resistance to change of state.",
        teacherPersona: "Nilaa AI",
      });

      expect(res.spokenText).toBeTruthy();
      expect(res.boardAction).toBeDefined();
      expect(res.boardAction.opcode).toBe("WRITE_TEXT");
      expect(res.writtenNote).toBeTruthy();
    }
  });
});
