import { requireSession } from "@/lib/require-session";
import { NextResponse, type NextRequest } from "next/server";
import fs from "fs/promises";
import path from "path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Development-only helper that saves a captured video frame as the tutor portrait.
 * Disabled in production: it overwrites files every user sees (ADR-027).
 */
export async function POST(req: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const gate = await requireSession(req);
  if (gate.denied) return gate.denied;
  try {
    const { imageBase64 } = await req.json();
    if (!imageBase64 || typeof imageBase64 !== "string") {
      return NextResponse.json({ error: "Missing imageBase64" }, { status: 400 });
    }

    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    const buffer = Buffer.from(base64Data, "base64");

    const avatarsDir = path.join(process.cwd(), "public", "avatars");
    await fs.mkdir(avatarsDir, { recursive: true });
    await fs.writeFile(path.join(avatarsDir, "nilaa-ai-portrait.jpg"), buffer);
    await fs.writeFile(path.join(avatarsDir, "anna-portrait.jpg"), buffer);

    console.log(`[save-avatar] Successfully saved clean avatar frame (${buffer.length} bytes) to public/avatars/nilaa-ai-portrait.jpg`);

    return NextResponse.json({ success: true, size: buffer.length });
  } catch (err: any) {
    console.error("[save-avatar] Error saving avatar:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
