import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "katex/dist/katex.min.css";
import { AppShell } from "@/components/app-shell";
import { AuthProvider } from "@/lib/auth-context";
import { LanguageProvider } from "@/lib/language-context";
import "./globals.css";

// Fonts are bundled with the app (src/fonts, SIL Open Font License, from Fontsource) so the
// build never depends on downloading from Google Fonts, whose file links this Next.js
// version can no longer parse.
const fraunces = localFont({
  variable: "--font-display",
  display: "swap",
  src: [
    { path: "../fonts/fraunces-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/fraunces-latin-600-italic.woff2", weight: "600", style: "italic" },
    { path: "../fonts/fraunces-latin-700-normal.woff2", weight: "700", style: "normal" },
    { path: "../fonts/fraunces-latin-700-italic.woff2", weight: "700", style: "italic" },
  ],
});

const plusJakarta = localFont({
  variable: "--font-sans",
  display: "swap",
  src: [
    { path: "../fonts/plus-jakarta-sans-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/plus-jakarta-sans-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/plus-jakarta-sans-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "../fonts/plus-jakarta-sans-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
});

// Rounded display face used only for the "Nilaa AI" wordmark (matches the logo's letters).
const comfortaa = localFont({
  variable: "--font-brand",
  display: "swap",
  src: [{ path: "../fonts/comfortaa-latin-700-normal.woff2", weight: "700", style: "normal" }],
});

const ibmPlexMono = localFont({
  variable: "--font-mono",
  display: "swap",
  src: [
    { path: "../fonts/ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/ibm-plex-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "../fonts/ibm-plex-mono-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
});

export const metadata: Metadata = {
  title: "Nilaa AI — Online Tutoring & Global Learning Platform",
  description:
    "Nilaa AI: live AI whiteboard tutoring for Classes 6–12, with CBSE, JEE, NEET and SAT prep, practice and progress tracking. By GO4GURU Inc. (USA & India).",
  applicationName: "Nilaa AI",
  icons: { icon: "/brand/nilaa-ai-icon.png", apple: "/brand/nilaa-ai-icon.png" },
  openGraph: {
    siteName: "Nilaa AI",
    images: [{ url: "/brand/nilaa-ai-banner.jpg", width: 1200, height: 400, alt: "Nilaa AI" }],
    title: "Nilaa AI — Online Tutoring & Global Learning Platform",
    description:
      "Live whiteboard online tutoring across USA & India, Grades 6–12 STEM mastery, exam prep, parent progress summaries, and international educational tours.",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${plusJakarta.variable} ${ibmPlexMono.variable} ${comfortaa.variable}`}
    >
      <body className="min-h-screen font-sans antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-[#1565E8] focus:px-3 focus:py-2 focus:text-white"
        >
          Skip to main content
        </a>
        <AuthProvider>
          <LanguageProvider>
            <AppShell>{children}</AppShell>
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
