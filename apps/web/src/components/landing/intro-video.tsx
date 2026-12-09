"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { topicLessonHref } from "@/lib/landing-data";

export const INTRO_VIDEO = {
  mp4: "/brand/intro/nilaa-intro.mp4",
  webm: "/brand/intro/nilaa-intro.webm",
  poster: "/brand/intro/nilaa-intro-poster.jpg",
  captions: "/brand/intro/nilaa-intro.en.vtt",
} as const;

const END_TOPICS = ["Quadratic equations", "Newton's laws of motion", "Chemical bonding", "Cell structure"];

/**
 * The Nilaa AI teacher introducing herself (ADR-037). Plays silently with captions,
 * because browsers block sound until the visitor interacts; one tap turns the voice on and
 * restarts from the beginning. At the end it answers her question with topic buttons.
 * With "reduce motion" switched on it waits for a tap instead of playing by itself.
 */
export function IntroVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [ended, setEnded] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [caption, setCaption] = useState("");

  // Captions are drawn by the page (the track stays "hidden"), so they wrap inside the frame
  // and sit above the sound button instead of being cut off by the browser's own renderer.
  useEffect(() => {
    const track = videoRef.current?.textTracks?.[0];
    if (!track) return;
    track.mode = "hidden";
    const onCue = () => {
      const cues = track.activeCues ? Array.from(track.activeCues) : [];
      setCaption(cues.map((c) => (c as VTTCue).text).join(" "));
    };
    track.addEventListener("cuechange", onCue);
    return () => track.removeEventListener("cuechange", onCue);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // play() returns a promise in browsers (rejected if autoplay is blocked); older engines return nothing.
    if (!reduce) video.play()?.catch?.(() => setPlaying(false));
  }, []);

  function playWithSound() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = false;
    setMuted(false);
    video.currentTime = 0;
    setEnded(false);
    video.play()?.catch?.(() => setPlaying(false));
  }

  function toggleSound() {
    const video = videoRef.current;
    if (!video) return;
    if (muted) {
      playWithSound();
    } else {
      video.muted = true;
      setMuted(true);
    }
  }

  return (
    <figure className="relative mx-auto w-full max-w-md">
      <div className="relative overflow-hidden rounded-3xl border border-white bg-[#0A48CD] shadow-[0_30px_70px_-35px_rgb(10_72_205/0.65)] ring-1 ring-[#1565E8]/15">
        <video
          ref={videoRef}
          className="aspect-square w-full object-cover"
          poster={INTRO_VIDEO.poster}
          muted={muted}
          playsInline
          preload="metadata"
          aria-label="Nilaa, the AI teacher, introduces herself"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setEnded(true);
            setPlaying(false);
          }}
        >
          <source src={INTRO_VIDEO.mp4} type="video/mp4" />
          <source src={INTRO_VIDEO.webm} type="video/webm" />
          <track kind="captions" src={INTRO_VIDEO.captions} srcLang="en" label="English" />
        </video>

        {caption && !ended ? (
          <p
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-4 bottom-16 mx-auto w-fit max-w-[92%] rounded-lg bg-slate-950/70 px-3 py-1.5 text-center text-[15px] font-medium leading-snug text-white backdrop-blur-sm sm:text-base"
          >
            {caption}
          </p>
        ) : null}

        <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-[#0A48CD] shadow-sm backdrop-blur">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
          Nilaa · AI teacher
        </span>

        {!ended ? (
          <button
            type="button"
            onClick={playing || !muted ? toggleSound : playWithSound}
            className="absolute bottom-3 right-3 inline-flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-2 text-sm font-semibold text-[#0A48CD] shadow-md backdrop-blur transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <span aria-hidden="true">{muted ? "🔈" : "🔊"}</span>
            {muted ? (playing ? "Tap for sound" : "Play with sound") : "Mute"}
          </button>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-gradient-to-b from-[#0A48CD]/85 via-[#1565E8]/85 to-[#1E90FF]/85 p-6 text-center text-white backdrop-blur-sm">
            <p className="text-lg font-bold">Which topic shall we start with?</p>
            <ul className="flex flex-wrap justify-center gap-2">
              {END_TOPICS.map((topic) => (
                <li key={topic}>
                  <Link
                    href={topicLessonHref(topic)}
                    className="inline-block rounded-full bg-white/95 px-3.5 py-1.5 text-sm font-semibold text-[#0A48CD] shadow-sm hover:bg-white"
                  >
                    {topic}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/register"
                className="rounded-lg bg-white px-4 py-2 text-sm font-bold text-[#0A48CD] shadow hover:bg-sky-50"
              >
                Start a free lesson
              </Link>
              <button
                type="button"
                onClick={playWithSound}
                className="rounded-lg border border-white/60 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
              >
                Watch again
              </button>
            </div>
          </div>
        )}
      </div>
      <figcaption className="mt-3 text-center text-xs text-slate-500">
        A real recording of the Nilaa AI teacher. Lessons use the same voice and face.
      </figcaption>
    </figure>
  );
}
