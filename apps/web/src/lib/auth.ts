import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { dash } from "@better-auth/infra";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { Pool } from "pg";
import { dispatchAuthEmail } from "./auth-mailer";
import { ac, ADMIN_ROLES, roles } from "./auth-permissions";
import { normalizeBetterAuthApiKey } from "./auth-server-config";

declare global {
  var __go4guruBetterAuthSecret: string | undefined;
  var __go4guruBetterAuthDbMode: "postgres" | "sqlite" | undefined;
  var __go4guruBetterAuthDbConn: Pool | DatabaseSync | undefined;
  var __go4guruBetterAuthInstance: ReturnType<typeof createAuthInstance> | undefined;
  var __go4guruBetterAuthMigrated: Promise<void> | undefined;
}

function resolveAuthSecret(): string {
  const configured =
    process.env.BETTER_AUTH_SECRET?.trim() ||
    process.env.JWT_SECRET_KEY?.trim();
  if (configured && configured.length >= 32) {
    return configured;
  }
  if (!globalThis.__go4guruBetterAuthSecret) {
    globalThis.__go4guruBetterAuthSecret = crypto
      .randomBytes(32)
      .toString("hex");
  }
  return globalThis.__go4guruBetterAuthSecret;
}

export function resolveAuthBaseUrl(): string | undefined {
  const explicit = process.env.BETTER_AUTH_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/+$/, "");
  }
  return undefined;
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

export function resolveBetterAuthApiKey(): string {
  return normalizeBetterAuthApiKey(process.env.BETTER_AUTH_API_KEY);
}

export function isDashConfigured(): boolean {
  return Boolean(resolveBetterAuthApiKey());
}

export function getAuthDatabaseConnection(): Pool | DatabaseSync {
  if (globalThis.__go4guruBetterAuthDbConn) {
    return globalThis.__go4guruBetterAuthDbConn;
  }
  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (
    databaseUrl &&
    (databaseUrl.startsWith("postgres://") ||
      databaseUrl.startsWith("postgresql://"))
  ) {
    globalThis.__go4guruBetterAuthDbMode = "postgres";
    globalThis.__go4guruBetterAuthDbConn = new Pool({
      connectionString: databaseUrl,
      max: Number(process.env.DATABASE_POOL_SIZE || 10),
    });
    return globalThis.__go4guruBetterAuthDbConn;
  }

  globalThis.__go4guruBetterAuthDbMode = "sqlite";
  const sqlitePath =
    process.env.BETTER_AUTH_SQLITE_PATH?.trim() ||
    path.join(os.tmpdir(), "go4guru-better-auth.sqlite");
  fs.mkdirSync(path.dirname(sqlitePath), { recursive: true });
  globalThis.__go4guruBetterAuthDbConn = new DatabaseSync(sqlitePath);
  return globalThis.__go4guruBetterAuthDbConn;
}

export function getAuthDatabaseMode(): "postgres" | "sqlite" {
  return globalThis.__go4guruBetterAuthDbMode ?? "sqlite";
}

