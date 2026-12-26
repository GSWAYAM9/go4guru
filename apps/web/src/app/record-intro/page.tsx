"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { decodeAudioDataToSimliChunks } from "@/lib/simli-audio-bridge";
import { RECORDING_SCRIPTS, type RecordingScriptId } from "@/lib/intro-video";

type Phase = "idle" | "preparing" | "connecting" | "recording" | "done" | "error";

interface IntroAssets {
  script: string;
  fileName: string;
  audioUrl: string;
  durationMs: number;
  wordCues: Array<{ word: string; startMs: number; endMs: number }>;
  sessionToken: string;
}

interface RecorderWindow extends Window {
  __introRecording?: {
    blob: Blob;
    leadInMs: number;
    wordCues: IntroAssets["wordCues"];
    chunk: (index: number, size: number) => Promise<string>;
  };
}

const LEAD_IN_MS = 1200;
const TAIL_MS = 1800;

/**
 * Admin tool: records the homepage introduction. Plays the fixed script through the Simli
 * teacher and records the avatar's returned video and audio together, so the voice and the
 * lip movement in the file stay in sync (ADR-037).
 */
export default function IntroVideoRecorderPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [message, setMessage] = useState("Press Record to make the homepage introduction video.");
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [scriptId, setScriptId] = useState<RecordingScriptId>("intro");
  const [fileName, setFileName] = useState("nilaa-intro.webm");
  const clientRef = useRef<{ stop: () => Promise<void> } | null>(null);

  useEffect(() => () => void clientRef.current?.stop().catch(() => {}), []);

  const record = useCallback(async () => {
    setDownloadUrl(null);
    setPhase("preparing");
    setMessage("Generating the voice…");
    try {
      const res = await fetch("/api/admin/intro-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scriptId }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
      const assets = body as IntroAssets;
      setFileName(assets.fileName);
      const chunks = await decodeAudioDataToSimliChunks(assets.audioUrl);

      setPhase("connecting");
      setMessage("Connecting the AI teacher…");
      const { SimliClient, LogLevel } = await import("simli-client");
      const client = new SimliClient(
        assets.sessionToken,
        videoRef.current!,
        audioRef.current!,
        null,
        LogLevel.CRITICAL
      );
      clientRef.current = client;
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error("The avatar did not start in time.")), 30000);
        client.on("start", () => {
          clearTimeout(timer);
          resolve();
        });
        client.start().catch(reject);
      });
      // Let the first frames settle before recording.
      await new Promise((r) => setTimeout(r, 1500));

      const videoStream = videoRef.current!.srcObject as MediaStream | null;
      const audioStream = audioRef.current!.srcObject as MediaStream | null;
      if (!videoStream || !audioStream) throw new Error("The avatar stream is not available.");
      const stream = new MediaStream([...videoStream.getVideoTracks(), ...audioStream.getAudioTracks()]);
      const mimeType = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find(
        (t) => MediaRecorder.isTypeSupported(t)
      );
      const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 5_000_000 });
      const parts: Blob[] = [];
      recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
      const stopped = new Promise<void>((r) => (recorder.onstop = () => r()));

      setPhase("recording");
      setMessage("Recording… keep this tab open.");
      recorder.start(500);
      await new Promise((r) => setTimeout(r, LEAD_IN_MS));
      for (const chunk of chunks) client.sendAudioData(chunk);
      await new Promise((r) => setTimeout(r, assets.durationMs + TAIL_MS + 1500));
      recorder.stop();
      await stopped;
      await client.stop().catch(() => {});
      clientRef.current = null;

      const blob = new Blob(parts, { type: mimeType || "video/webm" });
      (window as RecorderWindow).__introRecording = {
        blob,
        leadInMs: LEAD_IN_MS,
        wordCues: assets.wordCues,
        chunk: async (index, size) => {
          const slice = await blob.slice(index * size, (index + 1) * size).arrayBuffer();
          let binary = "";
          const bytes = new Uint8Array(slice);
          for (let i = 0; i < bytes.length; i += 0x8000) {
            binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
          }
          return btoa(binary);
        },
      };
      setDownloadUrl(URL.createObjectURL(blob));
      setPhase("done");
      setMessage(`Recorded ${(blob.size / 1_048_576).toFixed(1)} MB. Preview it below.`);
    } catch (err) {
      await clientRef.current?.stop().catch(() => {});
      clientRef.current = null;
      setPhase("error");
      setMessage(err instanceof Error ? err.message : "Recording failed.");
    }
  }, [scriptId]);

  const busy = phase === "preparing" || phase === "connecting" || phase === "recording";

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0A48CD]">Record a Nilaa AI teacher video</h1>
        <p className="mt-1 text-sm text-slate-600">
          Records the Nilaa AI teacher speaking one of the fixed scripts. Admins and allowed emails only.
        </p>
      </div>
      <label className="block text-sm font-semibold text-slate-700">
        Script
        <select
          value={scriptId}
          disabled={busy}
          onChange={(e) => setScriptId(e.target.value as RecordingScriptId)}
          className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-normal"
        >
          {Object.values(RECORDING_SCRIPTS).map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </label>
      <p className="rounded-lg bg-slate-50 p-3 text-sm leading-relaxed text-slate-700">
        {RECORDING_SCRIPTS[scriptId].text}
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void record()}
          disabled={busy}
          className="rounded-lg bg-[#1565E8] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0A48CD] disabled:opacity-50"
        >
          {phase === "done" ? "Record again" : "Record"}
        </button>
        <p role="status" data-phase={phase} className="text-sm text-slate-700">
          {message}
        </p>
      </div>
      <div className="overflow-hidden rounded-xl bg-slate-950">
        <video ref={videoRef} autoPlay playsInline muted className="aspect-square w-full object-cover" />
        <audio ref={audioRef} autoPlay muted />
      </div>
      {downloadUrl ? (
        <div className="space-y-2">
          <video src={downloadUrl} controls playsInline className="w-full rounded-xl" />
          <a href={downloadUrl} download={fileName} className="text-sm font-semibold text-[#1565E8] hover:underline">
            Download recording
          </a>
        </div>
      ) : null}
    </main>
  );
}
