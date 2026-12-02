import {
  isValidWhiteboardAction,
  type WhiteboardAction,
  type WhiteboardOpcode,
} from "@go4guru/whiteboard-schema";
import {
  generateWhiteboardLesson,
  inferSubjectFromTopic,
  type WhiteboardLesson,
  type WhiteboardTeachingLanguage,
} from "./whiteboard-engine";
import { generateRobustLesson, isMostlyDevanagari, isMostlyTamilScript } from "./lesson-generator";

const CANDIDATE_MODELS = [
  process.env.GEMINI_MODEL?.trim(),
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.7-flash",
  "gemini-3.8-flash",
].filter(Boolean) as string[];

export function parseGeminiJsonResponse<T>(rawText: string): T {
  let cleaned = rawText.trim();
  if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  // Sanitize unescaped LaTeX backslashes emitted inside JSON strings by LLMs (e.g. \vec, \frac, \text, \theta)
  // Replaces any single backslash (not preceded by a backslash) before a word with a double backslash.
  const sanitized = cleaned.replace(/(?<!\\)\\([a-zA-Z])/g, (match, letter, offset, fullStr) => {
    // Keep valid unicode escapes like \u0020
    if (letter === "u" && /^[0-9a-fA-F]{4}/.test(fullStr.slice(offset + 2, offset + 6))) {
      return match;
    }
    // Keep standard control escapes like \n, \r, \t, \b, \f when NOT followed by a letter
    const nextChar = fullStr[offset + 2];
    if (["n", "r", "t", "b", "f"].includes(letter) && (!nextChar || !/[a-zA-Z]/.test(nextChar))) {
      return match;
    }
    return "\\\\" + letter;
  });

  return JSON.parse(sanitized) as T;
}

export interface LessonGenerationRequest {
  topic: string;
  subject?: string;
  targetClass?: string; // "Class 6" .. "Class 12" | "NEET" | "JEE Main" | "JEE Advanced"
  curriculum?: string; // "CBSE & NCERT" | "NEET UG" | "JEE Main" | "JEE Advanced"
  difficultyLevel?: string; // "easy_foundational" | "intermediate" | "senior_rigor" | "competitive_neet" | "extreme_jee"
  teacherPersona?: string;
  learningObjective?: string;
  studentProficiency?: "beginner" | "intermediate" | "advanced";
  teachingLanguage?: WhiteboardTeachingLanguage;
  durationMinutes?: number;
  previousContext?: string;
}

export interface DoubtResolutionRequest {
  doubtPrompt: string;
  topic: string;
  subject: string;
  gradeLabel: string;
  teachingLanguage: WhiteboardTeachingLanguage;
  currentSegmentTitle: string;
  currentSegmentSummary: string;
  currentFormulaLatex?: string;
  activeBoardSummary?: string;
  teacherPersona?: string;
}

export interface DoubtResolutionResponse {
  spokenText: string;
  writtenNote: string;
  formulaLatex?: string;
  boardAction: WhiteboardAction;
  socraticHint: string;
  followUpQuestion?: string;
  detectedLanguage?: WhiteboardTeachingLanguage;
}

