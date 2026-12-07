"use client";

import { useEffect, useRef, useState, useMemo, useCallback } from "react";
import type { CharacterCue } from "@/lib/elevenlabs-tts-service";
import { decodeAudioDataToSimliChunks, simliResumeChunkIndex } from "@/lib/simli-audio-bridge";

/** "paused": the student paused the lesson; narration and lip-sync are frozen mid-sentence. */
export type AvatarTeacherState = "idle" | "speaking" | "listening" | "thinking" | "paused";

export interface AIAvatarTeacherProps {
  teacherName?: string;
  state: AvatarTeacherState;
  teachingLanguage: string;
  voiceSpeed?: number;
  activenessScore?: number;
  remainingTimeFormatted?: string;
  onToggleMute?: () => void;
  isMuted?: boolean;
  audioElement?: HTMLAudioElement | null;
  audioUrl?: string;
  wordCues?: Array<{ word: string; startMs: number; endMs: number }>;
  charCues?: CharacterCue[];
  spokenText?: string;
}

interface TeacherProfile {
  portraitUrl: string;
  visemesSpriteUrl: string;
  isMale: boolean;
  title: string;
  subtitle: string;
  mouth: {
    left: number;
    top: number;
    width: number;
    height: number;
  };
  eyes: {
    left: { x: number; y: number; w: number; h: number };
    right: { x: number; y: number; w: number; h: number };
    lidColorTop: string;
    lidColorBottom: string;
    lashColor: string;
  };
}

const NILAA_PROFILE: TeacherProfile = {
  portraitUrl: "/avatars/nilaa-ai-portrait.jpg",
  visemesSpriteUrl: "/avatars/riya-maam-visemes.png",
  isMale: false,
  title: "Nilaa AI",
  subtitle: "",
  mouth: {
    left: 42.19,
    top: 60.27,
    width: 15.625,
    height: 13.39,
  },
  eyes: {
    left: { x: 37.95, y: 47.6, w: 5.5, h: 3.2 },
    right: { x: 56.36, y: 47.6, w: 5.5, h: 3.2 },
    lidColorTop: "#e6c2a8",
    lidColorBottom: "#d09f80",
    lashColor: "#241815",
  },
};

const RIYA_PROFILE: TeacherProfile = {
  portraitUrl: "/avatars/riya-maam-portrait.jpg",
  visemesSpriteUrl: "/avatars/riya-maam-visemes.png",
  isMale: false,
  title: "Riya Ma'am",
  subtitle: "Senior Science & CBSE Educator",
  mouth: {
    left: 42.19,
    top: 60.27,
    width: 15.625,
    height: 13.39,
  },
  eyes: {
    left: { x: 37.95, y: 47.6, w: 5.5, h: 3.2 },
    right: { x: 56.36, y: 47.6, w: 5.5, h: 3.2 },
    lidColorTop: "#e6c2a8",
    lidColorBottom: "#d09f80",
    lashColor: "#241815",
  },
};

const ARUN_PROFILE: TeacherProfile = {
  portraitUrl: "/avatars/arun-sir-portrait.jpg",
  visemesSpriteUrl: "/avatars/arun-sir-visemes.png",
  isMale: true,
  title: "Arun Sir",
  subtitle: "JEE & NEET STEM Specialist",
  mouth: {
    left: 42.41,
    top: 56.55,
    width: 15.625,
    height: 13.39,
  },
  eyes: {
    left: { x: 40.18, y: 45.38, w: 5.5, h: 3.2 },
    right: { x: 54.13, y: 45.38, w: 5.5, h: 3.2 },
    lidColorTop: "#d6af8f",
    lidColorBottom: "#bf8f6e",
    lashColor: "#221815",
  },
};

