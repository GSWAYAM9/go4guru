export interface CharacterCue {
  char: string;
  startMs: number;
  endMs: number;
  viseme: number; // 0: closed, 1: slight/dental, 2: mid-vowel, 3: round, 4: wide open
}

export interface TTSGenerationRequest {
  text: string;
  language?: string;
  voicePersona?: "Nilaa AI" | "Anna" | "Riya Ma'am" | "Arun Sir" | "Studio Tutor" | "Warm Mentor" | "Concise Coach" | string;
  voiceSpeed?: number;
  chunkIndex?: number;
}

export interface TTSGenerationResponse {
  audioUrl?: string; // data:audio/mp3;base64,...
  durationMs: number;
  wordCues: Array<{ word: string; startMs: number; endMs: number }>;
  charCues?: CharacterCue[];
  provider: "elevenlabs" | "elevenlabs_fallback" | "browser_tts";
  voiceName: string;
}

// Map characters and phonemes to 5 photorealistic viseme steps
export function mapCharToViseme(char: string): number {
  const c = char.toLowerCase();
  // Viseme 0: Closed mouth (bilabials: m, b, p, and pauses/silence)
  if (/[mbp\s\.,;:!\?\-\(\)\n]/.test(c)) return 0;
  // Viseme 3: Rounded lips (o, u, w)
  if (/[ouw]/.test(c)) return 3;
  // Viseme 4: Wide open vowel (a)
  if (/[a]/.test(c)) return 4;
  // Viseme 2: Mid-vowel (e, i, y)
  if (/[eiy]/.test(c)) return 2;
  // Viseme 1: Slight opening / Dental & fricative (t, d, s, z, f, v, th, n, l, r, k, g, etc.)
  return 1;
}

// Default ElevenLabs high-quality voices:
// Nilaa AI: Warm, articulate, crystal-clear female educator (matches Simli Avatar)
const VOICE_MAP: Record<string, string> = {
  "Nilaa AI": "EXAVITQu4vr4xnSDxMaL", // Bella / Warm articulate female educator
  "Anna": "EXAVITQu4vr4xnSDxMaL",
  "Riya Ma'am": "EXAVITQu4vr4xnSDxMaL",
  "Arun Sir": "VR6AewLTigWG4xSOukaG",
  "Warm Mentor": "EXAVITQu4vr4xnSDxMaL",
  "Studio Tutor": "21m00Tcm4TlvDq8ikWAM",
  "Concise Coach": "pFZP5JQG7iQjIQuC4Bku",
};

export function normalizeMathForSpeech(text: string, language = "English"): string {
  let s = text.replace(/\$\$/g, " ").replace(/\$/g, " ");

  if (language === "Hindi" || language === "Hinglish") {
    s = s.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1 बटा $2");
    s = s.replace(/\\sqrt\{([^}]+)\}/g, "अंडर रूट $1");
    s = s.replace(/\\sum/g, "सिग्मा");
    s = s.replace(/\\vec\{([^}]+)\}/g, "वेक्टर $1");
    s = s.replace(/\\Delta/g, "डेल्टा");
    s = s.replace(/\\implies/g, "का अर्थ है");
    s = s.replace(/\\iff/g, "यदि और केवल यदि");
    s = s.replace(/\s*=\s*/g, " बराबर ");
    s = s.replace(/\s*\+\s*/g, " प्लस ");
    s = s.replace(/(?<=\w)\s*-\s*(?=\w)/g, " माइनस ");
    s = s.replace(/\\times/g, " गुणा ");
  } else if (language === "Tamil") {
    s = s.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1 கீழ் $2");
    s = s.replace(/\\sqrt\{([^}]+)\}/g, "வர்க்கமூலம் $1");
    s = s.replace(/\\sum/g, "கூட்டுத்தொகை");
    s = s.replace(/\\vec\{([^}]+)\}/g, "திசையன் $1");
    s = s.replace(/\s*=\s*/g, " சமம் ");
    s = s.replace(/\s*\+\s*/g, " கூட்டல் ");
    s = s.replace(/(?<=\w)\s*-\s*(?=\w)/g, " கழித்தல் ");
    s = s.replace(/\\times/g, " பெருக்கல் ");
  } else {
    s = s.replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "$1 over $2");
    s = s.replace(/\\sqrt\{([^}]+)\}/g, "square root of $1");
    s = s.replace(/\\sin/g, " sine ").replace(/\\cos/g, " cosine ").replace(/\\tan/g, " tangent ");
    s = s.replace(/\\times/g, " times ").replace(/\\cdot/g, " dot ");
    s = s.replace(/\\sum/g, " sum of ");
    s = s.replace(/\\vec\{([^}]+)\}/g, "vector $1");
    s = s.replace(/\\Delta/g, "delta");
    s = s.replace(/\\implies/g, " implies ");
    s = s.replace(/\s*=\s*/g, " equals ");
    s = s.replace(/\s*\+\s*/g, " plus ");
    s = s.replace(/(?<=\w)\s*-\s*(?=\w)/g, " minus ");
  }

  s = s.replace(/([A-Za-z0-9\)]+)\^2\b/g, "$1 squared");
  s = s.replace(/([A-Za-z0-9\)]+)\^3\b/g, "$1 cubed");
  s = s.replace(/([A-Za-z0-9\)]+)\^([0-9]+)/g, "$1 to the power of $2");
  s = s.replace(/([A-Za-z]+)_([0-9]+)/g, "$1 sub $2");
  s = s.replace(/\\mathrm\{([^}]+)\}/g, "$1");
  s = s.replace(/\\text\{([^}]+)\}/g, "$1");
  s = s.replace(/\\,/g, " ");

  return s.replace(/\s+/g, " ").trim();
}

