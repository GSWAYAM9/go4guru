import { NextResponse, type NextRequest } from "next/server";
import { auth, ensureAuthSchemaReady } from "@/lib/auth";

export type SignedInSession = NonNullable<Awaited<ReturnType<typeof auth.api.getSession>>>;

/**
 * Deny-by-default guard for Next.js API routes (ADR-027).
 *
 * Returns the signed-in session, or a 401 response that the route must return as-is.
 * The check runs on the server against the session store; hiding links or pages in the UI
 * is not a substitute for it.
 */
export async function requireSession(
  request: NextRequest
): Promise<{ session: SignedInSession; denied: null } | { session: null; denied: NextResponse }> {
  let session: Awaited<ReturnType<typeof auth.api.getSession>> | null = null;
  try {
    await ensureAuthSchemaReady();
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    // Fail closed: if the session store cannot be reached, nobody gets through.
    session = null;
  }
  if (!session?.user) {
    return {
      session: null,
      denied: NextResponse.json(
        { error: "Authentication required." },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      ),
    };
  }
  return { session, denied: null };
}
