"use client";

export function Go4GuruMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="36" height="36" rx="10" fill="#0B104A" />
      <path
        d="M11 23.5C11 16.8 14.9 11.5 21.5 11.5C23.5 11.5 25.2 12 26.5 12.9"
        stroke="#60A5FA"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M25.5 18H18.5V24.5C22.4 24.5 25.5 21.8 25.5 18Z"
        fill="#FFFFFF"
      />
      <circle cx="13.5" cy="24.2" r="2.3" fill="#F59E0B" />
    </svg>
  );
}