export function detectDoubtLanguage(
  prompt: string,
  defaultLanguage: WhiteboardTeachingLanguage = "English"
): WhiteboardTeachingLanguage {
  const p = (prompt || "").trim();
  if (!p) return defaultLanguage || "English";
  // Native scripts: go by whichever script most of the question is written in, so a single
  // loanword in another script (e.g. "बस" inside a Tamil sentence) doesn't flip the language.
  const devanagari = (p.match(/[\u0900-\u097F]/g) ?? []).length;
  const tamil = (p.match(/[\u0B80-\u0BFF]/g) ?? []).length;
  if (devanagari || tamil) return tamil > devanagari ? "Tamil" : "Hindi";
  // Romanized Hindi / Hinglish keywords (avoid words common in Indian English like "sir"/"maam")
  if (
    /\b(kya|kaise|kaisa|kaisi|kyun|kyu|kyunki|samjha|samjhao|samajh|samajhna|samjhaiye|samajhayein|nahi|nahin|batao|bataiye|mujhe|mera|meri|mere|hota|hoti|hote|phir|fir|ek\s*baar|kripya|chahiye|bolo|thoda|kuch|karein|karo|karna|hai|hain|hoga|hogi|yeh|ye|woh|wo|kaha|kahan|kab|kitna|kitni|aur|mein|bhi|toh|matlab|wala|wali|lekin|sakte|sakta|sakti|raha|rahe|rahi|tha|thi|kaun|kis|kisko|iska|uska)\b/i.test(
      p
    )
  ) {
    return "Hindi";
  }
  // Romanized Tamil / Tanglish keywords
  if (
    /\b(enna|ennanu|puriyala|puriyavillai|puriyalai|sollunga|sollu|solli|thadava|innoru|eppadi|epdi|yen|yaen|vanakkam|theriyala|theriyum|vilakkunga|kelvi|konjam|marubadiyum|oru\s*murai|solla\s*mudiyuma|purithal|illai|illa|aamaam|edhukku|ethukku|enakku|ungalukku|pathi|venum|irukku|aagum|pannunga|panna)\b/i.test(
      p
    )
  ) {
    return "Tamil";
  }
  // Plain Latin-script text with no Hindi/Tamil markers: the student asked in English,
  // so answer in English even if the lesson itself is being taught in Hindi or Tamil.
  if (/[A-Za-z]/.test(p)) return "English";
  return defaultLanguage || "English";
}

function sanitizeText(str: unknown, fallback = ""): string {
  if (typeof str !== "string") return fallback;
  return str.replace(/<\s*script|javascript:|onerror=|onload=/gi, "").trim();
}

function makeAction(
  id: string,
  opcode: WhiteboardOpcode,
  sequence: number,
  at_ms: number,
  aria_summary: string,
  payload: Record<string, unknown>
): WhiteboardAction {
  const candidate: WhiteboardAction = {
    id,
    opcode,
    sequence,
    at_ms,
    aria_summary: sanitizeText(aria_summary, id),
    payload,
  };
  return candidate;
}

const GEMINI_SYSTEM_PROMPT = `You are GO4GURU AI Teacher, an elite, interactive STEM & Humanities master tutor for Indian school students (Classes 6-12), CBSE/NCERT curriculum, and competitive exams (NEET, JEE Main, JEE Advanced).
You teach like a world-class teacher standing at a whiteboard with an interactive class.
You output strictly structured JSON adhering to the GO4GURU Lesson Pipeline:
Each lesson contains exactly 5 pedagogical stages (chunks):
1. Hook & Try it first (Engaging intuition, real-world mystery or scenario)
2. Bottom line and plain words (Core definition without jargon, key principle)
3. Analogies, diagrams & structure (Visual hierarchy, SVG/vector diagram elements, formulas)
4. Worked examples & derivations (Step-by-step problem solving with clean numbers)
5. Check you were understood (Practice checkpoint question testing conceptual understanding)

Rules:
- Output valid JSON only, no markdown wrapping, matching the schema.
- For teachingLanguage = "Hindi", write narration and board notes in simple Hindi using Devanagari script (देवनागरी), never Romanized Hinglish; keep English technical terms in English.
- For teachingLanguage = "Tamil", write narration and board notes in standard Tamil using Tamil script (தமிழ்), never Romanized "Tanglish"; keep English technical terms in English.
- Whiteboard actions must use only valid opcodes: WRITE_TEXT, INSERT_FORMULA, DRAW_DIAGRAM, DRAW_SHAPE, DRAW_LINE, DRAW_ARROW, HIGHLIGHT.
- LaTeX formulas must be valid KaTeX syntax without single dollar signs (e.g. "a^2 + b^2 = c^2").
- Diagram nodes must have numeric x, y, width, height, label, fill, stroke.`;