export async function synthesizeLessonChunkSpeech(
  req: TTSGenerationRequest
): Promise<TTSGenerationResponse> {
  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const rawPersona = req.voicePersona || "Nilaa AI";
  const isMale = /arun|sir|male|guy/i.test(rawPersona);
  const persona = isMale ? "Arun Sir" : "Nilaa AI";
  const voiceId = isMale ? (VOICE_MAP["Arun Sir"] || "VR6AewLTigWG4xSOukaG") : (VOICE_MAP["Nilaa AI"] || "EXAVITQu4vr4xnSDxMaL");
  const cleanText = normalizeMathForSpeech(req.text, req.language);

  // Generate realistic fallback character cues and word cues
  const words = cleanText.split(/\s+/).filter(Boolean);
  const avgWpm = 145 * (req.voiceSpeed || 1.0);
  const totalDurationMs = Math.max(2500, Math.round((words.length / avgWpm) * 60 * 1000));
  const msPerWord = totalDurationMs / Math.max(1, words.length);

  const fallbackWordCues = words.map((word, idx) => ({
    word,
    startMs: Math.round(idx * msPerWord),
    endMs: Math.round((idx + 1) * msPerWord),
  }));

  const fallbackCharCues: CharacterCue[] = [];
  let curMs = 0;
  const msPerChar = totalDurationMs / Math.max(1, cleanText.length);
  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];
    const end = Math.round(curMs + msPerChar);
    fallbackCharCues.push({
      char: ch,
      startMs: Math.round(curMs),
      endMs: end,
      viseme: mapCharToViseme(ch),
    });
    curMs = end;
  }

  if (!apiKey) {
    return {
      durationMs: totalDurationMs,
      wordCues: fallbackWordCues,
      charCues: fallbackCharCues,
      provider: "browser_tts",
      voiceName: persona,
    };
  }

  try {
    // Request speech with character-level alignment timestamps for sub-millisecond lip synchronization
    const url = `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/with-timestamps`;
    const resp = await fetch(url, {
      method: "POST",
      headers: {
        "xi-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: cleanText,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.05,
          use_speaker_boost: true,
        },
      }),
    });

    if (resp.ok) {
      const data = (await resp.json()) as {
        audio_base64?: string;
        alignment?: {
          characters: string[];
          character_start_times_seconds: number[];
          character_end_times_seconds: number[];
        };
      };

      if (data.audio_base64 && data.alignment) {
        const audioUrl = `data:audio/mp3;base64,${data.audio_base64}`;
        const chars = data.alignment.characters || [];
        const starts = data.alignment.character_start_times_seconds || [];
        const ends = data.alignment.character_end_times_seconds || [];

        const charCues: CharacterCue[] = [];
        const wordCues: Array<{ word: string; startMs: number; endMs: number }> = [];

        let currentWord = "";
        let wordStartMs = 0;

        for (let i = 0; i < chars.length; i++) {
          const ch = chars[i];
          const startMs = Math.round((starts[i] ?? 0) * 1000);
          const endMs = Math.round((ends[i] ?? (starts[i] ?? 0) + 0.05) * 1000);

          charCues.push({
            char: ch,
            startMs,
            endMs,
            viseme: mapCharToViseme(ch),
          });

          if (/\s/.test(ch)) {
            if (currentWord.trim()) {
              wordCues.push({
                word: currentWord.trim(),
                startMs: wordStartMs,
                endMs: startMs,
              });
              currentWord = "";
            }
          } else {
            if (!currentWord) {
              wordStartMs = startMs;
            }
            currentWord += ch;
          }
        }

        if (currentWord.trim()) {
          const lastEnd = ends.length > 0 ? Math.round(ends[ends.length - 1] * 1000) : totalDurationMs;
          wordCues.push({
            word: currentWord.trim(),
            startMs: wordStartMs,
            endMs: lastEnd,
          });
        }

        const calculatedDuration =
          ends.length > 0 ? Math.round(ends[ends.length - 1] * 1000) : totalDurationMs;

        return {
          audioUrl,
          durationMs: calculatedDuration,
          wordCues: wordCues.length > 0 ? wordCues : fallbackWordCues,
          charCues,
          provider: "elevenlabs",
          voiceName: persona,
        };
      }
    } else {
      console.warn(`ElevenLabs TTS returned HTTP ${resp.status}; falling back to browser TTS.`);
    }
  } catch (err) {
    console.error("ElevenLabs TTS request error:", err);
  }

  return {
    durationMs: totalDurationMs,
    wordCues: fallbackWordCues,
    charCues: fallbackCharCues,
    provider: "elevenlabs_fallback",
    voiceName: persona,
  };
}