export function AIAvatarTeacher({
  teacherName = "Nilaa AI",
  state = "idle",
  teachingLanguage = "English",
  voiceSpeed = 1.0,
  activenessScore = 61,
  remainingTimeFormatted = "24:30 left",
  onToggleMute,
  isMuted = false,
  audioElement = null,
  audioUrl,
  wordCues = [],
  charCues = [],
  spokenText = "",
}: AIAvatarTeacherProps) {
  const profile = useMemo(() => {
    if (/arun|sir/i.test(teacherName)) return ARUN_PROFILE;
    if (/riya/i.test(teacherName)) return RIYA_PROFILE;
    return NILAA_PROFILE;
  }, [teacherName]);

  // Simli WebRTC Video & Audio Refs
  const simliVideoRef = useRef<HTMLVideoElement | null>(null);
  const simliAudioRef = useRef<HTMLAudioElement | null>(null);
  const simliClientRef = useRef<any>(null);
  const [isSimliLive, setIsSimliLive] = useState(false);
  const [simliConnecting, setSimliConnecting] = useState(false);
  const [simliError, setSimliError] = useState<string | null>(null);
  const frameCapturedRef = useRef(false);

  // Capture pristine video frame from live Simli stream so static portrait matches live avatar perfectly
  const captureCleanFrame = useCallback(() => {
    if (frameCapturedRef.current) return;
    const video = simliVideoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;
    frameCapturedRef.current = true;
    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      // Development-only: saving a frame overwrites the shared portrait images.
      if (ctx && process.env.NODE_ENV !== "production") {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.95);
        fetch("/api/whiteboard/save-avatar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64: dataUrl }),
        }).catch(() => {});
      }
    } catch {
      // Ignore capture errors in constrained contexts
    }
  }, []);

  // Viseme frame: 0 (closed), 1 (slight/dental), 2 (mid vowel), 3 (round vowel), 4 (open vowel)
  const [visemeFrame, setVisemeFrame] = useState<number>(0);
  const [blinkProgress, setBlinkProgress] = useState<number>(0);
  const [waveHeights, setWaveHeights] = useState<number[]>([4, 8, 14, 20, 12, 6, 16, 9]);

  // Micro-kinematics posture transforms (head tilting, natural breathing)
  const [headTransform, setHeadTransform] = useState({
    y: 0,
    x: 0,
    rotate: 0,
    scale: 1,
  });

  const stateRef = useRef(state);
  stateRef.current = state;

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);

  // 1. Initialize Simli WebRTC Real-Time Avatar Teacher
  useEffect(() => {
    let isMounted = true;
    let timerId: NodeJS.Timeout | null = null;

    async function initSimli() {
      if (
        typeof window === "undefined" ||
        !simliVideoRef.current ||
        !simliAudioRef.current ||
        !isMounted
      ) {
        return;
      }

      try {
        setSimliConnecting(true);
        const res = await fetch("/api/whiteboard/simli-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });

        if (!res.ok) {
          throw new Error(`Simli token HTTP ${res.status}`);
        }

        const data = await res.json();
        if (!data.session_token || !isMounted) return;

        // Dynamic import to prevent any SSR window/WebRTC issues
        const { SimliClient, LogLevel } = await import("simli-client");
        if (!isMounted) return;

        const client = new SimliClient(
          data.session_token,
          simliVideoRef.current,
          simliAudioRef.current,
          null,
          LogLevel.CRITICAL // Suppress client-initiated disconnect and non-critical teardown logs
        );

        simliClientRef.current = client;

        client.on("start", () => {
          if (!isMounted) return;
          setIsSimliLive(true);
          setSimliConnecting(false);
          setSimliError(null);
        });

        client.on("stop", () => {
          if (!isMounted) return;
          setIsSimliLive(false);
        });

        client.on("error", (err: string) => {
          // Gracefully ignore client-initiated disconnection noise
          if (typeof err === "string" && err.includes("Client initiated disconnect")) {
            return;
          }
          console.warn("Simli WebRTC notice:", err);
        });

        try {
          await client.start();
        } catch (startErr: any) {
          const msg = String(startErr?.message || startErr || "");
          if (
            msg.includes("Client initiated disconnect") ||
            msg.includes("Called Disconnect") ||
            !isMounted
          ) {
            // Normal graceful client-side disconnection on page exit/refresh
            return;
          }
          throw startErr;
        }

        if (!isMounted) {
          client.stop().catch(() => {});
        }
      } catch (err: any) {
        const msg = String(err?.message || err || "");
        if (msg.includes("Client initiated disconnect") || msg.includes("Called Disconnect")) {
          return;
        }
        if (isMounted) {
          setSimliConnecting(false);
          setSimliError(err?.message || "WebRTC connecting");
        }
      }
    }

    // Debounce by 80ms to avoid StrictMode / rapid route transition cancellation loops
    timerId = setTimeout(() => {
      void initSimli();
    }, 80);

    return () => {
      isMounted = false;
      if (timerId) clearTimeout(timerId);
      if (simliClientRef.current) {
        const c = simliClientRef.current;
        simliClientRef.current = null;
        c.stop().catch(() => {});
      }
    };
  }, []);

  // 2. Feed ElevenLabs audio to Simli for real-time lip-synced video animation
  useEffect(() => {
    if (!simliClientRef.current || !isSimliLive) return;

    const currentAudioSrc = audioUrl || audioElement?.src;
    if (!currentAudioSrc || !currentAudioSrc.startsWith("data:audio")) return;

    let isCancelled = false;
    decodeAudioDataToSimliChunks(currentAudioSrc)
      .then((chunks) => {
        if (isCancelled || !simliClientRef.current) return;
        for (const chunk of chunks) {
          simliClientRef.current.sendAudioData(chunk);
        }
      })
      .catch((err) => {
        console.warn("Simli audio stream notice:", err);
      });

    return () => {
      isCancelled = true;
    };
  }, [audioUrl, audioElement?.src, isSimliLive]);

  // 2b. Pause/resume lip-sync with the lesson (ADR-028). Simli receives a whole sentence up
  // front, so on pause its buffer is cleared; on resume only the audio after the paused
  // position is sent again (chunks are 3000 samples at 16 kHz = 0.1875 s each).
  const prevStateRef = useRef<AvatarTeacherState>(state);
  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = state;
    const client = simliClientRef.current;
    if (!client || !isSimliLive) return;

    if (state === "paused" && prev !== "paused") {
      try {
        client.ClearBuffer?.();
      } catch {
        // ignore
      }
      return;
    }

    if (prev === "paused" && state === "speaking" && audioElement) {
      const src = audioUrl || audioElement.src;
      if (!src || !src.startsWith("data:audio")) return;
      const resumeAt = audioElement.currentTime;
      let cancelled = false;
      decodeAudioDataToSimliChunks(src)
        .then((chunks) => {
          if (cancelled || !simliClientRef.current) return;
          for (const chunk of chunks.slice(simliResumeChunkIndex(resumeAt))) {
            simliClientRef.current.sendAudioData(chunk);
          }
        })
        .catch((err) => console.warn("Simli resume notice:", err));
      return () => {
        cancelled = true;
      };
    }
  }, [state, isSimliLive, audioElement, audioUrl]);

  // 3a. Keep Simli's own audio output PERMANENTLY silent. LiveKit's track.attach() sets
  // `element.muted = false` whenever the stream carries audio, which un-muted this element after
  // our mount-time mute and played a delayed second copy of the narration ("two voices") until a
  // pause stopped it. Re-mute on every attach/play/volume change.
  useEffect(() => {
    const els = [simliAudioRef.current, simliVideoRef.current].filter(Boolean) as HTMLMediaElement[];
    const enforceSilence = (e?: Event) => {
      const el = (e?.currentTarget as HTMLMediaElement | undefined) ?? null;
      for (const m of el ? [el] : els) {
        if (!m.muted) m.muted = true;
        if (m.volume !== 0) m.volume = 0;
      }
    };
    enforceSilence();
    const events = ["volumechange", "play", "playing", "loadedmetadata", "emptied"] as const;
    for (const el of els) for (const ev of events) el.addEventListener(ev, enforceSilence);
    return () => {
      for (const el of els) for (const ev of events) el.removeEventListener(ev, enforceSilence);
    };
  }, []);

  // 3. Single authoritative voice source: local audioElement plays the clean ElevenLabs voice.
  // simliAudioRef is kept muted so Simli WebRTC loopback never doubles or delays the voice.
  useEffect(() => {
    if (simliAudioRef.current) {
      simliAudioRef.current.muted = true;
    }
    if (audioElement) {
      audioElement.muted = Boolean(isMuted);
    }
  }, [isMuted, audioElement]);

  // 4. Halt Audio on Interruption (Doubt mode / Pause / Thinking)
  useEffect(() => {
    if (state === "listening" || state === "idle" || state === "thinking") {
      if (simliAudioRef.current) {
        try {
          simliAudioRef.current.pause();
          simliAudioRef.current.currentTime = 0;
        } catch {
          // ignore
        }
      }
      if (audioElement && !audioElement.paused) {
        try {
          audioElement.pause();
        } catch {
          // ignore
        }
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    }
  }, [state, audioElement]);

  // 4. Natural Spontaneous Blinking Engine for Fallback & Idle
  useEffect(() => {
    let blinkTimeout: NodeJS.Timeout;
    let blinkAnimationId: number;

    const triggerBlink = () => {
      const startTime = performance.now();
      const blinkDuration = 135;

      const step = (now: number) => {
        const elapsed = now - startTime;
        if (elapsed < blinkDuration) {
          const progress = Math.sin((elapsed / blinkDuration) * Math.PI);
          setBlinkProgress(progress);
          blinkAnimationId = requestAnimationFrame(step);
        } else {
          setBlinkProgress(0);
          const isDoubleBlink = Math.random() < 0.15;
          const nextInterval = isDoubleBlink ? 120 : 2800 + Math.random() * 2600;
          blinkTimeout = setTimeout(triggerBlink, nextInterval);
        }
      };

      blinkAnimationId = requestAnimationFrame(step);
    };

    blinkTimeout = setTimeout(triggerBlink, 1500);

    return () => {
      clearTimeout(blinkTimeout);
      cancelAnimationFrame(blinkAnimationId);
    };
  }, []);

  // 5. Posture & Breathing Kinematics
  useEffect(() => {
    let animId: number;
    let startTime = performance.now();

    const animateHead = (now: number) => {
      const t = (now - startTime) / 1000;
      const breathY = Math.sin(t * 1.2) * 1.2;
      const breathScale = 1 + Math.sin(t * 1.2) * 0.003;

      let tiltX = 0;
      let tiltRotate = 0;

      if (stateRef.current === "speaking") {
        tiltX = Math.sin(t * 3.2) * 1.6 + Math.cos(t * 1.8) * 0.8;
        tiltRotate = Math.sin(t * 2.8) * 1.1;
      } else if (stateRef.current === "listening") {
        tiltX = 1.2;
        tiltRotate = 1.4;
      } else if (stateRef.current === "thinking") {
        tiltX = -1.0;
        tiltRotate = -1.2;
      }

      setHeadTransform({
        y: breathY,
        x: tiltX,
        rotate: tiltRotate,
        scale: breathScale,
      });

      animId = requestAnimationFrame(animateHead);
    };

    animId = requestAnimationFrame(animateHead);
    return () => cancelAnimationFrame(animId);
  }, []);

  // 6. Sub-Millisecond Character & Viseme Lip Synchronization (Fallback / Viseme Mode)
  useEffect(() => {
    if (state !== "speaking") {
      setVisemeFrame(0);
      return;
    }

    let cueInterval: NodeJS.Timeout | null = null;
    let animId: number | null = null;

    if (charCues && charCues.length > 0 && audioElement) {
      const updateVisemeFromAudio = () => {
        if (!audioElement || audioElement.paused || audioElement.ended) {
          if (stateRef.current !== "speaking") setVisemeFrame(0);
          return;
        }

        const currentMs = audioElement.currentTime * 1000;
        const activeCue = charCues.find(
          (c) => currentMs >= c.startMs && currentMs <= c.endMs
        );

        if (activeCue) {
          setVisemeFrame(activeCue.viseme);
        } else {
          const nearest = charCues.find(
            (c) => Math.abs(c.startMs - currentMs) < 60
          );
          setVisemeFrame(nearest ? nearest.viseme : 0);
        }

        animId = requestAnimationFrame(updateVisemeFromAudio);
      };

      animId = requestAnimationFrame(updateVisemeFromAudio);
    } else {
      let stepIndex = 0;
      const naturalPhonemeCycle = [0, 1, 2, 4, 3, 2, 1, 4, 2, 1, 0, 3, 1, 4, 2, 0];
      cueInterval = setInterval(() => {
        if (stateRef.current === "speaking") {
          const nextFrame = naturalPhonemeCycle[stepIndex % naturalPhonemeCycle.length];
          setVisemeFrame(nextFrame);
          stepIndex++;
        } else {
          setVisemeFrame(0);
        }
      }, 75);
    }

    return () => {
      if (cueInterval) clearInterval(cueInterval);
      if (animId) cancelAnimationFrame(animId);
    };
  }, [state, charCues, audioElement]);

  // 7. Web Audio FFT Analyser for Live Vocal Spectrum Overlay
  useEffect(() => {
    if (!audioElement || typeof window === "undefined") return;

    try {
      if (!audioCtxRef.current) {
        const AudioContextClass =
          window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          audioCtxRef.current = new AudioContextClass();
        }
      }

      const ctx = audioCtxRef.current;
      if (ctx && !analyserRef.current) {
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyserRef.current = analyser;

        if (!sourceNodeRef.current) {
          try {
            const source = ctx.createMediaElementSource(audioElement);
            source.connect(analyser);
            analyser.connect(ctx.destination);
            sourceNodeRef.current = source;
          } catch {
            // Element may already be connected
          }
        }
      }
    } catch {
      // Ignore audio node connection errors
    }

    let animId: number;
    const dataArray = new Uint8Array(16);

    const checkAudioWave = () => {
      if (stateRef.current === "speaking") {
        if (analyserRef.current && audioElement && !audioElement.paused) {
          analyserRef.current.getByteFrequencyData(dataArray);
          const heights = [
            Math.max(4, Math.round((dataArray[0] / 255) * 24)),
            Math.max(4, Math.round((dataArray[2] / 255) * 28)),
            Math.max(4, Math.round((dataArray[4] / 255) * 26)),
            Math.max(4, Math.round((dataArray[6] / 255) * 32)),
            Math.max(4, Math.round((dataArray[8] / 255) * 28)),
            Math.max(4, Math.round((dataArray[10] / 255) * 22)),
            Math.max(4, Math.round((dataArray[12] / 255) * 26)),
            Math.max(4, Math.round((dataArray[14] / 255) * 18)),
          ];
          setWaveHeights(heights);
        } else {
          setWaveHeights((prev) =>
            prev.map(() => Math.floor(4 + Math.random() * 18))
          );
        }
      }
      animId = requestAnimationFrame(checkAudioWave);
    };

    animId = requestAnimationFrame(checkAudioWave);
    return () => cancelAnimationFrame(animId);
  }, [audioElement]);

  return (
    <div className="flex flex-col gap-2">
      {/* Photorealistic Video / Avatar Container */}
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-950 border border-slate-800 shadow-xl group">
        {/* Simli WebRTC Video Stream (Primary Real Human Stream) */}
        <video
          ref={simliVideoRef}
          autoPlay
          muted
          playsInline
          onTimeUpdate={captureCleanFrame}
          onLoadedData={captureCleanFrame}
          onPlaying={captureCleanFrame}
          className={`absolute inset-0 h-full w-full object-cover z-10 transition-opacity duration-500 ${
            isSimliLive ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
        />
        <audio ref={simliAudioRef} autoPlay muted />

        {/* Photorealistic High-Fidelity Canvas Layer (Active behind or during connect) */}
        <div
          className={`relative h-full w-full overflow-hidden transition-transform duration-75 ${
            isSimliLive ? "opacity-0 pointer-events-none" : "opacity-100"
          }`}
          style={{
            transform: `translate3d(${headTransform.x}px, ${headTransform.y}px, 0px) rotate(${headTransform.rotate}deg) scale(${headTransform.scale})`,
            transformOrigin: "50% 85%",
          }}
        >
          {/* 1. Base Portrait Image */}
          <img
            src={profile.portraitUrl}
            alt={`${profile.title} - Real AI Avatar Teacher`}
            className="h-full w-full object-cover select-none pointer-events-none"
            draggable={false}
          />

          {/* 2. Seamless Real-Time Lip-to-Lip Viseme Mouth Layer (Only for non-WebRTC avatars) */}
          {profile.title !== "Nilaa AI" && (
            <div
              className="absolute pointer-events-none select-none transition-opacity duration-75"
              style={{
                left: `${profile.mouth.left}%`,
                top: `${profile.mouth.top}%`,
                width: `${profile.mouth.width}%`,
                height: `${profile.mouth.height}%`,
                backgroundImage: `url(${profile.visemesSpriteUrl})`,
                backgroundSize: "500% 100%",
                backgroundPosition: `${visemeFrame * 25}% 0%`,
                opacity: visemeFrame === 0 ? 0 : 1,
              }}
            />
          )}

          {/* 3. Natural Eyelid Blinking (Only for non-WebRTC avatars) */}
          {profile.title !== "Nilaa AI" && blinkProgress > 0.05 && (
            <>
              <div
                className="absolute pointer-events-none overflow-hidden"
                style={{
                  left: `${profile.eyes.left.x}%`,
                  top: `${profile.eyes.left.y}%`,
                  width: `${profile.eyes.left.w}%`,
                  height: `${profile.eyes.left.h}%`,
                  borderRadius: "50% 50% 45% 45%",
                  boxShadow: `0 1px 2px ${profile.eyes.lashColor}40`,
                }}
              >
                <div
                  className="w-full transition-all"
                  style={{
                    height: `${blinkProgress * 100}%`,
                    background: `linear-gradient(to bottom, ${profile.eyes.lidColorTop} 0%, ${profile.eyes.lidColorBottom} 85%, ${profile.eyes.lashColor} 100%)`,
                    borderRadius: "0 0 50% 50%",
                  }}
                />
              </div>

              <div
                className="absolute pointer-events-none overflow-hidden"
                style={{
                  left: `${profile.eyes.right.x}%`,
                  top: `${profile.eyes.right.y}%`,
                  width: `${profile.eyes.right.w}%`,
                  height: `${profile.eyes.right.h}%`,
                  borderRadius: "50% 50% 45% 45%",
                  boxShadow: `0 1px 2px ${profile.eyes.lashColor}40`,
                }}
              >
                <div
                  className="w-full transition-all"
                  style={{
                    height: `${blinkProgress * 100}%`,
                    background: `linear-gradient(to bottom, ${profile.eyes.lidColorTop} 0%, ${profile.eyes.lidColorBottom} 85%, ${profile.eyes.lashColor} 100%)`,
                    borderRadius: "0 0 50% 50%",
                  }}
                />
              </div>
            </>
          )}
        </div>

        {/* Live Audio Frequency Spectrum Wave Overlay */}
        {state === "speaking" && (
          <div
            className="absolute bottom-11 right-3 flex items-end gap-1 rounded-full bg-slate-950/80 px-2.5 py-1 backdrop-blur-xs z-20 border border-slate-700/50 shadow-sm"
            aria-label="Teacher voice activity visualizer"
          >
            {waveHeights.map((h, i) => (
              <span
                key={i}
                className="w-1 rounded-full bg-amber-400 transition-all duration-75"
                style={{ height: `${h}px` }}
              />
            ))}
          </div>
        )}

        {/* Top Floating Badges: Combined Bar */}
        <div className="absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-1 z-20 pointer-events-none">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <span className="flex items-center gap-1.5 rounded-md bg-slate-900/85 px-2 py-0.5 text-[11px] font-semibold text-slate-100 shadow-sm backdrop-blur-md border border-slate-700/60">
              {state === "paused" ? (
                <>
                  <span className="inline-block h-2 w-2 rounded-full bg-amber-400" />
                  PAUSED · {teachingLanguage}
                </>
              ) : (
                <>
                  <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE · {teachingLanguage}
                </>
              )}
            </span>
            <span className="rounded-md bg-indigo-900/80 px-1.5 py-0.5 text-[10px] font-medium text-indigo-200 backdrop-blur-md border border-indigo-700/60">
              {voiceSpeed}x
            </span>
          </div>

          <div className="pointer-events-auto shrink-0">
            <span
              className={`flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold shadow-sm backdrop-blur-md border ${
                state === "speaking"
                  ? "bg-amber-500/90 text-white border-amber-400/80"
                  : state === "listening"
                    ? "bg-emerald-600/90 text-white border-emerald-400/80"
                    : state === "thinking"
                      ? "bg-indigo-600/90 text-white border-indigo-400/80"
                      : state === "paused"
                        ? "bg-amber-100/95 text-amber-900 border-amber-300"
                        : "bg-slate-800/80 text-slate-200 border-slate-700/60"
              }`}
            >
              {state === "speaking" && "🗣️ Speaking..."}
              {state === "listening" && "👂 Listening to doubt..."}
              {state === "thinking" && "🧠 Thinking..."}
              {state === "paused" && "⏸ Paused"}
              {state === "idle" && "Ready"}
            </span>
          </div>
        </div>

        {/* Bottom Banner Over Video with Teacher Identity */}
        <div className="absolute inset-x-0 bottom-0 z-20 flex items-center justify-between bg-gradient-to-t from-slate-950/95 via-slate-950/70 to-transparent px-3 py-2">
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  state === "speaking"
                    ? "bg-amber-400 animate-ping"
                    : state === "listening"
                      ? "bg-emerald-400 animate-pulse"
                      : "bg-slate-400"
                }`}
              />
              <span className="text-sm font-bold text-white tracking-wide">{profile.title}</span>
            </div>
            {profile.subtitle ? (
              <span className="text-[10px] text-slate-300 font-medium">{profile.subtitle}</span>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-xs text-slate-300">{remainingTimeFormatted}</span>
            {onToggleMute && (
              <button
                type="button"
                onClick={onToggleMute}
                className="rounded-full bg-slate-800/80 p-1.5 text-slate-200 hover:bg-slate-700 hover:text-white transition-colors"
                title={isMuted ? "Unmute Teacher" : "Mute Teacher"}
                aria-label={isMuted ? "Unmute Teacher" : "Mute Teacher"}
              >
                {isMuted ? (
                  <svg
                    className="h-4 w-4 text-rose-400"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2"
                    />
                  </svg>
                ) : (
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z"
                    />
                  </svg>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Activeness & Engagement Bar */}
      <div className="flex items-center justify-between rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-1.5 text-xs text-amber-900">
        <div className="flex items-center gap-1.5 font-semibold">
          <span className="text-amber-600">⭐</span>
          <span>{activenessScore} activeness</span>
          <span className="text-amber-700/60 font-normal">· Stay on screen and answer when asked</span>
        </div>
      </div>
    </div>
  );
}
