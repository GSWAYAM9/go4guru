/**
 * PYQ figures are stored with their original CDN address. Students must not see where a
 * question came from, so every figure is served through go4guru's own `/api/pyq/figure/...`
 * route and the third-party host never reaches the browser.
 *
 * Only the hosts below are proxied; the key is a short opaque name for each host.
 */
export const FIGURE_HOSTS: Readonly<Record<string, string>> = Object.freeze({
  a: "app-content.cdn.examgoal.net",
  i: "imagex.cdn.examgoal.net",
  n: "neetcare-image.cdn.examgoal.net",
  g: "gateclass.cdn.examgoal.net",
  s: "gateclass.static.cdn.examgoal.net",
});

export const FIGURE_ROUTE = "/api/pyq/figure";

const HOST_TO_KEY = new Map(Object.entries(FIGURE_HOSTS).map(([k, h]) => [h, k]));
const HOST_PATTERN = new RegExp(
  `https?://(${[...HOST_TO_KEY.keys()].map((h) => h.replace(/\./g, "\\.")).join("|")})/`,
  "g"
);

/** Rewrite proxied-host URLs inside a text field to the same-origin figure route. */
export function hideFigureHosts(text: string): string;
export function hideFigureHosts(text: string | undefined): string | undefined;
export function hideFigureHosts(text: string | undefined): string | undefined {
  if (!text) return text;
  return text.replace(HOST_PATTERN, (_m, host: string) => `${FIGURE_ROUTE}/${HOST_TO_KEY.get(host)}/`);
}

const SAFE_SEGMENT = /^[A-Za-z0-9._-]+$/;

/**
 * Map a figure route key + path segments back to the upstream URL, or null when the key is
 * unknown or the path is not a plain file path (no "..", no query, no odd characters).
 */
export function figureUpstreamUrl(key: string, segments: string[]): string | null {
  const host = FIGURE_HOSTS[key];
  if (!host || segments.length === 0 || segments.length > 12) return null;
  for (const seg of segments) {
    if (!SAFE_SEGMENT.test(seg) || seg === "." || seg === "..") return null;
  }
  return `https://${host}/${segments.join("/")}`;
}
