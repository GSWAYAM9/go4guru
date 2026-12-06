import assert from "node:assert/strict";
import test from "node:test";
import {
  canAccessRoute,
  getDefaultRedirectForRole,
  getRoleDisplayLabel,
  isProtectedPath,
  isSelfRegistrationRoleAllowed,
  parseUserRoles,
  sanitizeCallbackUrl,
  validatePasswordPolicy,
} from "./auth-helpers";

test("isProtectedPath distinguishes public marketing/auth routes from private workspaces", () => {
  assert.equal(isProtectedPath("/"), false);
  assert.equal(isProtectedPath("/login"), false);
  assert.equal(isProtectedPath("/register"), false);
  assert.equal(isProtectedPath("/forgot-password"), false);
  assert.equal(isProtectedPath("/dashboard"), true);
  assert.equal(isProtectedPath("/account"), true);
  assert.equal(isProtectedPath("/assessments/attempt-123"), true);
  assert.equal(isProtectedPath("/admin"), true);
  // Deny by default: pages not on the public list need a session (ADR-027).
  for (const path of ["/pyq", "/pyq/abc", "/curriculum", "/whiteboard", "/languages", "/new-page"]) {
    assert.equal(isProtectedPath(path), true, path);
  }
  for (const path of ["/reset-password", "/verify-email", "/auth/oauth-complete", "/signup", "/login/"]) {
    assert.equal(isProtectedPath(path), false, path);
  }
});

test("isSelfRegistrationRoleAllowed strictly limits self-signup to student and parent", () => {
  assert.equal(isSelfRegistrationRoleAllowed("student"), true);
  assert.equal(isSelfRegistrationRoleAllowed("parent"), true);
  assert.equal(isSelfRegistrationRoleAllowed("teacher"), false);
  assert.equal(isSelfRegistrationRoleAllowed("platform_admin"), false);
  assert.equal(isSelfRegistrationRoleAllowed("school_admin"), false);
});

test("canAccessRoute enforces role boundaries on privileged workspaces", () => {
  assert.equal(canAccessRoute("/admin", ["student"]), false);
  assert.equal(canAccessRoute("/admin", ["platform_admin"]), true);
  assert.equal(canAccessRoute("/admin", ["content_admin"]), true);
  assert.equal(canAccessRoute("/teacher", ["student"]), false);
  assert.equal(canAccessRoute("/teacher", ["teacher"]), true);
  assert.equal(canAccessRoute("/parent", ["parent"]), true);
  assert.equal(canAccessRoute("/parent", ["student"]), false);
  assert.equal(canAccessRoute("/institution", ["school_admin"]), true);
  assert.equal(canAccessRoute("/account", ["student"]), true);
  assert.equal(canAccessRoute("/dashboard", ["student"]), true);
});

test("getDefaultRedirectForRole selects appropriate workspace per role", () => {
  assert.equal(getDefaultRedirectForRole(["student"]), "/dashboard");
  assert.equal(getDefaultRedirectForRole(["parent"]), "/parent");
  assert.equal(getDefaultRedirectForRole(["teacher"]), "/teacher");
  assert.equal(getDefaultRedirectForRole(["mentor"]), "/mentor");
  assert.equal(getDefaultRedirectForRole(["school_admin"]), "/institution");
  assert.equal(getDefaultRedirectForRole(["platform_admin"]), "/admin");
});

test("sanitizeCallbackUrl blocks external open-redirect attempts", () => {
  assert.equal(sanitizeCallbackUrl("/exams"), "/exams");
  assert.equal(sanitizeCallbackUrl("/account?tab=sessions"), "/account?tab=sessions");
  assert.equal(sanitizeCallbackUrl("https://evil.example.com"), "/dashboard");
  assert.equal(sanitizeCallbackUrl("//evil.example.com"), "/dashboard");
  assert.equal(sanitizeCallbackUrl("/\\evil.example.com"), "/dashboard");
  assert.equal(sanitizeCallbackUrl("/javascript:alert(1)"), "/dashboard");
  assert.equal(sanitizeCallbackUrl(null, "/account"), "/account");
});

test("validatePasswordPolicy enforces 8+ chars with letters and numbers", () => {
  assert.equal(validatePasswordPolicy("short1").valid, false);
  assert.equal(validatePasswordPolicy("allletters").valid, false);
  assert.equal(validatePasswordPolicy("12345678").valid, false);
  assert.equal(validatePasswordPolicy("Go4Guru2026!").valid, true);
});

test("parseUserRoles parses comma-separated Better Auth roles safely", () => {
  assert.deepEqual(parseUserRoles("platform_admin,teacher"), [
    "platform_admin",
    "teacher",
  ]);
  assert.deepEqual(parseUserRoles("unknown_role"), ["student"]);
  assert.deepEqual(parseUserRoles(null), ["student"]);
  assert.equal(getRoleDisplayLabel("school_admin"), "School Admin");
});
