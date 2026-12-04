/**
 * Question ids used to carry the publisher's name ("cbse-allen-…", "ncert-vedantu-…"). They were
 * renamed (scripts/scrub_provider_branding.py); this maps an old id, e.g. from a bookmark saved
 * in the browser before the rename, to the current one.
 */
const LEGACY_ID_PREFIXES: ReadonlyArray<readonly [string, string]> = [
  ["cbse-allen-", "cbse-ncert-"],
  ["ncert-vedantu-", "ncert-"],
];

export function currentPyqId(id: string): string {
  for (const [legacy, current] of LEGACY_ID_PREFIXES) {
    if (id.startsWith(legacy)) return current + id.slice(legacy.length);
  }
  return id;
}
