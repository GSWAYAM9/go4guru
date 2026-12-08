/* eslint-disable @next/next/no-img-element -- small static brand images; next/image adds nothing here */
import { BRAND_NAME } from "@/lib/brand";

/** The Nilaa AI wordmark picture (white letters on sky blue). Height sets the size. */
export function BrandLogo({ className = "h-9" }: { className?: string }) {
  return (
    <img
      src="/brand/nilaa-ai-logo.png"
      alt={BRAND_NAME}
      width={840}
      height={259}
      className={`w-auto shrink-0 rounded-lg shadow-[0_6px_16px_-8px_rgb(10_72_205/0.6)] ${className}`}
    />
  );
}

/** Square Nilaa AI icon (white N on sky blue), for tight spaces and avatars. */
export function BrandMark({ className = "h-8 w-8", label }: { className?: string; label?: string }) {
  return (
    <img
      src="/brand/nilaa-ai-icon.png"
      alt={label ?? ""}
      aria-hidden={label ? undefined : true}
      width={512}
      height={512}
      className={`shrink-0 rounded-[22%] ${className}`}
    />
  );
}

/**
 * "Nilaa AI" written in the logo's rounded letters with a sky-blue gradient, a cyan "AI"
 * and a soft swoosh underneath. Use it where the name is a heading, not in running text.
 */
export function BrandName({
  className = "text-xl",
  tone = "light",
  swoosh = true,
}: {
  className?: string;
  /** "light" for pale backgrounds, "dark" for navy/blue backgrounds. */
  tone?: "light" | "dark";
  swoosh?: boolean;
}) {
  return (
    <span className={`g4g-brand-name ${tone === "dark" ? "is-dark" : ""} ${swoosh ? "has-swoosh" : ""} ${className}`}>
      <span className="g4g-brand-nilaa">Nilaa</span>{" "}
      <span className="g4g-brand-ai">AI</span>
    </span>
  );
}
