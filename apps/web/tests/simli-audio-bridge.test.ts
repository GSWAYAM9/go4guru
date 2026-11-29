import { describe, it, expect } from "vitest";
import {
  base64ToArrayBuffer,
  splitPcm16IntoChunks,
} from "@/lib/simli-audio-bridge";

describe("simli-audio-bridge", () => {
  it("converts base64 data to ArrayBuffer properly", () => {
    // "SGVsbG8=" is "Hello" in base64
    const buffer = base64ToArrayBuffer("SGVsbG8=");
    expect(buffer.byteLength).toBe(5);
    const view = new Uint8Array(buffer);
    expect(String.fromCharCode(...view)).toBe("Hello");
  });

  it("handles data URL prefix in base64ToArrayBuffer", () => {
    const dataUrl = "data:audio/mp3;base64,SGVsbG8=";
    const buffer = base64ToArrayBuffer(dataUrl);
    expect(buffer.byteLength).toBe(5);
    const view = new Uint8Array(buffer);
    expect(String.fromCharCode(...view)).toBe("Hello");
  });

  it("splits PCM16 bytes into uniform chunk sizes", () => {
    // 6000 bytes = 3000 samples
    const totalBytes = 15000;
    const dummy = new Uint8Array(totalBytes);
    const chunks = splitPcm16IntoChunks(dummy, 3000); // 6000 bytes per chunk

    // 15000 / 6000 = 2 full chunks (6000 bytes) + 1 partial chunk (3000 bytes)
    expect(chunks.length).toBe(3);
    expect(chunks[0].byteLength).toBe(6000);
    expect(chunks[1].byteLength).toBe(6000);
    expect(chunks[2].byteLength).toBe(3000);
  });
});
