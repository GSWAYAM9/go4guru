import { createAccessControl } from "better-auth/plugins/access";
import { adminAc, defaultStatements } from "better-auth/plugins/admin/access";

export const statement = {
  ...defaultStatements,
  curriculum: ["read", "publish"],
  classroom: ["join", "host"],
  grading: ["view", "override"],
  analytics: ["view_own", "view_child", "view_school", "view_platform"],
} as const;

export const ac = createAccessControl(statement);

export const roles = {
  student: ac.newRole({
    curriculum: ["read"],
    classroom: ["join"],
    analytics: ["view_own"],
  }),
  parent: ac.newRole({
    curriculum: ["read"],
    analytics: ["view_child"],
  }),
  teacher: ac.newRole({
    curriculum: ["read"],
    classroom: ["join", "host"],
    grading: ["view", "override"],
    analytics: ["view_school"],
  }),
  mentor: ac.newRole({
    curriculum: ["read"],
    classroom: ["join"],
    analytics: ["view_school"],
  }),
  school_admin: ac.newRole({
    ...adminAc.statements,
    curriculum: ["read"],
    classroom: ["join", "host"],
    grading: ["view"],
    analytics: ["view_school"],
  }),
  content_admin: ac.newRole({
    ...adminAc.statements,
    curriculum: ["read", "publish"],
    analytics: ["view_platform"],
  }),
  academic_reviewer: ac.newRole({
    ...adminAc.statements,
    curriculum: ["read", "publish"],
    analytics: ["view_platform"],
  }),
  platform_admin: ac.newRole({
    ...adminAc.statements,
    curriculum: ["read", "publish"],
    classroom: ["join", "host"],
    grading: ["view", "override"],
    analytics: ["view_own", "view_child", "view_school", "view_platform"],
  }),
};

export type Go4GuruRole = keyof typeof roles;

export const GO4GURU_ROLES: Go4GuruRole[] = [
  "student",
  "parent",
  "teacher",
  "mentor",
  "school_admin",
  "content_admin",
  "academic_reviewer",
  "platform_admin",
];

export const ADMIN_ROLES: Go4GuruRole[] = [
  "platform_admin",
  "school_admin",
  "content_admin",
  "academic_reviewer",
];

export const SELF_SIGNUP_ROLES = ["student", "parent"] as const;
export type SelfSignupRole = (typeof SELF_SIGNUP_ROLES)[number];
