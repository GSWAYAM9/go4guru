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
  title: "Go4Guru by GO4GURU Inc. — Online Tutoring & Global Learning Platform",
  description:
    "Online Tutoring (USA & India) and International Educational Tour Operators by GO4GURU Inc. Live whiteboard tutoring, Grades 6–12 STEM practice, CBSE, JEE, NEET & SAT prep.",
  openGraph: {
    title: "Go4Guru by GO4GURU Inc. — Online Tutoring & Global Learning Platform",
    description:
      "Live whiteboard online tutoring across USA & India, Grades 6–12 STEM mastery, exam prep, parent progress summaries, and international educational tours.",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${plusJakarta.variable} ${ibmPlexMono.variable}`}
    >
      <body className="min-h-screen font-sans antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-[#0B104A] focus:px-3 focus:py-2 focus:text-white"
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
