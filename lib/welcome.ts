import { isSafeNext } from "@/app/lib/isSafeNext";

// Where a new student goes after signing up. Client-safe.

export const WELCOME_PATH = "/welcome";

/** Set for a day by "Look around first": Home stops showing Welcome over itself. */
export const SETUP_LATER_COOKIE = "dh_setup_later";

export const IB_YEARS = ["MYP", "Pre-IB", "DP1", "DP2", "Alumni", "Educator"] as const;
export type IbYear = (typeof IB_YEARS)[number];

/** An email account's name until they say it on Welcome (never part of their email address). */
export const NAME_PLACEHOLDER = "New student";

/** Still the name every account starts with: the placeholder, or (Google) the start of their email address. */
export function isStartingName(name: string | null | undefined, email: string | null | undefined): boolean {
  const n = (name ?? "").trim();
  return !n || n === NAME_PLACEHOLDER || n.toLowerCase() === (email ?? "").split("@")[0].trim().toLowerCase();
}

/**
 * Pages that are better once the desk is set up, so setup comes first and then
 * opens them. Anything else (a Deadline room, a shared code, a resource, the
 * Pro checkout) is what they came for: that opens straight away, and setup
 * waits on Home.
 */
const SETUP_FIRST = /^\/(hub|practice|review|progress)?(?:[/?#]|$)/;

export const setupFirst = (next: string | null): boolean => !next || SETUP_FIRST.test(next);

/** /welcome, remembering where they were going. */
export function welcomeUrl(next: string | null | undefined): string {
  const safe = isSafeNext(next);
  return safe && safe !== "/" ? `${WELCOME_PATH}?next=${encodeURIComponent(safe)}` : WELCOME_PATH;
}