export async function generateLessonWithGemini(
  req: LessonGenerationRequest
): Promise<WhiteboardLesson> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const targetClass = req.targetClass || "Class 10";
  const curriculum = req.curriculum || "CBSE & NCERT";
  const topic = req.topic?.trim() || "Real Numbers";
  const subject = inferSubjectFromTopic(topic, req.subject || "Mathematics");
  const language = req.teachingLanguage || "English";
  const proficiency = req.studentProficiency || "intermediate";
  const duration = req.durationMinutes || 30;

  if (!apiKey) {
    console.warn("GEMINI_API_KEY is not configured; using offline deterministic lesson plan.");
    return buildDeterministicFallbackLesson({ ...req, topic, subject });
  }

  let difficultyGuideline = "";
  const diff = req.difficultyLevel || "intermediate";
  if (diff === "easy_foundational" || /class\s*[6-8]/i.test(targetClass)) {
    difficultyGuideline = `DIFFICULTY: FOUNDATIONAL / MIDDLE SCHOOL (Classes 6-8). Keep explanations friendly, intuitive, and everyday-relatable. Use clean numbers, avoid dense jargon, and build confidence through visual analogies.`;
  } else if (diff === "senior_rigor" || /class\s*(11|12)/i.test(targetClass)) {
    difficultyGuideline = `DIFFICULTY: SENIOR SECONDARY / BOARDS (Classes 11-12). Provide formal theoretical rigor, complete derivations, calculus/vector notation where relevant, and board exam standard numericals.`;
  } else if (diff === "competitive_neet" || /neet/i.test(targetClass) || /neet/i.test(curriculum)) {
    difficultyGuideline = `DIFFICULTY: NEET UG COMPETITIVE EXAM. Laser-focused on high-yield NCERT concepts, elimination tricks, speed formulas, graphical trends, and medical entrance question patterns.`;
  } else if (diff === "extreme_jee" || /jee/i.test(targetClass) || /jee/i.test(curriculum)) {
    difficultyGuideline = `DIFFICULTY: EXTREME IIT-JEE RIGOR (JEE Main & Advanced). Advanced analytical depth, multi-concept problems, calculus derivations, edge conditions, trap warnings, and competitive step-by-step problem-solving.`;
  } else {
    difficultyGuideline = `DIFFICULTY: SECONDARY / CBSE BOARD (Classes 9-10). Thorough conceptual clarity, NCERT theorem proofs, standard formulas, and typical board exam numericals.`;
  }

  // Gemini writes compact teaching content; lesson-generator lays it out on the board and
  // validates it strictly (5 stages, real narration, valid KaTeX, checkpoint) with retries.
  const generationLog: string[] = [];
  const lesson = await generateRobustLesson(
    {
      topic,
      subject,
      targetClass,
      curriculum,
      difficultyGuideline,
      language,
      proficiency,
      durationMinutes: duration,
      learningObjective: req.learningObjective,
      previousContext: req.previousContext,
      // Class 11–12 / JEE / NEET: stronger model first + independent examiner pass.
      rigorous:
        ["extreme_jee", "competitive_neet", "senior_rigor"].includes(String(req.difficultyLevel)) ||
        /class\s*1[12]\b|jee|neet|iit/i.test(`${targetClass} ${curriculum}`),
    },
    apiKey,
    80000,
    generationLog
  );
  if (lesson) return lesson;

  console.error(`[lesson] All Gemini attempts failed for "${topic}"; serving offline lesson plan.`, generationLog);
  // Keep the reasons on the response (no secrets) so failures can be diagnosed from the browser.
  return Object.assign(buildDeterministicFallbackLesson({ ...req, topic, subject }), { generationLog });
}

