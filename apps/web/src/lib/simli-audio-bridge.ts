/**
 * Simli Audio Bridge
 * Converts audio buffers / MP3 base64 strings into 16kHz mono PCM16 chunks
 * required by Simli AI's real-time WebRTC neural avatar pipeline.
 */

export function base64ToArrayBuffer(base64String: string): ArrayBuffer {
  // Strip data URL prefix if present
  const cleanBase64 = base64String.replace(/^data:audio\/[^;]+;base64,/, "");
  const binaryString =
    typeof window !== "undefined"
      ? window.atob(cleanBase64)
      : Buffer.from(cleanBase64, "base64").toString("binary");
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Resamples an AudioBuffer to 16,000 Hz mono PCM16 (little-endian bytes)
 */
export function resampleTo16kMonoPcm16(audioBuffer: AudioBuffer): Uint8Array {
  const targetSampleRate = 16000;
  const numChannels = audioBuffer.numberOfChannels;
  const srcSampleRate = audioBuffer.sampleRate;
  const srcLength = audioBuffer.length;

  // Extract and mix to mono float array
  const monoSamples = new Float32Array(srcLength);
  if (numChannels === 1) {
    monoSamples.set(audioBuffer.getChannelData(0));
  } else {
    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.getChannelData(1);
    for (let i = 0; i < srcLength; i++) {
      monoSamples[i] = (ch0[i] + ch1[i]) * 0.5;
    }
  }

  // Resample to 16000Hz using linear interpolation
  const ratio = srcSampleRate / targetSampleRate;
  const targetLength = Math.max(1, Math.round(srcLength / ratio));
  const pcm16 = new Int16Array(targetLength);

  for (let i = 0; i < targetLength; i++) {
    const srcIndex = i * ratio;
    const indexFloor = Math.floor(srcIndex);
    const indexCeil = Math.min(srcLength - 1, indexFloor + 1);
    const fraction = srcIndex - indexFloor;

    const sample0 = monoSamples[indexFloor] ?? 0;
    const sample1 = monoSamples[indexCeil] ?? 0;
    const interpolated = sample0 + fraction * (sample1 - sample0);

    // Clamp float [-1.0, 1.0] to signed 16-bit integer [-32768, 32767]
    const clamped = Math.max(-1, Math.min(1, interpolated));
    pcm16[i] = clamped < 0 ? clamped * 32768 : clamped * 32767;
  }

  return new Uint8Array(pcm16.buffer);
}

/**
 * Splits raw PCM16 byte array into small frames suitable for streaming to Simli.
 * Simli standard buffer is 3000 samples = 6000 bytes (~187.5ms).
 */
export function splitPcm16IntoChunks(
  pcm16Bytes: Uint8Array,
  samplesPerChunk = 3000
): Uint8Array[] {
  const bytesPerChunk = samplesPerChunk * 2; // 16-bit = 2 bytes per sample
  const chunks: Uint8Array[] = [];

  for (let offset = 0; offset < pcm16Bytes.length; offset += bytesPerChunk) {
    const end = Math.min(pcm16Bytes.length, offset + bytesPerChunk);
    const chunk = pcm16Bytes.slice(offset, end);
    chunks.push(chunk);
  }

  return chunks;
}

/**
 * Helper to decode base64 MP3 into 16kHz PCM16 chunks for Simli
 */
export async function decodeAudioDataToSimliChunks(
  base64OrDataUrl: string,
  audioContext?: AudioContext
): Promise<Uint8Array[]> {
  if (typeof window === "undefined") return [];

  const ctx =
    audioContext ??
    new (window.AudioContext || (window as any).webkitAudioContext)({
      sampleRate: 16000,
    });

  const arrayBuffer = base64ToArrayBuffer(base64OrDataUrl);
  const decodedAudio = await ctx.decodeAudioData(arrayBuffer);
  const pcm16 = resampleTo16kMonoPcm16(decodedAudio);
  return splitPcm16IntoChunks(pcm16, 3000);
}

/** Seconds of audio in one Simli chunk (3000 samples at 16 kHz). */
export const SIMLI_CHUNK_SECONDS = 3000 / 16000;

/** Index of the first chunk to send again when resuming at `seconds` into the audio. */
export function simliResumeChunkIndex(seconds: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.floor(seconds / SIMLI_CHUNK_SECONDS);
}
