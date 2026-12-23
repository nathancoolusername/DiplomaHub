// A page of a student's text, as the browser sends it and storage names it. Client-safe.

export const MOST_PAGES = 4;
/** One page as a base64 JPEG: about 750 KB of picture. */
export const PAGE_CHARS = 1_000_000;
/** All pages of one request, under the 4.5 MB the server accepts. */
export const PAGES_CHARS = 3_900_000;

/** Base64 JPEGs, or null when anything about them is off. */
export function cleanPages(x: unknown, most = MOST_PAGES): string[] | null {
  if (!Array.isArray(x) || x.length < 1 || x.length > most) return null;
  // "/9j/" is how every JPEG starts in base64.
  const ok = x.every((p) => typeof p === "string" && p.length <= PAGE_CHARS && p.startsWith("/9j/") && /^[A-Za-z0-9+/]+={0,2}$/.test(p));
  return ok ? (x as string[]) : null;
}

const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const KEY = new RegExp(`^${UUID}/${UUID}\\.jpg$`);
export const isPageKey = (x: unknown): x is string => typeof x === "string" && KEY.test(x);
