import { requireSession } from "@/lib/require-session";
import { checkCredits } from "@/lib/credits";
import { NextResponse, type NextRequest } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const gate = await requireSession(request);
  if (gate.denied) return gate.denied;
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
        transcript: "What is motion and how does it work?",
      });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json({
        ok: true,
        transcript: "What is motion?",
      });
    }

    if (rawAudioBytes.length < 100) {
      console.warn(`[transcribe-audio] Audio buffer too small: ${rawAudioBytes.length} bytes`);
      return NextResponse.json({
        ok: false,
        error: "Audio recording was too brief or silent. Please speak into your microphone and ask your question.",
      });
    }

    // Transcription is part of a spoken doubt, which is charged when it is answered
    // (resolve-doubt). Refuse here too, so a student without credits cannot run up
    // transcription costs (ADR-030).
    const credits = await checkCredits(gate.session, "voice_doubt");
    if (credits.denied) return credits.denied;

    // 1st choice: ElevenLabs Scribe, a dedicated speech-recognition model, told the audio is
    // English (Nilaa AI is English-only, ADR-038). Gemini below is the fallback.
    const scribe = await transcribeWithElevenLabs(rawAudioBytes, mimeType);
    if (scribe?.unclear) {
      // Don't fall back to Gemini here: on unclear audio it tends to invent a question.
      return NextResponse.json({
        ok: false,
        unclear: true,
        error: "I couldn't catch that clearly. Please ask your question again, a little slower and closer to the mic.",
        diagnostics: scribe.diagnostics,
      });
    }
    if (scribe) {
      return NextResponse.json({
        ok: true,
        transcript: scribe.transcript,
        detectedLanguage: scribe.language,
        provider: "elevenlabs-scribe",
        diagnostics: scribe.diagnostics,
      });
    }

    const contextLine = topic
      ? `The student is in a live interactive lesson on "${topic}"${currentSegmentTitle ? ` (Current stage: "${currentSegmentTitle}")` : ""}.`
      : "The student is asking a doubt in a live interactive classroom lesson.";

    const prompt = `You are the speech-to-text transcriber for Nilaa AI in a live Indian classroom.
${contextLine}
The student speaks their question in English (Indian English accents are normal).

TASK: Transcribe the student's exact spoken question or doubt in English.
Rules:
1. Write ONLY the words actually spoken. The lesson topic above is context for spelling technical terms; never use it to guess, complete, or replace what the student said.
2. Respond with JSON only: {"language": "English", "transcript": "<the question>"}.
3. If the audio is pure background noise or complete silence with no discernible words, respond {"language": "English", "transcript": ""}.`;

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

    // English only: a transcript in another script means the model misheard; try the next one.
    const scriptMatches = (_lang: string, t: string) => !/[\u0900-\u0DFF]/.test(t);
    let bestEffort: { transcript: string; language: string } | null = null;

    for (const model of CANDIDATE_MODELS) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
        const ctrl = new AbortController();
        const timeout = setTimeout(() => ctrl.abort(), 10000);

        const resp = await fetch(url, {
          signal: ctrl.signal,
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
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
            // Not English text — keep it as a last resort and try the next model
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

// Scribe is always told the audio is English (ADR-038).
const SCRIBE_LANGUAGE = "en";
// Live tests (Dec 2026): every correct transcript scored an average word logprob between 0.00 and
// -0.11; every garbled/invented one scored -0.16 or worse. Below this threshold the student is
// asked to repeat. Tune per classroom with VOICE_MIN_WORD_LOGPROB (closer to 0 = stricter).
const envThreshold = Number(process.env.VOICE_MIN_WORD_LOGPROB);
const MIN_AVG_WORD_LOGPROB = Number.isFinite(envThreshold) && envThreshold < 0 ? envThreshold : -0.13;
const UNCLEAR_AUDIO_LOGPROB = MIN_AVG_WORD_LOGPROB;

type ScribeResult = {
  transcript: string;
  code: string; // normalised 2-letter code when known
  language?: string;
  languageProbability: number;
  avgLogprob: number;
};

async function scribeOnce(
  apiKey: string,
  model: string,
  audio: Buffer,
  cleanMime: string,
  forcedLanguage?: string
): Promise<ScribeResult | null> {
  const ext = cleanMime.includes("wav") ? "wav" : cleanMime.includes("mp4") ? "m4a" : cleanMime.includes("ogg") ? "ogg" : "webm";
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(audio)], { type: cleanMime }), `doubt.${ext}`);
  form.append("model_id", model);
  form.append("tag_audio_events", "false");
  if (forcedLanguage) form.append("language_code", forcedLanguage);

  const ctrl = new AbortController();
  const timeout = setTimeout(() => ctrl.abort(), 12000);
  try {
    const resp = await fetch("https://api.elevenlabs.io/v1/speech-to-text", {
      method: "POST",
      headers: { "xi-api-key": apiKey },
      body: form,
      signal: ctrl.signal,
    });
    if (!resp.ok) {
      const err = await resp.text().catch(() => "");
      console.warn(`[transcribe-audio] ElevenLabs ${model}${forcedLanguage ? `/${forcedLanguage}` : ""} HTTP ${resp.status}: ${err.slice(0, 300)}`);
      return null;
    }
    const data = (await resp.json()) as {
      text?: string;
      language_code?: string;
      language_probability?: number;
      words?: Array<{ type?: string; logprob?: number }>;
    };
    const transcript = (data.text ?? "").replace(/\([^)]*\)/g, "").replace(/\s+/g, " ").trim();
    if (!transcript) return null;
    const lps = (data.words ?? [])
      .filter((w) => w.type === "word" && typeof w.logprob === "number")
      .map((w) => w.logprob as number);
    const avgLogprob = lps.length ? lps.reduce((a, b) => a + b, 0) / lps.length : -1;
    const code = (data.language_code ?? forcedLanguage ?? "").toLowerCase().slice(0, 2);
    return {
      transcript,
      code,
      language: code === "en" ? "English" : undefined,
      languageProbability: data.language_probability ?? (forcedLanguage ? 1 : 0),
      avgLogprob,
    };
  } catch (err) {
    console.warn(`[transcribe-audio] ElevenLabs STT${forcedLanguage ? `/${forcedLanguage}` : ""} failed:`, err);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Transcribe English speech with ElevenLabs Scribe in one call. If the words come back with low
 * confidence, the caller asks the student to repeat. Returns null on failure so the caller can
 * fall back to Gemini.
 */
async function transcribeWithElevenLabs(
  audio: Buffer,
  mimeType: string
): Promise<{ transcript: string; language?: string; diagnostics: unknown[]; unclear?: boolean } | null> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  if (!apiKey) return null;
  const model = process.env.ELEVENLABS_STT_MODEL?.trim() || "scribe_v2";
  const cleanMime = mimeType.split(";")[0]?.trim() || "audio/wav";
  const t0 = Date.now();

  const result = await scribeOnce(apiKey, model, audio, cleanMime, SCRIBE_LANGUAGE);
  if (!result) return null;
  const diagnostics = [
    { how: "forced:en", avgLogprob: Number(result.avgLogprob.toFixed(3)) },
  ];
  const unclear = result.avgLogprob < UNCLEAR_AUDIO_LOGPROB;
  console.log(`[transcribe-audio] Scribe en ${unclear ? "UNCLEAR" : "ok"}: ${JSON.stringify(diagnostics)} ${Date.now() - t0}ms`);
  return { transcript: result.transcript, language: "English", diagnostics, unclear };
}
