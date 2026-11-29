import { NextResponse, type NextRequest } from "next/server";
import { auth, ensureAuthSchemaReady } from "@/lib/auth";
import {
  type OnboardingProfileInput,
  validateOnboardingPayload,
} from "@/lib/onboarding-logic";
import {
  getOnboardingProfile,
  saveOnboardingProfile,
} from "@/lib/onboarding-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

export async function GET(request: NextRequest) {
  await ensureAuthSchemaReady();
  const session = await auth.api
    .getSession({ headers: request.headers })
    .catch(() => null);

  if (!session?.user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const profile = await getOnboardingProfile(session.user.id);
  return NextResponse.json({
    completed: Boolean(profile),
    profile,
  });
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "Cross-origin request rejected." },
      { status: 403 }
    );
  }

  await ensureAuthSchemaReady();
  const session = await auth.api
    .getSession({ headers: request.headers })
    .catch(() => null);

  if (!session?.user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  let body: Partial<OnboardingProfileInput>;
  try {
    body = (await request.json()) as Partial<OnboardingProfileInput>;
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const validated = validateOnboardingPayload(body);
  if (!validated.valid) {
    return NextResponse.json(
      {
        error: validated.message,
        field: validated.field,
      },
      { status: 400 }
    );
  }

  const saved = await saveOnboardingProfile(session.user.id, validated.data);
  return NextResponse.json({
    ok: true,
    completed: true,
    profile: saved,
  });
}
