// Client-safe names and constants for coursework reviews. The criteria
// themselves (lib/review/criteria.ts, markschemes.ts) are server-only.

import type { ReviewAllowance } from "@/lib/data/supabase/reviews";

export type ReviewKind = "ia" | "ee" | "tok_essay" | "tok_exhibition";
export type ReviewLevel = "SL" | "HL";

export const KIND_LABELS: Record<ReviewKind, string> = {
  ia: "Internal assessment",
  ee: "Extended essay",
  tok_essay: "TOK essay",
  tok_exhibition: "TOK exhibition",
};

/** What the "question" field is called for each kind of work. */
export const QUESTION_LABEL: Record<ReviewKind, string> = {
  ia: "Research question or aim",
  ee: "Research question",
  tok_essay: "Prescribed title (word for word)",
  tok_exhibition: "IA prompt (word for word)",
};

/** Pro's monthly review cap (a trial gets fewer: lib/plans.ts REVIEW_CAPS). */
export { PRO_REVIEWS_PER_MONTH as REVIEWS_PER_MONTH } from "@/lib/plans";

/** Subjects whose IA can be reviewed, with what the IA is called. */
export const IA_SUBJECTS: Record<string, string> = {
  math_aa: "Mathematical exploration",
  math_ai: "Mathematical exploration",
  biology: "Scientific investigation",
  chemistry: "Scientific investigation",
  physics: "Scientific investigation",
  economics: "Commentary (one of the three)",
  business: "Business research project",
  history: "Historical investigation",
  cs: "Computational solution (documentation)",
  geography: "Fieldwork written report",
  ess: "ESS investigation",
};

/** Why a student without Pro can't start a review. budgetGone: free reviews are all given out site-wide. */
export function noReviewsLeft(budgetGone: boolean): string {
  return budgetGone
    ? "Free reviews have all been given out for now. DiplomaPro has 6 a month."
    : "You've used your free review. Invite a friend for another, or join DiplomaPro for 6 a month.";
}

/** Free reviews usable right now (0 once the site-wide budget is spent). */
export const freeLeft = (a: ReviewAllowance): number => (a.free?.open ? a.free.left : 0);

/** Reviews that can start now: this month's, then free ones. null = no cap. */
export function reviewsAvailable(a: ReviewAllowance): number | null {
  return a.remaining === null ? null : a.remaining + freeLeft(a);
}
