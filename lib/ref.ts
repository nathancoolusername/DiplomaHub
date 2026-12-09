// Link sources ("?ref=groupchat"): which links bring people to Pro, and which
// of them sign up. Client-safe. The browser keeps the latest ref in a cookie
// for 30 days; checkout copies it into the sign-up (lib/stripe/signup.ts).

export const REF_COOKIE = "dp_ref";
export const REF_MAX_AGE_S = 30 * 86_400;

/** Lower-case letters, digits, - and _, up to 32 characters (the table checks the same). */
export function cleanRef(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const r = v.trim().toLowerCase();
  return /^[a-z0-9][a-z0-9_-]{0,31}$/.test(r) ? r : null;
}

/** A link to /pro's plans, tagged with where it was clicked. */
export const proPlansHref = (ref: string) => `/pro?ref=${ref}#plans`;
