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
  matcher: [
    "/dashboard/:path*",
    "/account/:path*",
    "/onboarding/:path*",
    "/practice/:path*",
    "/quizzes/:path*",
    "/assessments/:path*",
    "/exams/:path*",
    "/tutor/:path*",
    "/classroom/:path*",
    "/homework/:path*",
    "/adaptive/:path*",
    "/revision/:path*",
    "/analytics/:path*",
    "/notes/:path*",
    "/teacher/:path*",
    "/mentor/:path*",
    "/parent/:path*",
    "/institution/:path*",
    "/admin/:path*",
  ],
};
