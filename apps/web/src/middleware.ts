import { NextResponse, type NextRequest } from "next/server";
import { isProtectedPath } from "@/lib/auth-helpers";

const BETTER_AUTH_COOKIE_NAMES = [
  "__Secure-better-auth.session_token",
  "better-auth.session_token",
];

function hasBetterAuthSessionCookie(request: NextRequest): boolean {
  return BETTER_AUTH_COOKIE_NAMES.some((name) =>
    Boolean(request.cookies.get(name)?.value)
  );
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!isProtectedPath(pathname)) {
    return NextResponse.next();
  }

  if (!hasBetterAuthSessionCookie(request)) {
    const loginUrl = new URL("/login", request.url);
    const target = `${pathname}${search}`;
    if (target && target !== "/login") {
      loginUrl.searchParams.set("next", target);
    }
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  // Run on every page. API routes check the session themselves (require-session.ts), and
  // static files and images are skipped.
  matcher: [
    "/((?!api/|_next/static|_next/image|favicon.ico|assets/|avatars/|brand/|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|txt|xml|webmanifest|woff2?)$).*)",
  ],
};
