// Where a new student came from: the site that sent them, the tags on the link
// (?utm_source=…) and the page they landed on. Kept in this page's memory only
// (no cookie, nothing stored on the device), carried by a hidden field on the
// sign-up form, and saved with the new account (lib/signup-source-record.ts).
// Client-safe.

export type SignupSource = {
  referrer: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  landing: string | null;
};

const tag = (v: unknown): string | null => {
  const s = typeof v === "string" ? v.trim().toLowerCase().slice(0, 40) : "";
  return /^[a-z0-9][a-z0-9 ._-]*$/.test(s) ? s : null;
};
/** A site's name only: "www.reddit.com" → "reddit.com". */
const site = (v: unknown): string | null => {
  const s = typeof v === "string" ? v.trim().toLowerCase().replace(/^(www|m|l|lm|old|out)\./, "") : "";
  return s.length <= 80 && /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) ? s : null;
};
/** Only the first part of the page ("/articles"): the rest can hold a code or an id. */
const page = (v: unknown): string | null => {
  const m = typeof v === "string" ? v.match(/^\/([a-z0-9-]{0,38})/i) : null;
  return m ? `/${m[1].toLowerCase()}` : null;
};

/** Reads what a form or address sent; anything odd becomes null. Null when there's nothing to read at all. */
export function parseSource(raw: unknown): SignupSource | null {
  if (typeof raw !== "string" || !raw || raw.length > 600) return null;
  const p = new URLSearchParams(raw);
  if (!p.has("l")) return null;
  return { referrer: site(p.get("r")), utm_source: tag(p.get("s")), utm_medium: tag(p.get("m")), utm_campaign: tag(p.get("c")), landing: page(p.get("l")) };
}

let first: string | null = null;

/**
 * The first page of this visit, as a compact string. Call it early (the layout
 * does): later calls return the same answer while they click around. Empty
 * after a reload in the middle of a visit, when the real source is gone.
 */
export function visitSource(): string {
  if (first !== null || typeof window === "undefined") return first ?? "";
  let from: string | null = null;
  try {
    const u = document.referrer ? new URL(document.referrer) : null;
    if (u?.host === window.location.host) return (first = "");
    from = u?.hostname ?? null;
  } catch {
    // an odd referrer: leave it out
  }
  const q = new URLSearchParams(window.location.search);
  const out = new URLSearchParams({ l: page(window.location.pathname) ?? "/" });
  const put = (k: string, v: string | null) => v && out.set(k, v);
  put("r", site(from));
  put("s", tag(q.get("utm_source")) ?? tag(q.get("ref")));
  put("m", tag(q.get("utm_medium")));
  put("c", tag(q.get("utm_campaign")));
  return (first = out.toString());
}

const NAMES: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/duckduckgo\.com$/, "DuckDuckGo"],
  [/ecosia\.org$/, "Ecosia"],
  [/(^|\.)(instagram\.com|ig)$/, "Instagram"],
  [/(^|\.)tiktok(\.com)?$/, "TikTok"],
  [/(^|\.)(reddit(\.com)?|redd\.it)$/, "Reddit"],
  [/(chatgpt|openai)\.com$/, "ChatGPT"],
  [/(^|\.)(youtube(\.com)?|youtu\.be)$/, "YouTube"],
  [/whatsapp/, "WhatsApp"],
  [/discord/, "Discord"],
  [/(facebook\.com|fb\.com)$/, "Facebook"],
  [/linkedin\.com$|^lnkd\.in$/, "LinkedIn"],
  [/(^|\.)(x\.com|t\.co|twitter\.com)$/, "X"],
];

/** "google.be" → "Google"; a site we don't know keeps its own name. */
export const sourceName = (raw: string): string => NAMES.find(([re]) => re.test(raw))?.[1] ?? raw;
