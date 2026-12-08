"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";

interface HomeworkUploadModalProps {
  topicTitle: string;
  onClose: () => void;
  onSubmitHomework: (payload: {
    promptText: string;
    imageDataUrl?: string;
    fileName?: string;
  }) => void;
}

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export function HomeworkUploadModal({
  topicTitle,
  onClose,
  onSubmitHomework,
}: HomeworkUploadModalProps) {
  const [promptText, setPromptText] = useState("");
  const [imagePreview, setImagePreview] = useState<string | undefined>();
  const [fileName, setFileName] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setError("Please upload a PNG, JPG, or WebP photo of your homework.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Please choose an image smaller than 5 MB.");
      return;
    }
    setError(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = promptText.trim();
    if (!cleaned && !imagePreview) {
      setError("Upload a homework photo or type the question to get a hint.");
      return;
    }
    onSubmitHomework({
      promptText: cleaned || `Photo homework (${fileName ?? "worksheet"})`,
      imageDataUrl: imagePreview,
      fileName,
    });
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hw-modal-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1D4ED8]">
              Socratic Homework Coach · Spoiler Guard On
            </p>
            <h2
              id="hw-modal-heading"
              className="mt-1 font-display text-xl font-bold text-[#0A48CD]"
            >
              Show Nilaa AI your homework
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Pin a problem from <strong>{topicTitle}</strong> onto the board.
              Nilaa AI starts with a guided first hint instead of spoiling the
              answer.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close homework upload dialog"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="hw-file-upload"
              className="block text-xs font-semibold text-slate-700"
            >
              Upload a photo of your notebook or worksheet (optional)
            </label>
            <input
              id="hw-file-upload"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileChange}
              className="mt-1.5 block w-full rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[#1565E8] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-[#0A48CD]"
            />
            {imagePreview ? (
              <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2">
                <img
                  src={imagePreview}
                  alt="Homework preview"
                  className="h-16 w-20 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-800">
                    {fileName}
                  </p>
                  <p className="text-[11px] text-emerald-700">
                    Ready to pin on the whiteboard
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setImagePreview(undefined);
                    setFileName(undefined);
                  }}
                  className="text-xs font-medium text-slate-500 hover:text-rose-600"
                >
                  Remove
                </button>
              </div>
            ) : null}
          </div>

          <div>
            <label
              htmlFor="hw-question-text"
              className="block text-xs font-semibold text-slate-700"
            >
              Type or paste the problem (or where you got stuck)
            </label>
            <textarea
              id="hw-question-text"
              rows={3}
              value={promptText}
              onChange={(e) => {
                setPromptText(e.target.value);
                if (error) setError(null);
              }}
              placeholder="e.g. Show that 3 + 2√5 is irrational, I'm unsure how to rearrange the fraction."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
            />
          </div>

          {error ? (
            <p role="alert" className="text-xs font-medium text-[#C2410C]">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#1565E8] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0A48CD]"
            >
              Pin to Board &amp; Get Hint 1
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