export async function resolveDoubtWithGemini(
  req: DoubtResolutionRequest
): Promise<DoubtResolutionResponse> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const seq = 200 + Math.floor(Math.random() * 800);
  const effectiveLanguage = detectDoubtLanguage(req.doubtPrompt, req.teachingLanguage);

  if (!apiKey) {
    return buildFallbackDoubtResolution(req, seq);
  }

  const prompt = `A student in ${req.gradeLabel} asked a doubt during the live lesson on "${req.topic}" (${req.subject}).
Current Stage: ${req.currentSegmentTitle}
Current Note: ${req.currentSegmentSummary}
Current Formula: ${req.currentFormulaLatex || "None"}
Active Board Context: ${req.activeBoardSummary || "Standard lesson canvas"}
Teaching Language: ${effectiveLanguage}
Student's Doubt Query: "${req.doubtPrompt}"

MULTILINGUAL INSTRUCTION RULES:
- The student asked their doubt in: ${effectiveLanguage} (Query: "${req.doubtPrompt}").
- Respond warmly, accurately, and conceptually in ${effectiveLanguage}.
- If ${effectiveLanguage} is "Hindi":
  * ALL Hindi text MUST be written in DEVANAGARI SCRIPT (देवनागरी). NEVER write Hindi in English/Latin letters ("kya", "hota hai", "bahut badhiya") — the voice model pronounces Devanagari most reliably. Keep English science terms in English inside the Hindi sentence (e.g. "inertia का मतलब है…", "force", "acceleration").
  * spokenText: conversational, friendly spoken Hindi in Devanagari (30-45 seconds, clear and reassuring) for ElevenLabs TTS.
  * writtenNote: concise 1-2 sentence note in Devanagari (English technical terms allowed).
  * boardAction: WRITE_TEXT action containing a crisp note in Devanagari.
  * socraticHint & followUpQuestion: in Devanagari Hindi.
- If ${effectiveLanguage} is "Hinglish":
  * spokenText, writtenNote, boardAction, socraticHint & followUpQuestion: friendly Hinglish in Latin letters, English technical terms kept in English.
- If ${effectiveLanguage} is "Tamil":
  * ALL Tamil text MUST be written in TAMIL SCRIPT (தமிழ் எழுத்து). NEVER write Tamil in English/Latin letters ("Tanglish" like "romba nalla question", "enna") — the voice model mispronounces Romanized Tamil. Keep English science terms in English inside the Tamil sentence (e.g. "inertia என்பது…", "force", "acceleration").
  * spokenText: conversational, friendly spoken Tamil in Tamil script (30-45 seconds, clear and reassuring) for ElevenLabs TTS.
  * writtenNote: concise 1-2 sentence note in Tamil script (English technical terms allowed).
  * boardAction: WRITE_TEXT action containing a crisp note in Tamil script.
  * socraticHint & followUpQuestion: in Tamil script.
- If ${effectiveLanguage} is "English":
  * spokenText: articulate, encouraging English explanation (30-45 seconds).
  * writtenNote: concise 1-2 sentence English note.
  * boardAction: WRITE_TEXT action on board.
  * socraticHint & followUpQuestion: in English.

Respond strictly in JSON:
{
  "spokenText": "Spoken explanation for ElevenLabs voice in ${effectiveLanguage}",
  "writtenNote": "Concise 1-2 sentence clarification in ${effectiveLanguage}",
  "formulaLatex": "optional LaTeX formula that clarifies the concept",
  "boardAction": {
    "id": "doubt_action_${seq}",
    "opcode": "WRITE_TEXT",
    "sequence": ${seq},
    "at_ms": 0,
    "aria_summary": "Doubt explanation on board in ${effectiveLanguage}",
    "payload": {
      "x": 56,
      "y": 420,
      "text": "Clarification key point in ${effectiveLanguage}",
      "fontSize": 15,
      "fontWeight": "bold",
      "color": "#C2410C"
    }
  },
  "socraticHint": "A guiding hint in ${effectiveLanguage}",
  "followUpQuestion": "A quick check question in ${effectiveLanguage}"
}`;

  for (const model of CANDIDATE_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: GEMINI_SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!resp.ok) {
        continue;
      }

      const data = await resp.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) continue;

      const parsed = parseGeminiJsonResponse<DoubtResolutionResponse>(text);
      if (effectiveLanguage === "Tamil" && parsed.spokenText && !isMostlyTamilScript(parsed.spokenText)) {
        // Romanized Tamil is mispronounced by the voice model — ask the next model instead.
        console.warn(`[doubt] ${model} answered Tamil in Latin letters; trying next model`);
        continue;
      }
      if (effectiveLanguage === "Hindi" && parsed.spokenText && !isMostlyDevanagari(parsed.spokenText)) {
        console.warn(`[doubt] ${model} answered Hindi in Latin letters; trying next model`);
        continue;
      }
      if (parsed.spokenText && parsed.boardAction) {
        parsed.detectedLanguage = effectiveLanguage;
        if (!isValidWhiteboardAction(parsed.boardAction)) {
          parsed.boardAction = makeAction(
            `doubt_note_${seq}`,
            "WRITE_TEXT",
            seq,
            0,
            "Doubt resolution note",
            {
              x: 56,
              y: 420,
              text: parsed.writtenNote || req.doubtPrompt,
              fontSize: 15,
              fontWeight: "bold",
              color: "#1D4ED8",
            }
          );
        }
        return parsed;
      }
    } catch (err) {
      console.warn(`Gemini doubt resolution model ${model} failed, trying next candidate:`, err);
    }
  }

  return buildFallbackDoubtResolution(req, seq);
}

