import { NextResponse, type NextRequest } from "next/server";
import { auth, ensureAuthSchemaReady } from "@/lib/auth";
import { getOnboardingProfile } from "@/lib/onboarding-store";
import {
  createDefaultWhiteboardState,
  type PersistedWhiteboardState,
} from "@/lib/whiteboard-engine";
import {
  getWhiteboardState,
  saveWhiteboardState,
} from "@/lib/whiteboard-store";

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
    return NextResponse.json({
      authenticated: false,
      state: createDefaultWhiteboardState(),
      onboarding: null,
    });
  }

  const [state, onboarding] = await Promise.all([
    getWhiteboardState(session.user.id),
    getOnboardingProfile(session.user.id),
  ]);

  return NextResponse.json({
    authenticated: true,
    user: {
      id: session.user.id,
      name: session.user.name,
      email: session.user.email,
    },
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
      { error: "Authentication required to sync whiteboard state." },
      { status: 401 }
    );
  }

  let body: { state?: Partial<PersistedWhiteboardState> };
  try {
    body = (await request.json()) as { state?: Partial<PersistedWhiteboardState> };
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const saved = await saveWhiteboardState(session.user.id, body.state ?? {});
  return NextResponse.json({
    ok: true,
    state: saved,
  });
}