function createAuthInstance() {
  const explicitBaseURL = resolveAuthBaseUrl();
  const appUrl = process.env.APP_URL?.trim().replace(/\/+$/, "");
  const useCrossSiteSecureCookies =
    Boolean(explicitBaseURL?.startsWith("https://")) ||
    Boolean(appUrl?.startsWith("https://")) ||
    (process.env.NODE_ENV === "production" &&
      !explicitBaseURL?.startsWith("http://localhost"));

  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const bootstrapAdminEmail =
    process.env.BETTER_AUTH_BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase() || "";

  const dashApiKey = resolveBetterAuthApiKey();

  return betterAuth({
    appName: "Nilaa AI",
    basePath: "/api/auth",
    baseURL: explicitBaseURL ?? {
      allowedHosts: [
        "go4guru.ai.studio",
        "*.run.app",
        "*.vercel.app",
        "go4guru.com",
        "www.go4guru.com",
        // Production custom domain (DNS at dynonames, hosted on Vercel).
        "teacher.nilaaai.com",
        "localhost:*",
        "127.0.0.1:*",
      ],
      fallback: "https://go4guru.ai.studio",
      protocol: "auto",
    },
    secret: resolveAuthSecret(),
    database: getAuthDatabaseConnection(),
    trustedOrigins: (request) => {
      const origins = new Set<string>([
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://go4guru.ai.studio",
        "https://dash.better-auth.com",
        "https://api.better-auth.com",
        "https://*.run.app",
        "https://*.vercel.app",
        "https://teacher.nilaaai.com",
      ]);
      if (explicitBaseURL) {
        origins.add(explicitBaseURL);
      }
      if (appUrl) {
        origins.add(appUrl);
      }
      const originHeader = request?.headers?.get("origin");
      if (
        originHeader &&
        (originHeader.endsWith(".run.app") ||
          originHeader.endsWith(".vercel.app") ||
          originHeader.endsWith(".ai.studio") ||
          originHeader === "https://go4guru.com" ||
          originHeader === "https://www.go4guru.com" ||
          originHeader === "https://teacher.nilaaai.com" ||
          originHeader.startsWith("http://localhost:"))
      ) {
        origins.add(originHeader);
      }
      return Array.from(origins);
    },
    user: {
      additionalFields: {
        dobYear: {
          type: "number",
          required: false,
          input: true,
        },
      },
    },
    session: {
      expiresIn: 60 * 60 * 24 * 7, // 7 days
      updateAge: 60 * 60 * 24, // refresh daily
      cookieCache: {
        enabled: true,
        maxAge: 60 * 5,
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
      requireEmailVerification: false,
      async sendResetPassword({ user, url }) {
        await dispatchAuthEmail({
          to: user.email,
          kind: "reset-password",
          subject: "Reset your Nilaa AI password",
          url,
          userName: user.name,
        });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: true,
      async sendVerificationEmail({ user, url }) {
        await dispatchAuthEmail({
          to: user.email,
          kind: "verify-email",
          subject: "Verify your Nilaa AI email address",
          url,
          userName: user.name,
        });
      },
    },
    socialProviders:
      googleClientId && googleClientSecret
        ? {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
              prompt: "select_account",
            },
          }
        : undefined,
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ["google", "email-password"],
        allowUnlinkingAll: false,
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (
              bootstrapAdminEmail &&
              user.email.toLowerCase() === bootstrapAdminEmail
            ) {
              return {
                data: {
                  ...user,
                  role: "platform_admin",
                },
              };
            }
            return { data: user };
          },
        },
      },
    },
    advanced: {
      trustedProxyHeaders: true,
      useSecureCookies: useCrossSiteSecureCookies,
      defaultCookieAttributes: useCrossSiteSecureCookies
        ? {
            httpOnly: true,
            secure: true,
            sameSite: "none",
            partitioned: true,
          }
        : {
            httpOnly: true,
            secure: false,
            sameSite: "lax",
          },
    },
    plugins: [
      admin({
        ac,
        roles,
        defaultRole: "student",
        adminRoles: [...ADMIN_ROLES],
      }),
      dash({
        ...(dashApiKey ? { apiKey: dashApiKey } : {}),
        apiOptions: {
          timeout: 10_000,
        },
      }),
      nextCookies(),
    ],
  });
}

export const auth =
  globalThis.__go4guruBetterAuthInstance ??
  (globalThis.__go4guruBetterAuthInstance = createAuthInstance());

export async function ensureAuthSchemaReady(): Promise<void> {
  if (!globalThis.__go4guruBetterAuthMigrated) {
    globalThis.__go4guruBetterAuthMigrated = (async () => {
      try {
        const { toBeCreated, toBeAdded, runMigrations } = await getMigrations(
          auth.options
        );
        if (toBeCreated.length > 0 || toBeAdded.length > 0) {
          await runMigrations();
        }
      } catch (error) {
        console.error("[Nilaa AI Auth] Schema migration error:", error);
        globalThis.__go4guruBetterAuthMigrated = undefined;
        throw error;
      }
    })();
  }
  await globalThis.__go4guruBetterAuthMigrated;
}
