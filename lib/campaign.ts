// The DiplomaPro launch campaign: the monthly price drops for everyone as
// more students join. Client-safe (the counter animates in the browser).

export type Tier = { price: number; at: number };

/** Price per month (EUR) once `at` students have joined. Lowest first is not assumed: sorted by `at`. */
export const TIERS: Tier[] = [
  { price: 9.99, at: 0 },
  { price: 8.99, at: 50 },
  { price: 7.99, at: 100 },
  { price: 6.99, at: 150 },
];

/** The price after the campaign, for anyone who joins later. */
export const LIST_PRICE = 9.99;

export const euros = (n: number) => `€${n.toFixed(2)}`;

/**
 * Below this, pages don't show how many have joined (decided 2026-12-06: a
 * small number on a campaign whose first drop is at 50 reads as "nobody's
 * buying"). They show the price ladder instead. The count itself still
 * sets the price.
 */
export const SHOW_JOINED_FROM = 20;

export const showJoined = (joined: number | null): joined is number => joined !== null && joined >= SHOW_JOINED_FROM;

/** The tier reached with `joined` students. */
export function currentTier(joined: number): Tier {
  return [...TIERS].sort((a, b) => a.at - b.at).filter((t) => joined >= t.at).pop() ?? TIERS[0];
}

/** The next tier still to reach, or null when the lowest price is unlocked. */
export function nextTier(joined: number): Tier | null {
  return [...TIERS].sort((a, b) => a.at - b.at).find((t) => t.at > joined) ?? null;
}

/**
 * The campaign ends at the start of Monday 14 December (Irish time, which is
 * UTC in winter): sign-ups at the launch price close, the final price is
 * known, and charging starts (decided 2026-11-29).
 */
export const CAMPAIGN_ENDS_AT = "2026-12-14T00:00:00Z";

/**
 * Days after the campaign ends that a card-saved trial keeps Pro. Cards are
 * charged automatically when the campaign ends; when a bank asks the student
 * to approve the payment, this is how long they have to do it in the app.
 */
export const CONFIRM_DAYS = 3;

/** "14 December": the day the campaign ends and charging starts. */
export const campaignEndLabel = new Date(CAMPAIGN_ENDS_AT).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Dublin" });

/** When a trial started by saving a card ends (ISO). */
export function trialEndsAt(): string {
  return new Date(Date.parse(CAMPAIGN_ENDS_AT) + CONFIRM_DAYS * 86_400_000).toISOString();
}

export function campaignOpen(now = Date.now()): boolean {
  return now < Date.parse(CAMPAIGN_ENDS_AT);
}

// ── Plans ──────────────────────────────────────────────────────────────
// Monthly: the final launch price each month from the campaign's end.
// Until your exams: one payment on the same day for every month up to the
// student's exams, PAY_ONCE_DISCOUNT off. Both use the tier the counter
// reaches (decided 2026-11-29).

export type SignupPlan = "monthly" | "until_exams";

export const PAY_ONCE_DISCOUNT = 0.2;

/** IB sessions run about three and a half weeks from the first exam. */
const EXAM_SESSION_DAYS = 24;

function addMonthsUtc(iso: string, n: number): Date {
  const d = new Date(iso);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d;
}

/**
 * Monthly periods from the campaign's end that cover a session's exams, or
 * null when the exams are over before the first payment.
 */
export function monthsUntilExams(firstExamDate: string): number | null {
  const examsEnd = Date.parse(firstExamDate) + EXAM_SESSION_DAYS * 86_400_000;
  if (examsEnd <= Date.parse(CAMPAIGN_ENDS_AT)) return null;
  let n = 1;
  while (addMonthsUtc(CAMPAIGN_ENDS_AT, n).getTime() < examsEnd) n++;
  return n;
}

/** When an until-your-exams payment's Pro ends (ISO). */
export function untilExamsEndsAt(months: number): string {
  return addMonthsUtc(CAMPAIGN_ENDS_AT, months).toISOString();
}

/** The one payment for `months` at a monthly `price`, with the discount (cents rounded). */
export function payOnceTotal(months: number, price: number): number {
  return Math.round(months * price * (1 - PAY_ONCE_DISCOUNT) * 100) / 100;
}
