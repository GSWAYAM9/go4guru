import { toNextJsHandler } from "better-auth/next-js";
import { NextResponse, type NextRequest } from "next/server";
import { auth, ensureAuthSchemaReady } from "@/lib/auth";
import {
  VALID_NAME_ERROR,
  validateLettersOnlyName,
} from "@/lib/onboarding-logic";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const handler = toNextJsHandler(auth);

async function handle(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  request: NextRequest
) {
  await ensureAuthSchemaReady();
  return handler[method](request);
}

export async function GET(request: NextRequest) {
  return handle("GET", request);
}

export async function POST(request: NextRequest) {
  if (request.nextUrl.pathname === "/api/auth/sign-up/email") {
    try {
      const payload = (await request.clone().json()) as { name?: unknown };
      const nameCheck = validateLettersOnlyName(String(payload?.name ?? ""));
      if (!nameCheck.valid) {
        return NextResponse.json(
          {
            code: "INVALID_NAME",
            message: nameCheck.message ?? VALID_NAME_ERROR,
          },
          { status: 400 }
        );
      }
    } catch {
      // Let Better Auth handle malformed JSON payloads
    }
  }
  return handle("POST", request);
}

export async function PUT(request: NextRequest) {
  return handle("PUT", request);
}

export async function PATCH(request: NextRequest) {
  return handle("PATCH", request);
}

export async function DELETE(request: NextRequest) {
  return handle("DELETE", request);
}
