import { NextResponse, type NextRequest } from "next/server";
import { auth, ensureAuthSchemaReady } from "@/lib/auth";
import type { PersistedDashboardState } from "@/lib/dashboard-logic";
import { getDashboardState, saveDashboardState } from "@/lib/dashboard-store";
import { EXAM_OPTIONS } from "@/lib/onboarding-logic";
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

  const [state, onboarding] = await Promise.all([
    getDashboardState(session.user.id),
    getOnboardingProfile(session.user.id),
  ]);

  return NextResponse.json({
    state,
    onboarding,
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

  let body: {
    state?: Partial<PersistedDashboardState>;
    exams?: string[];
  };
  try {
    body = (await request.json()) as {
      state?: Partial<PersistedDashboardState>;
      exams?: string[];
    };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const savedState = await saveDashboardState(
    session.user.id,
    body.state ?? {}
  );

  let updatedOnboarding = await getOnboardingProfile(session.user.id);
  if (Array.isArray(body.exams) && updatedOnboarding) {
    const allowedExams = new Set<string>(EXAM_OPTIONS.map((e) => e.id));
    const cleanedExams = body.exams
      .map((e) => String(e).trim())
      .filter((e) => allowedExams.has(e));
    updatedOnboarding = await saveOnboardingProfile(session.user.id, {
      guardianName: updatedOnboarding.guardianName,
      guardianEmail: updatedOnboarding.guardianEmail,
      guardianRelationship: updatedOnboarding.guardianRelationship,
      guardianConsent: updatedOnboarding.guardianConsent,
      gradeLabel: updatedOnboarding.gradeLabel,
      board: updatedOnboarding.board,
      exams: cleanedExams,
      subjects: updatedOnboarding.subjects,
      schoolName: updatedOnboarding.schoolName,
      city: updatedOnboarding.city,
      languages: updatedOnboarding.languages,
      primaryLanguage: updatedOnboarding.primaryLanguage,
    });
  }

  return NextResponse.json({
    ok: true,
    state: savedState,
    onboarding: updatedOnboarding,
  });
}