function buildFallbackDoubtResolution(
  req: DoubtResolutionRequest,
  seq: number
): DoubtResolutionResponse {
  const effectiveLanguage = detectDoubtLanguage(req.doubtPrompt, req.teachingLanguage);
  const isHindi = effectiveLanguage === "Hindi" || effectiveLanguage === "Hinglish";
  const isTamil = effectiveLanguage === "Tamil";

  const spoken = isHindi
    ? `बहुत अच्छा सवाल है! "${req.doubtPrompt}" को समझने के लिए, ध्यान दें कि ${req.currentSegmentSummary}। जब हम बेसिक नियमों पर टिके रहते हैं, तो हर स्टेप बिल्कुल साफ हो जाता है। बोर्ड पर यह नोट देखें।`
    : isTamil
      ? `மிகச் சிறந்த கேள்வி! "${req.doubtPrompt}" என்பதைப் புரிந்து கொள்ள, ${req.currentSegmentSummary} என்பதை நினைவில் கொள்ளுங்கள். போர்டில் உள்ள புதிய குறிப்பைப் பாருங்கள்.`
      : `Great question about "${req.doubtPrompt}". Connecting it to ${req.currentSegmentTitle}: ${req.currentSegmentSummary} Notice how each piece connects logically to the fundamental law. Check the clarification note pinned to our board!`;

  const note = isHindi
    ? `संदेह निवारण: ${req.doubtPrompt} → ${req.currentSegmentSummary.slice(0, 80)}`
    : isTamil
      ? `சந்தேக விளக்கம்: ${req.doubtPrompt} → ${req.currentSegmentSummary.slice(0, 80)}`
      : `Doubt resolved: ${req.doubtPrompt} → ${req.currentSegmentSummary.slice(0, 80)}`;

  const boardAction = makeAction(
    `doubt_action_${seq}`,
    "WRITE_TEXT",
    seq,
    0,
    `Clarification for: ${req.doubtPrompt}`,
    {
      x: 56,
      y: 420,
      text: note,
      fontSize: 15,
      fontWeight: "bold",
      color: "#C2410C",
    }
  );

  return {
    spokenText: spoken,
    writtenNote: note,
    formulaLatex: req.currentFormulaLatex,
    boardAction,
    socraticHint: isHindi
      ? "कौन सा नियम ज्ञात मानों को अज्ञात चर से जोड़ता है?"
      : isTamil
        ? "தெரிந்த மதிப்புகளைத் தெரியாத மாறியுடன் இணைக்கும் அடிப்படை விதி எது?"
        : "What fundamental rule relates the known values to the unknown variable?",
    followUpQuestion: isHindi
      ? "क्या यह स्पष्ट है, या हम एक उदाहरण साथ में हल करें?"
      : isTamil
        ? "இது தெளிவாக உள்ளதா, அல்லது நாம் ஒன்றாக ஒரு கணக்கைச் செய்யலாமா?"
        : "Does this clear the doubt, or would you like to solve a numerical together?",
    detectedLanguage: effectiveLanguage,
  };
}

function buildDeterministicFallbackLesson(
  req: LessonGenerationRequest
): WhiteboardLesson {
  const topic = req.topic?.trim() || "Real Numbers";
  const targetClass = req.targetClass || "Class 10";
  const curriculum = req.curriculum || "CBSE & NCERT";
  const gradeLabel = `${targetClass} · ${curriculum}`;
  const lang = req.teachingLanguage || "English";

  return generateWhiteboardLesson(topic, {
    studentName: "Learner",
    gradeLabel,
    language: lang,
    mode: "guided_ai",
  });
}
