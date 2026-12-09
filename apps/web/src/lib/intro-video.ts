/**
 * The homepage introduction spoken by the Nilaa AI teacher (ADR-037).
 * The server voices only this fixed text, so the recording route cannot be used as a
 * general text-to-speech service.
 */
export const INTRO_SCRIPT =
  "Hello! I'm Nilaa, your AI teacher and learning companion. " +
  "I teach every subject from Class 6 to Class 12, and I'll help you prepare for JEE Main, JEE Advanced and NEET. " +
  "Choose any topic, and I'll explain it step by step on the whiteboard, answer your doubts out loud, and practise with you until it clicks. " +
  "So, which topic shall we start with today?";

/** Roles allowed to record the homepage introduction. */
export const INTRO_RECORDER_ROLES = ["platform_admin", "content_admin"] as const;

/**
 * Admins may record, and so may the email addresses listed in the INTRO_RECORDER_EMAILS
 * server setting (comma-separated). The list is read on the server only.
 */
export function canRecordIntro(
  roles: readonly string[],
  email?: string | null,
  allowedEmails: string = process.env.INTRO_RECORDER_EMAILS ?? ""
): boolean {
  if (roles.some((role) => (INTRO_RECORDER_ROLES as readonly string[]).includes(role))) return true;
  const normalized = email?.trim().toLowerCase();
  if (!normalized) return false;
  return allowedEmails
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(normalized);
}
