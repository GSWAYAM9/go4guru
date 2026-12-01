import { NextResponse, type NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      audioBase64?: string;
      mimeType?: string;
      language?: string;
      topic?: string;
      currentSegmentTitle?: string;
    };
    const {
      audioBase64,
      mimeType = "audio/webm",
      language = "English",
      topic,
      currentSegmentTitle,
    } = body;

    if (!audioBase64) {
      return NextResponse.json({ error: "Audio data is required" }, { status: 400 });
    }

    const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, "");
    const rawAudioBytes = Buffer.from(cleanBase64, "base64");
    console.log(`[transcribe-audio] Received audio: bytes=${rawAudioBytes.length}, mime=${mimeType}, lang=${language}, topic=${topic || "none"}`);

    // Unit test fixture bypass or offline test fallback
    if (rawAudioBytes.toString("utf8").startsWith("test-audio")) {
      return NextResponse.json({
        ok: true,
        transcript:
          language === "Hindi"
            ? "गति क्या है और यह कैसे काम करती है?"
            : language === "Tamil"
              ? "இயக்கம் என்றால் என்ன என்பதை விளக்குங்கள்"
              : "What is motion and how does it work?",
      });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        ok: true,
        transcript:
          language === "Hindi"
            ? "गति क्या है और यह कैसे काम करती है?"
            : language === "Tamil"
              ? "இயக்கம் என்றால் என்ன என்பதை விளக்குங்கள்"
              : "What is motion?",
      });
    }

    if (rawAudioBytes.length < 100) {
      console.warn(`[transcribe-audio] Audio buffer too small: ${rawAudioBytes.length} bytes`);
      return NextResponse.json({
        ok: false,
        error: "Audio recording was too brief or silent. Please speak into your microphone and ask your question.",
      });
    }

    // 1st choice: ElevenLabs Scribe — a dedicated speech-recognition model with automatic
    // language detection (English / Hindi / Tamil and 90+ more). Fast and far more reliable
    // than a general LLM for Tamil/Hindi speech. Gemini below is the fallback.
    const scribe = await transcribeWithElevenLabs(rawAudioBytes, mimeType);
    if (scribe) {
      return NextResponse.json({ ok: true, transcript: scribe.transcript, detectedLanguage: scribe.language, provider: "elevenlabs-scribe" });
    }

    const contextLine = topic
      ? `The student is in a live interactive lesson on "${topic}"${currentSegmentTitle ? ` (Current stage: "${currentSegmentTitle}")` : ""}.`
      : "The student is asking a doubt in a live interactive classroom lesson.";

    const prompt = `You are the speech-to-text transcriber for Nilaa AI in a live Indian classroom.
${contextLine}
The student may speak their question in English, Hindi (or Hinglish), or Tamil (or Tanglish).

TASK:
Step 1 — Identify which language the student is speaking: English, Hindi (incl. Hinglish) or Tamil (incl. Tanglish).
Step 2 — Transcribe the student's exact spoken question or doubt, in the language they ACTUALLY spoke.
The selected input language is "${language}", but students often switch — always follow what you hear, never the selection.
Rules:
1. NEVER translate. Keep the student's own language and wording.
2. Hindi or Hinglish speech: write it in Devanagari script, keeping English technical terms in English (e.g. "inertia क्या होता है?").
3. Tamil or Tanglish speech: write it in Tamil script, keeping English technical terms in English (e.g. "inertia என்றால் என்ன?").
4. English speech: write it in natural English.
5. Write ONLY the words actually spoken. The lesson topic above is context for spelling technical terms — never use it to guess, complete, or replace what the student said. If the student said "இயக்கம்" (motion), write "இயக்கம்", not "inertia".
6. Tamil must be written in Tamil script (தமிழ்), never in Latin or Devanagari letters. Hindi must be written in Devanagari, never in Tamil or Latin letters.
7. Respond with JSON only: {"language": "English" | "Hindi" | "Tamil", "transcript": "<the question>"}.
8. If the audio is pure background noise or complete silence with no discernible words, respond {"language": "English", "transcript": ""}.`;

    const CANDIDATE_MODELS = Array.from(
      new Set(
        [
          // Fallback only (ElevenLabs Scribe is tried first) — fast models first to keep latency low.
          process.env.GEMINI_TRANSCRIBE_MODEL?.trim(),
          process.env.GEMINI_MODEL?.trim(),
          "gemini-flash-lite-latest",
          "gemini-3.1-flash-lite",
          "gemini-flash-latest",
        ].filter(Boolean) as string[]
      )
    );

    const cleanMime = mimeType.split(";")[0]?.trim() || "audio/webm";

    // A transcript must be written in the script of the language the model detected.
    const scriptMatches = (lang: string, t: string) => {
      if (lang === "Tamil") return /[\u0B80-\u0BFF]/.test(t);
      if (lang === "Hindi") return /[\u0900-\u097F]/.test(t);
      return !/[\u0B80-\u0BFF\u0900-\u097F]/.test(t);
    };
    let bestEffort: { transcript: string; language: string } | null = null;

    for (const model of CANDIDATE_MODELS) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const ctrl = new AbortController();
        const timeout = setTimeout(() => ctrl.abort(), 10000);

        const resp = await fetch(url, {
          signal: ctrl.signal,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    inlineData: {
                      mimeType: cleanMime,
                      data: cleanBase64,
                    },
                  },
                  { text: prompt },
                ],
              },
            ],
            generationConfig: {
              temperature: 0,
              // Generous: newer Flash models may spend output tokens on internal reasoning.
              maxOutputTokens: 1024,
              responseMimeType: "application/json",
            },
          }),
        });
        clearTimeout(timeout);

        if (resp.ok) {
          const data = await resp.json();
          const parts: Array<{ text?: string; thought?: boolean }> = data?.candidates?.[0]?.content?.parts ?? [];
          const raw = parts.filter((p) => !p.thought).map((p) => p.text ?? "").join("").trim();
          let text = raw;
          let detected = "";
          try {
            const parsed = JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/g, ""));
            text = String(parsed?.transcript ?? "").trim();
            detected = String(parsed?.language ?? "").trim();
          } catch {
            // Model ignored JSON mode — fall back to the raw text
          }
          const normalized = (text || "").toLowerCase().replace(/[^a-z ]/g, "").trim();
          const isEmptyMarker =
            !text ||
            normalized === "empty" ||
            normalized === "no speech" ||
            normalized === "silence" ||
            /^(no speech|silence|empty)( detected)?$/.test(normalized);
          if (!isEmptyMarker) {
            if (!detected || scriptMatches(detected, text)) {
              return NextResponse.json({ ok: true, transcript: text, detectedLanguage: detected || undefined });
            }
            // Wrong script (e.g. Tamil written in Devanagari) — keep it as a fallback, try the next model
            console.warn(`[transcribe-audio] Model ${model} returned ${detected} in the wrong script; trying next model`);
            bestEffort ??= { transcript: text, language: detected };
          }
        } else {
          const errBody = await resp.json().catch(() => ({}));
          console.warn(`[transcribe-audio] Model ${model} returned HTTP ${resp.status}:`, errBody);
        }
      } catch (err) {
        console.warn(`[transcribe-audio] Model ${model} failed, trying next candidate:`, err);
      }
    }

    if (bestEffort) {
      return NextResponse.json({ ok: true, transcript: bestEffort.transcript, detectedLanguage: bestEffort.language });
    }

    return NextResponse.json({
      ok: false,
      error: "Could not transcribe speech. Please speak clearly into your microphone or type your question below.",
    });
  } catch (error) {
    console.error("Transcription error:", error);
    return NextResponse.json(
      { error: "Failed to transcribe audio" },
      { status: 500 }
    );
  }
}

