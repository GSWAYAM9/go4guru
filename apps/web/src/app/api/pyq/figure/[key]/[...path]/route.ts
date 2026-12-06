import { NextResponse, type NextRequest } from "next/server";
import { requireSession } from "@/lib/require-session";
import { figureUpstreamUrl } from "@/lib/pyq-figures";

// Signed-in data: never statically cached or shared between visitors (ADR-027).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

/**
 * Serves PYQ figures from go4guru's own domain (see src/lib/pyq-figures.ts). Only allow-listed
 * hosts and plain file paths are fetched, only images are returned, and responses are cached
 * privately in the signed-in browser (not at the CDN, so a cached copy is never served to
 * someone who is not signed in).
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ key: string; path: string[] }> }
) {
  const gate = await requireSession(request);
  if (gate.denied) return gate.denied;
  const { key, path } = await params;
  const upstream = figureUpstreamUrl(key, path ?? []);
  if (!upstream) {
    return NextResponse.json({ error: "Figure not found" }, { status: 404 });
  }

  let res: Response;
  try {
    res = await fetch(upstream, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { Accept: "image/*" },
      redirect: "error",
      cache: "force-cache",
    });
  } catch {
    return NextResponse.json({ error: "Figure unavailable" }, { status: 502 });
  }

  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith("image/")) {
    return NextResponse.json({ error: "Figure unavailable" }, { status: res.status === 404 ? 404 : 502 });
  }
  const declared = Number(res.headers.get("content-length") ?? "0");
  if (declared > MAX_BYTES) {
    return NextResponse.json({ error: "Figure too large" }, { status: 502 });
  }
  const body = await res.arrayBuffer();
  if (body.byteLength > MAX_BYTES) {
    return NextResponse.json({ error: "Figure too large" }, { status: 502 });
  }

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, max-age=86400",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
