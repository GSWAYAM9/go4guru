import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { INTRO_VIDEO, IntroVideo } from "@/components/landing/intro-video";

beforeAll(() => {
  Object.defineProperty(HTMLMediaElement.prototype, "play", { configurable: true, value: vi.fn(() => Promise.resolve()) });
  Object.defineProperty(HTMLMediaElement.prototype, "pause", { configurable: true, value: vi.fn() });
});

describe("IntroVideo", () => {
  it("starts muted with English captions and an MP4 + WebM source", () => {
    render(<IntroVideo />);
    const video = screen.getByLabelText(/introduces herself/i) as HTMLVideoElement;
    expect(video.muted).toBe(true);
    expect(video.getAttribute("poster")).toBe(INTRO_VIDEO.poster);
    expect([...video.querySelectorAll("source")].map((s) => s.getAttribute("type"))).toEqual([
      "video/mp4",
      "video/webm",
    ]);
    expect(video.querySelector("track")?.getAttribute("srclang")).toBe("en");
  });

  it("turns the voice on from the start when asked", () => {
    render(<IntroVideo />);
    const video = screen.getByLabelText(/introduces herself/i) as HTMLVideoElement;
    fireEvent.click(screen.getByRole("button", { name: /sound/i }));
    expect(video.muted).toBe(false);
    expect(video.currentTime).toBe(0);
    expect(screen.getByRole("button", { name: /Mute/i })).toBeTruthy();
  });

  it("offers topics and a free lesson when the video ends", () => {
    render(<IntroVideo />);
    fireEvent.ended(screen.getByLabelText(/introduces herself/i));
    expect(screen.getByText("Which topic shall we start with?")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Quadratic equations" }).getAttribute("href")).toBe(
      "/whiteboard?topic=Quadratic%20equations"
    );
    expect(screen.getByRole("link", { name: "Start a free lesson" }).getAttribute("href")).toBe("/register");
    expect(screen.getByRole("button", { name: "Watch again" })).toBeTruthy();
  });
});