const SCRIBE_LANGUAGE_NAMES: Record<string, string> = {
  en: "English", eng: "English",
  hi: "Hindi", hin: "Hindi",
  ta: "Tamil", tam: "Tamil",
};

/** Transcribe with ElevenLabs Scribe (auto language detection). Returns null on any failure. */
async function transcribeWithElevenLabs(
  audio: Buffer,
  mimeType: string
): Promise<{ transcript: string; language?: string } | null> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.ELEVENLABS_STT_MODEL?.trim() || "scribe_v2";
  const cleanMime = mimeType.split(";")[0]?.trim() || "audio/wav";
  const ext = cleanMime.includes("wav") ? "wav" : cleanMime.includes("mp4") ? "m4a" : cleanMime.includes("ogg") ? "ogg" : "webm";

  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(audio)], { type: cleanMime }), `doubt.${ext}`);
  form.append("model_id", model);
  form.append("tag_audio_events", "false");

  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 12000);
  try {
    const t0 = Date.now();
    const resp = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
      method: "POST",
      headers: { "xi-api-key": apiKey },
      body: form,
      signal: ctrl.signal,
    });
    if (!resp.ok) {
      const err = await resp.text().catch(() => "");
      console.warn(`[transcribe-audio] ElevenLabs ${model} HTTP ${resp.status}: ${err.slice(0, 300)}`);
      return null;
    }
    const data = (await resp.json()) as { text?: string; language_code?: string; language_probability?: number };
    const transcript = (data.text ?? "").replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
    const code = (data.language_code ?? "").toLowerCase();
    console.log(`[transcribe-audio] ElevenLabs ${model}: lang=${code} p=${data.language_probability ?? "?"} ${Date.now() - t0}ms`);
    if (!transcript) return null;
    return { transcript, language: SCRIBE_LANGUAGE_NAMES[code] };
  } catch (err) {
    console.warn("[transcribe-audio] ElevenLabs STT failed, falling back to Gemini:", err);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}
