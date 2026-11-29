import { NextResponse, type NextRequest } from "next/server";
import {
  auth,
  ensureAuthSchemaReady,
  getAuthDatabaseMode,
  isDashConfigured,
  isGoogleOAuthConfigured,
} from "@/lib/auth";
import { isSelfRegistrationRoleAllowed } from "@/lib/auth-helpers";
import { validateLettersOnlyName } from "@/lib/onboarding-logic";
import {
  getLatestPreviewEmail,
  isExternalEmailConfigured,
} from "@/lib/auth-mailer";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function toRelativeAuthUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    return `${parsed.pathname}${parsed.search}`;
  } catch {
    return rawUrl.startsWith("/") ? rawUrl : "/verify-email";
  }
}

export async function GET(request: NextRequest) {
  await ensureAuthSchemaReady();
  const session = await auth.api
    .getSession({ headers: request.headers })
    .catch(() => null);

  const emailDeliveryConfigured = isExternalEmailConfigured();
  let pendingVerificationUrl: string | null = null;

  if (session?.user?.email && !session.user.emailVerified && !emailDeliveryConfigured) {
    const record = getLatestPreviewEmail(session.user.email, "verify-email");
    pendingVerificationUrl = record?.url ? toRelativeAuthUrl(record.url) : null;
  }

  return NextResponse.json({
    googleConfigured: isGoogleOAuthConfigured(),
    emailDeliveryConfigured,
    dashConfigured: isDashConfigured(),
    databaseMode: getAuthDatabaseMode(),
    pendingVerificationUrl,
  });
}

function hasSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host =
    request.headers.get("x-forwarded-host") || request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  await ensureAuthSchemaReady();

  let body: { action?: string; role?: string; email?: string; name?: string } =
    {};
  try {
    body = (await request.json()) as {
      action?: string;
      role?: string;
      email?: string;
      name?: string;
    };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (body.action === "update_display_name") {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const validation = validateLettersOnlyName(String(body.name ?? ""));
    if (!validation.valid) {
      return NextResponse.json(
        { error: validation.message || "Please enter a valid name." },
        { status: 400 }
      );
    }

    const cleanName = validation.normalized;
    const ctx = await auth.$context;
    await ctx.internalAdapter.updateUser(session.user.id, {
      name: cleanName,
    });

    return NextResponse.json({ ok: true, name: cleanName });
  }

  if (body.action === "set_self_role") {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session?.user) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const requestedRole = String(body.role ?? "").trim();
    if (!isSelfRegistrationRoleAllowed(requestedRole)) {
      return NextResponse.json(
        { error: "Self-registration role must be either student or parent." },
        { status: 403 }
      );
    }

    const currentRole = String(
      (session.user as { role?: string | null }).role ?? "student"
    );
    if (!isSelfRegistrationRoleAllowed(currentRole)) {
      return NextResponse.json(
        { error: "Elevated roles are managed by an administrator." },
        { status: 403 }
      );
    }

    const ctx = await auth.$context;
    await ctx.internalAdapter.updateUser(session.user.id, {
      role: requestedRole,
    });

    return NextResponse.json({ ok: true, role: requestedRole });
  }

  if (body.action === "preview_reset_link") {
    // Strictly block unauthenticated reset link retrieval in production deployments
    if (process.env.NODE_ENV === "production" || isExternalEmailConfigured()) {
      return NextResponse.json({ previewResetUrl: null });
    }
    const email = String(body.email ?? "").trim().toLowerCase();
    if (!email || !email.includes("@")) {
      return NextResponse.json({ previewResetUrl: null });
    }
    const record = getLatestPreviewEmail(email, "reset-password");
    if (record && Date.now() - record.createdAt < 2 * 60 * 1000) {
      return NextResponse.json({
        previewResetUrl: toRelativeAuthUrl(record.url),
      });
    }
    return NextResponse.json({ previewResetUrl: null });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
