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
- For teachingLanguage = "Hindi", provide narration in clear Hindi / Hinglish and board notes in bilingual (English technical terms + Hindi explanation).
- For teachingLanguage = "Tamil", provide narration in natural Tamil / Tanglish and board notes in bilingual (English technical terms + Tamil explanation).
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

  const prompt = `Create an interactive whiteboard lesson for:
- Class & Track: ${targetClass} (${curriculum})
- Subject: ${subject}
- Topic: ${topic}
- Learning Objective: ${req.learningObjective || "Master core concepts, visual intuition, and exam numericals"}
- Pedagogical Rigor: ${difficultyGuideline}
- Student Proficiency: ${proficiency}
- Teaching Language: ${language}
- Lesson Duration: ${duration} minutes
- Previous Learning Context: ${req.previousContext || "Standard syllabus progression"}

CRITICAL REQUIREMENT:
All explanation segments, spoken voice narration, board notes, vector diagrams, KaTeX formulas, and practice checkpoint questions MUST strictly be about the requested topic: "${topic}" (${subject}).
DO NOT substitute, mention, or mix in unrelated topics (e.g. if the topic is Real Numbers in Mathematics, do NOT produce physics, inertia, or motion content).

WHITEBOARD VISUAL NOTES REQUIREMENT (Write rich chalkboard notes just like an elite teacher!):
In EACH segment's "actions" array, output 4 to 7 actions that write the lesson out visually:
1. Header: WRITE_TEXT (fontSize: 24, fontWeight: "bold", text: "Topic: ...")
2. Definition Box: DRAW_SHAPE (shape: "rect", x: 56, y: 110, width: 520, height: 60, fill: "#EEF2FF", stroke: "#1D4ED8", rx: 10) + WRITE_TEXT (x: 72, y: 145, fontSize: 15, text: "Core definition...")
3. Structured Note Bullets: 2 to 3 WRITE_TEXT actions formatted as "• Bullet 1...", "• Bullet 2..." spaced vertically (y: 200, 235, 270)
4. Key Formula / Equation (if math/science): INSERT_FORMULA (x: 56, y: 310, latex: "...")
5. Visual Diagram: DRAW_DIAGRAM (nodes: [...], edges: [...]) or DRAW_SHAPE
6. Takeaway Callout: DRAW_SHAPE (shape: "rect", x: 56, y: 390, width: 520, height: 50, fill: "#ECFDF5", stroke: "#059669", rx: 10) + WRITE_TEXT (x: 72, y: 420, fontSize: 14, text: "Key Takeaway: ...")

Required JSON Structure:
{
  "id": "lesson_${Date.now()}",
  "topic": "${topic}",
  "displayTitle": "${topic} — Master Class",
  "subject": "${subject}",
  "gradeLabel": "${targetClass} · ${curriculum}",
  "estimatedMinutes": ${duration},
  "mode": "guided_ai",
  "segments": [
    {
      "id": "seg_1",
      "stepNumber": 1,
      "title": "Stage 1: Try it first",
      "spokenText": "Engaging conversational spoken narration for ElevenLabs chunk 1",
      "durationMs": 14000,
      "noteSummary": "Concise summary for student notebook",
      "formulaLatex": "optional formula",
      "keyTakeaway": "Single core sentence takeaway",
      "actions": [
        {
          "id": "act_1_1",
          "opcode": "WRITE_TEXT",
          "sequence": 1,
          "at_ms": 0,
          "aria_summary": "Lesson title",
          "payload": { "x": 56, "y": 62, "text": "Topic: ${topic}", "fontSize": 26, "fontWeight": "bold", "color": "#0B104A" }
        },
        {
          "id": "act_1_2",
          "opcode": "DRAW_SHAPE",
          "sequence": 2,
          "at_ms": 1200,
          "aria_summary": "Definition Card",
          "payload": { "shape": "rect", "x": 56, "y": 100, "width": 540, "height": 65, "fill": "#EEF2FF", "stroke": "#1D4ED8", "rx": 10 }
        },
        {
          "id": "act_1_3",
          "opcode": "WRITE_TEXT",
          "sequence": 3,
          "at_ms": 2000,
          "aria_summary": "Core definition",
          "payload": { "x": 72, "y": 138, "text": "Definition & Mental Model", "fontSize": 15, "fontWeight": "bold", "color": "#1E3A8A" }
        },
        {
          "id": "act_1_4",
          "opcode": "WRITE_TEXT",
          "sequence": 4,
          "at_ms": 3500,
          "aria_summary": "Bullet point 1",
          "payload": { "x": 56, "y": 195, "text": "• First key observation or rule", "fontSize": 16, "color": "#334155" }
        },
        {
          "id": "act_1_5",
          "opcode": "WRITE_TEXT",
          "sequence": 5,
          "at_ms": 4500,
          "aria_summary": "Bullet point 2",
          "payload": { "x": 56, "y": 230, "text": "• Second key observation or rule", "fontSize": 16, "color": "#334155" }
        }
      ]
    },
    ... (total 5 segments for the 5 stages)
    segment 5 must have a "checkpoint": {
      "question": "Practice question prompt",
      "options": ["A", "B", "C", "D"],
      "correctIndex": 1,
      "explanation": "Why B is correct and common pitfall"
    }
  ]
}`;

  for (const model of CANDIDATE_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: GEMINI_SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.25,
            responseMimeType: "application/json",
          },
        }),
      });

      if (!resp.ok) {
        console.warn(`Gemini model ${model} HTTP ${resp.status}, attempting next candidate...`);
        continue;
      }

      const data = await resp.json();
      const candidateText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!candidateText) continue;

      const parsed = parseGeminiJsonResponse<WhiteboardLesson>(candidateText);
      if (parsed && Array.isArray(parsed.segments) && parsed.segments.length > 0) {
        parsed.topic = topic;
        parsed.subject = subject;
        parsed.segments.forEach((seg, sIdx) => {
          seg.actions = (seg.actions || []).filter((act) => isValidWhiteboardAction(act));
          if (seg.actions.length < 3) {
            const enrichedActions: WhiteboardAction[] = [];
            // 1. Header (y: 54)
            enrichedActions.push(
              makeAction(
                `gemini_title_${sIdx}`,
                "WRITE_TEXT",
                sIdx * 10 + 1,
                0,
                seg.title,
                {
                  x: 56,
                  y: 54,
                  text: `${seg.title} — ${topic}`,
                  fontSize: 23,
                  fontWeight: "bold",
                  color: "#0B104A",
                }
              )
            );
            // 2. Definition Box (y: 86, height: 56, width: 848)
            enrichedActions.push(
              makeAction(
                `gemini_box_${sIdx}`,
                "DRAW_SHAPE",
                sIdx * 10 + 2,
                1000,
                "Definition Box",
                {
                  shape: "rect",
                  x: 56,
                  y: 86,
                  width: 848,
                  height: 56,
                  fill: "#EEF2FF",
                  stroke: "#1D4ED8",
                  rx: 10,
                }
              )
            );
            enrichedActions.push(
              makeAction(
                `gemini_box_txt_${sIdx}`,
                "WRITE_TEXT",
                sIdx * 10 + 3,
                1800,
                "Core Concept Definition",
                {
                  x: 74,
                  y: 120,
                  text: seg.noteSummary.slice(0, 110),
                  fontSize: 15,
                  fontWeight: "bold",
                  color: "#1E3A8A",
                }
              )
            );
            // 3. Bullet Points (y: 175, 215)
            enrichedActions.push(
              makeAction(
                `gemini_bullet1_${sIdx}`,
                "WRITE_TEXT",
                sIdx * 10 + 4,
                3000,
                "Key Principle 1",
                {
                  x: 56,
                  y: 175,
                  text: `• Core Concept: ${seg.keyTakeaway || seg.noteSummary.slice(0, 80)}`,
                  fontSize: 15,
                  color: "#334155",
                }
              )
            );
            enrichedActions.push(
              makeAction(
                `gemini_bullet2_${sIdx}`,
                "WRITE_TEXT",
                sIdx * 10 + 5,
                4200,
                "Key Principle 2",
                {
                  x: 56,
                  y: 215,
                  text: `• Exam Focus: Always check units, boundary conditions, and formal theorem steps.`,
                  fontSize: 15,
                  color: "#334155",
                }
              )
            );
            // 4. Formula if available (y: 265)
            if (seg.formulaLatex) {
              enrichedActions.push(
                makeAction(
                  `gemini_formula_${sIdx}`,
                  "INSERT_FORMULA",
                  sIdx * 10 + 6,
                  5400,
                  "Governing formula",
                  {
                    x: 56,
                    y: 265,
                    latex: seg.formulaLatex,
                  }
                )
              );
            }
            // 5. Takeaway card (y: 375 or 290)
            const takeawayY = seg.formulaLatex ? 375 : 290;
            enrichedActions.push(
              makeAction(
                `gemini_takeaway_${sIdx}`,
                "DRAW_SHAPE",
                sIdx * 10 + 7,
                6600,
                "Takeaway Card",
                {
                  shape: "rect",
                  x: 56,
                  y: takeawayY,
                  width: 848,
                  height: 48,
                  fill: "#ECFDF5",
                  stroke: "#059669",
                  rx: 10,
                }
              )
            );
            enrichedActions.push(
              makeAction(
                `gemini_takeaway_txt_${sIdx}`,
                "WRITE_TEXT",
                sIdx * 10 + 8,
                7200,
                "Takeaway Summary",
                {
                  x: 74,
                  y: takeawayY + 30,
                  text: `💡 Key Takeaway: ${seg.keyTakeaway || "Master this core step before proceeding"}`,
                  fontSize: 14,
                  fontWeight: "bold",
                  color: "#065F46",
                }
              )
            );
            seg.actions = enrichedActions;
          }
        });
        return parsed;
      }
    } catch (err) {
      console.warn(`Gemini model ${model} generation failed, trying next candidate:`, err);
    }
  }

  return buildDeterministicFallbackLesson({ ...req, topic, subject });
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
- If ${effectiveLanguage} is "Hindi" or "Hinglish":
  * spokenText: conversational, friendly Hindi/Hinglish (30-45 seconds, clear and reassuring) for ElevenLabs TTS. Use natural Hindi while retaining standard English terms (like "Inertia", "Force", "Mass", "Acceleration").
  * writtenNote: concise 1-2 sentence bilingual Hindi/English note for the student's study notebook.
  * boardAction: WRITE_TEXT action containing a crisp Hindi/English note.
  * socraticHint & followUpQuestion: in natural Hindi.
- If ${effectiveLanguage} is "Tamil":
  * spokenText: conversational, friendly Tamil/Tanglish (30-45 seconds, clear and reassuring) for ElevenLabs TTS. Use natural Tamil while retaining standard English terms (like "Inertia", "Force", "Mass", "Acceleration").
  * writtenNote: concise 1-2 sentence bilingual Tamil/English note for the student's study notebook.
  * boardAction: WRITE_TEXT action containing a crisp Tamil/English note.
  * socraticHint & followUpQuestion: in natural Tamil.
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
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
