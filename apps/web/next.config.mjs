import { PHASE_DEVELOPMENT_SERVER } from "next/constants.js";

/** @type {(phase: string) => import("next").NextConfig} */
export default function nextConfig(phase) {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER;

  return {
    distDir: isDev ? ".next-dev" : ".next",
    reactStrictMode: true,
    // Lint runs separately (`npm run lint`); don't block production deploys on lint findings.
    eslint: { ignoreDuringBuilds: true },
    productionBrowserSourceMaps: false,
    serverExternalPackages: ["pg", "node:sqlite"],
    transpilePackages: [
      "@go4guru/contracts",
      "@go4guru/ui",
      "@go4guru/whiteboard-schema",
    ],
    webpack(config, { dev }) {
      if (!dev) {
        config.cache = false;
      }
      return config;
    },
    // ADR-013: the FastAPI backend is a separate Vercel project. API_ORIGIN (server-side env var,
    // e.g. https://go4guru-api.vercel.app) makes the browser's same-origin /api/v1/* calls reach it.
    // Next.js's own /api/* routes (auth, whiteboard, ...) are matched first and are unaffected.
    async rewrites() {
      const apiOrigin = process.env.API_ORIGIN?.trim().replace(/\/+$/, "");
      if (!apiOrigin) return [];
      return [
        { source: "/api/v1/:path*", destination: `${apiOrigin}/api/v1/:path*` },
      ];
    },
    async headers() {
      return [
        {
          source: "/(.*)",
          headers: [
            { key: "X-Content-Type-Options", value: "nosniff" },
            {
              key: "Referrer-Policy",
              value: "strict-origin-when-cross-origin",
            },
            {
              key: "Permissions-Policy",
              value: "camera=(), microphone=(self), geolocation=()",
            },
            {
              key: "Strict-Transport-Security",
              value: "max-age=31536000; includeSubDomains",
            },
          ],
        },
      ];
    },
  };
}
