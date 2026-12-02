/**
 * Public browser-safe configuration. Never store secrets in NEXT_PUBLIC_* variables.
 *
 * In production the Python API is reached through this site's own origin: next.config rewrites
 * /api/v1/* to the API deployment (ADR-013), so the default base URL is "" (same origin) and no
 * CORS or third-party cookies are involved. Locally it defaults to the uvicorn dev server.
 */
const defaultApiBaseUrl =
  process.env.NODE_ENV === "production" ? "" : "http://127.0.0.1:8000";

export const publicEnv = {
  apiBaseUrl:
    process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? defaultApiBaseUrl,
  wsBaseUrl:
    process.env.NEXT_PUBLIC_WS_BASE_URL?.replace(/\/$/, "") ||
    "ws://127.0.0.1:8000",
  appEnv: process.env.NEXT_PUBLIC_APP_ENV || "development",
} as const;
