import { NextResponse } from "next/server";
import { figureUpstreamUrl } from "@/lib/pyq-figures";

const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;

/**
 * Serves PYQ figures from go4guru's own domain (see src/lib/pyq-figures.ts). Only allow-listed
 * hosts and plain file paths are fetched, only images are returned, and responses are cached
 * at the CDN so each figure is fetched upstream rarely.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string; path: string[] }> }
) {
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
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
