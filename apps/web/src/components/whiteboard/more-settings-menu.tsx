"use client";

import { useState } from "react";
import {
  SPEECH_INPUT_LANGUAGES,
  TEACHING_LANGUAGES,
  VOICE_PERSONAS,
  type WhiteboardPreferences,
  type WhiteboardSpeechInputLanguage,
  type WhiteboardTeachingLanguage,
  type WhiteboardVoicePersona,
} from "@/lib/whiteboard-engine";

type MenuView = "root" | "teaching_lang" | "voice" | "speech_input";

interface MoreSettingsMenuProps {
  preferences: WhiteboardPreferences;
  onUpdatePreferences: (patch: Partial<WhiteboardPreferences>) => void;
  onOpenHomeworkModal: () => void;
  onDownloadNotes: () => void;
  onClose: () => void;
}

export function MoreSettingsMenu({
  preferences,
  onUpdatePreferences,
  onOpenHomeworkModal,
  onDownloadNotes,
  onClose,
}: MoreSettingsMenuProps) {
  const [view, setView] = useState<MenuView>("root");

  return (
    <div
      role="menu"
      aria-label="More classroom settings"
      className="w-[292px] rounded-2xl border border-slate-200/90 bg-white p-2 shadow-[0_20px_50px_-14px_rgba(10,72,205,0.22)]"
    >
      {view === "root" ? (
        <div className="space-y-0.5">
          <button
            type="button"
            role="menuitemcheckbox"
            aria-checked={preferences.captionsEnabled}
            onClick={() =>
              onUpdatePreferences({
                captionsEnabled: !preferences.captionsEnabled,
              })
            }
            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:bg-slate-50"
          >
            <span className="flex items-center gap-2.5">
              <span
                className={`inline-flex h-4 w-4 items-center justify-center text-xs font-bold ${
                  preferences.captionsEnabled
                    ? "text-[#1D4ED8]"
                    : "text-transparent"
                }`}
                aria-hidden="true"
              >
                ✓
              </span>
              <span>Captions</span>
            </span>
            <span className="text-xs text-slate-500">
              {preferences.captionsEnabled ? "On" : "Off"}
            </span>
          </button>

          <hr className="my-1 border-slate-100" />

          <button
            type="button"
            role="menuitem"
            onClick={() => setView("teaching_lang")}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50"
          >
            <div>
              <p className="text-sm font-medium text-slate-900">
                Nilaa AI teaches in
              </p>
              <p className="text-xs text-slate-500">
                {preferences.teachingLanguage}
              </p>
            </div>
            <span className="text-slate-400" aria-hidden="true">
              ›
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => setView("voice")}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50"
          >
            <div>
              <p className="text-sm font-medium text-slate-900">
                Nilaa AI&apos;s voice
              </p>
              <p className="text-xs text-slate-500">
                {preferences.voicePersona} · {preferences.voiceSpeed}x
              </p>
            </div>
            <span className="text-slate-400" aria-hidden="true">
              ›
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => setView("speech_input")}
            className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-50"
          >
            <div>
              <p className="text-sm font-medium text-slate-900">I speak</p>
              <p className="text-xs text-slate-500">
                {preferences.speechInputLanguage}
              </p>
            </div>
            <span className="text-slate-400" aria-hidden="true">
              ›
            </span>
          </button>

          <hr className="my-1 border-slate-100" />

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onClose();
              onOpenHomeworkModal();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:bg-[#EEF2FF]/70 hover:text-[#0A48CD]"
          >
            <span aria-hidden="true" className="text-[#1D4ED8]">
              ↑
            </span>
            <span>Show Nilaa AI my homework</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => {
              onDownloadNotes();
              onClose();
            }}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-800 transition hover:bg-slate-50"
          >
            <span aria-hidden="true" className="text-slate-500">
              ↓
            </span>
            <span>Download lesson notes</span>
          </button>
        </div>
      ) : null}

      {view === "teaching_lang" ? (
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setView("root")}
            className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-slate-50"
          >
            <span>‹ Back</span>
            <span className="text-slate-400">· Teaching Language</span>
          </button>
          {TEACHING_LANGUAGES.map((lang) => {
            const active = preferences.teachingLanguage === lang.id;
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => {
                  onUpdatePreferences({
                    teachingLanguage: lang.id as WhiteboardTeachingLanguage,
                  });
                  setView("root");
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm ${
                  active
                    ? "bg-[#EEF2FF] font-semibold text-[#0A48CD]"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span>{lang.nativeLabel}</span>
                {active ? <span className="text-[#1D4ED8]">✓</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {view === "voice" ? (
        <div className="space-y-1.5 p-1">
          <button
            type="button"
            onClick={() => setView("root")}
            className="flex w-full items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-[#1D4ED8] hover:bg-slate-50"
          >
            <span>‹ Back</span>
            <span className="text-slate-400">· Voice & Pacing</span>
          </button>
          {VOICE_PERSONAS.map((persona) => {
            const active = preferences.voicePersona === persona.id;
            return (
              <button
                key={persona.id}
                type="button"
                onClick={() =>
                  onUpdatePreferences({
                    voicePersona: persona.id as WhiteboardVoicePersona,
                  })
                }
                className={`w-full rounded-xl px-3 py-2 text-left ${
                  active
                    ? "bg-[#EEF2FF] text-[#0A48CD]"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between text-sm font-semibold">
                  <span>{persona.id}</span>
                  {active ? <span className="text-[#1D4ED8]">✓</span> : null}
                </div>
                <p className="text-xs text-slate-500">{persona.subtitle}</p>
              </button>
            );
          })}
          <div className="pt-1">
            <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Speaking Speed
            </p>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 px-1">
              {[0.85, 1, 1.2].map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => onUpdatePreferences({ voiceSpeed: spd })}
                  className={`rounded-lg py-1.5 text-xs font-semibold ${
                    preferences.voiceSpeed === spd
                      ? "bg-[#1565E8] text-white"
                      : "border border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {view === "speech_input" ? (
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setView("root")}
            className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-slate-50"
          >
            <span>‹ Back</span>
            <span className="text-slate-400">· Microphone Language</span>
          </button>
          {SPEECH_INPUT_LANGUAGES.map((lang) => {
            const active = preferences.speechInputLanguage === lang.id;
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => {
                  onUpdatePreferences({
                    speechInputLanguage: lang.id as WhiteboardSpeechInputLanguage,
                  });
                  setView("root");
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm ${
                  active
                    ? "bg-[#EEF2FF] font-semibold text-[#0A48CD]"
                    : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span>{lang.id}</span>
                {active ? <span className="text-[#1D4ED8]">✓</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
