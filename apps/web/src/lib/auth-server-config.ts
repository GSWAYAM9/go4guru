function stripSingleApiKeyNoise(entry: string): string {
  let cleaned = entry.trim();
  if (/^BETTER_AUTH_API_KEY\s*=/i.test(cleaned)) {
    cleaned = cleaned.replace(/^BETTER_AUTH_API_KEY\s*=/i, "").trim();
  }
  if (
    (cleaned.startsWith('"') && cleaned.endsWith('"')) ||
    (cleaned.startsWith("'") && cleaned.endsWith("'"))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned;
}

/**
 * Normalizes BETTER_AUTH_API_KEY from server-side environment variables so
 * accidental surrounding quotes, trailing newlines, or pasted
 * `BETTER_AUTH_API_KEY=` prefixes do not break Better Auth Dash validation.
 */
export function normalizeBetterAuthApiKey(
  raw: string | null | undefined
): string {
  if (!raw) return "";
  return raw
    .split(",")
    .map(stripSingleApiKeyNoise)
    .filter((k) => k.length > 0)
    .join(",");
}
