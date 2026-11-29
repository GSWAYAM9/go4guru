export type AuthEmailKind = "verify-email" | "reset-password";

export interface PreviewEmailRecord {
  email: string;
  kind: AuthEmailKind;
  subject: string;
  url: string;
  createdAt: number;
}

const MAX_RECORDS = 50;
const TTL_MS = 30 * 60 * 1000;

declare global {
  var __go4guruPreviewEmails: PreviewEmailRecord[] | undefined;
}

function getPreviewStore(): PreviewEmailRecord[] {
  if (!globalThis.__go4guruPreviewEmails) {
    globalThis.__go4guruPreviewEmails = [];
  }
  const now = Date.now();
  globalThis.__go4guruPreviewEmails = globalThis.__go4guruPreviewEmails.filter(
    (entry) => now - entry.createdAt < TTL_MS
  );
  return globalThis.__go4guruPreviewEmails;
}

export function isExternalEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export function recordPreviewEmail(record: Omit<PreviewEmailRecord, "createdAt">): void {
  const store = getPreviewStore();
  store.unshift({
    ...record,
    email: record.email.trim().toLowerCase(),
    createdAt: Date.now(),
  });
  if (store.length > MAX_RECORDS) {
    store.length = MAX_RECORDS;
  }
}

export function getLatestPreviewEmail(
  email: string,
  kind: AuthEmailKind
): PreviewEmailRecord | null {
  const normalized = email.trim().toLowerCase();
  const store = getPreviewStore();
  return (
    store.find((entry) => entry.email === normalized && entry.kind === kind) ??
    null
  );
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export async function dispatchAuthEmail(params: {
  to: string;
  kind: AuthEmailKind;
  subject: string;
  url: string;
  userName?: string | null;
}): Promise<void> {
  const resendKey = process.env.RESEND_API_KEY?.trim();
  const fromAddress =
    process.env.EMAIL_FROM?.trim() || "Go4Guru Auth <no-reply@go4guru.com>";

  if (resendKey) {
    const safeName = params.userName ? escapeHtml(params.userName) : "";
    const safeUrl = escapeHtml(params.url);
    const greetingText = params.userName ? `Hi ${params.userName},` : "Hi,";
    const greetingHtml = safeName ? `Hi ${safeName},` : "Hi,";
    const actionLabel =
      params.kind === "verify-email" ? "Verify your email" : "Reset your password";
    const bodyText =
      params.kind === "verify-email"
        ? `${greetingText}\n\nVerify your Go4Guru account email by opening this link:\n${params.url}\n\nIf you did not create this account, you can ignore this email.`
        : `${greetingText}\n\nReset your Go4Guru password by opening this link:\n${params.url}\n\nIf you did not request a password reset, you can safely ignore this message.`;

    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.to],
          subject: params.subject,
          text: bodyText,
          html: `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#0B104A;">
            <h2 style="margin:0 0 12px;">Go4Guru by GO4GURU Inc.</h2>
            <p>${greetingHtml}</p>
            <p>${params.kind === "verify-email" ? "Click below to verify your email address and activate full access." : "Click below to choose a new password for your Go4Guru account."}</p>
            <p style="margin:24px 0;"><a href="${safeUrl}" style="background:#0B104A;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;">${actionLabel}</a></p>
            <p style="font-size:12px;color:#64748b;">Or copy and paste this URL: ${safeUrl}</p>
          </div>`,
        }),
      });
      if (response.ok) {
        return;
      }
      console.error("[Go4Guru Auth] Resend delivery failed with status:", response.status);
    } catch (error) {
      console.error("[Go4Guru Auth] Resend request error:", error);
    }
  }

  // Fallback for preview/local environments without an email provider configured
  recordPreviewEmail({
    email: params.to,
    kind: params.kind,
    subject: params.subject,
    url: params.url,
  });
}
