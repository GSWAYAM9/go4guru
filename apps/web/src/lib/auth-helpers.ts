import type { Go4GuruRole, SelfSignupRole } from "./auth-permissions";

export const PROTECTED_ROUTE_PREFIXES = [
  "/dashboard",
  "/account",
  "/onboarding",
  "/practice",
  "/quizzes",
  "/assessments",
  "/exams",
  "/tutor",
  "/classroom",
  "/homework",
  "/adaptive",
  "/revision",
  "/analytics",
  "/notes",
  "/teacher",
  "/mentor",
  "/parent",
  "/institution",
  "/admin",
] as const;

const ROLE_ROUTE_RULES: Array<{ prefix: string; allowed: ReadonlyArray<Go4GuruRole> }> = [
  {
    prefix: "/admin",
    allowed: ["platform_admin", "content_admin", "academic_reviewer"],
  },
  {
    prefix: "/institution",
    allowed: ["school_admin", "platform_admin"],
  },
  {
    prefix: "/teacher",
    allowed: ["teacher", "school_admin", "platform_admin"],
  },
  {
    prefix: "/mentor",
    allowed: ["mentor", "school_admin", "platform_admin"],
  },
  {
    prefix: "/parent",
    allowed: ["parent", "platform_admin"],
  },
];

/**
 * Pages anyone can open without signing in. Every other page requires a session
 * (deny by default, ADR-027), so new pages are protected without extra work.
 */
export const PUBLIC_ROUTE_PATHS = [
  "/",
  "/login",
  "/register",
  "/signin",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/verify-email",
  "/auth",
  // Policy pages must be readable without an account (Razorpay website review, ADR-042).
  "/contact",
  "/refund-policy",
  "/terms",
  "/privacy",
] as const;

export function isProtectedPath(pathname: string): boolean {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  if (path === "/") return false;
  return !PUBLIC_ROUTE_PATHS.some(
    (prefix) => prefix !== "/" && (path === prefix || path.startsWith(`${prefix}/`))
  );
}

export function isSelfRegistrationRoleAllowed(
  role: string
): role is SelfSignupRole {
  return role === "student" || role === "parent";
}

export function parseUserRoles(rawRole: string | null | undefined): Go4GuruRole[] {
  if (!rawRole) return ["student"];
  const valid = new Set<Go4GuruRole>([
    "student",
    "parent",
    "teacher",
    "mentor",
    "school_admin",
    "content_admin",
    "academic_reviewer",
    "platform_admin",
  ]);
  const parsed = rawRole
    .split(",")
    .map((part) => part.trim())
    .filter((part): part is Go4GuruRole => valid.has(part as Go4GuruRole));
  return parsed.length > 0 ? parsed : ["student"];
}

export function canAccessRoute(
  pathname: string,
  userRoles: ReadonlyArray<string>
): boolean {
  const matched = ROLE_ROUTE_RULES.find(
    (rule) => pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`)
  );
  if (!matched) return true;
  return userRoles.some((r) => matched.allowed.includes(r as Go4GuruRole));
}

export function getDefaultRedirectForRole(
  userRoles: ReadonlyArray<string>
): string {
  if (
    userRoles.some((r) =>
      ["platform_admin", "content_admin", "academic_reviewer"].includes(r)
    )
  ) {
    return "/admin";
  }
  if (userRoles.includes("school_admin")) return "/institution";
  if (userRoles.includes("teacher")) return "/teacher";
  if (userRoles.includes("mentor")) return "/mentor";
  if (userRoles.length === 1 && userRoles[0] === "parent") return "/parent";
  return "/dashboard";
}

/**
 * Prevents open-redirect vulnerabilities by allowing only safe relative internal paths.
 */
export function sanitizeCallbackUrl(
  candidate: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!candidate) return fallback;
  const trimmed = candidate.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }
  if (trimmed.includes("\\") || /^\/[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

export function validatePasswordPolicy(password: string): {
  valid: boolean;
  message: string | null;
} {
  if (password.length < 8) {
    return {
      valid: false,
      message: "Password must be at least 8 characters long.",
    };
  }
  if (password.length > 128) {
    return {
      valid: false,
      message: "Password must be 128 characters or fewer.",
    };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return {
      valid: false,
      message: "Password must include at least one letter and one number.",
    };
  }
  return { valid: true, message: null };
}

export function getRoleDisplayLabel(role: string): string {
  const map: Record<string, string> = {
    student: "Student",
    parent: "Parent / Guardian",
    teacher: "Teacher",
    mentor: "Mentor",
    school_admin: "School Admin",
    content_admin: "Content Admin",
    academic_reviewer: "Academic Reviewer",
    platform_admin: "Platform Admin",
  };
  return map[role] ?? role;
}

