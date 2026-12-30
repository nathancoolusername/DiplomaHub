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
 * The campaign ends at the start of Monday 4 January 2027 (Irish time, which
 * is UTC in winter): Sunday 3 January is the last day to join, then the final
 * price is known and charging starts. First set for 14 December 2026
 * (decided 2026-11-29); extended on 2026-12-09 to cover the winter break,
 * with only 4 students joined. Card-saved trials from before were moved to
 * the new date by supabase/launch/extend_campaign_2027.sql.
 */
const ENDS_AT = "2027-01-04T00:00:00Z";
/** Local testing only: set NEXT_PUBLIC_DEV_CAMPAIGN_ENDS_AT to a past date to see sign-up as it is after the campaign. Ignored in production. */
export const CAMPAIGN_ENDS_AT: string = (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_DEV_CAMPAIGN_ENDS_AT) || ENDS_AT;

/**
 * Days after the campaign ends that a card-saved trial keeps Pro. Cards are
 * charged automatically when the campaign ends; when a bank asks the student
 * to approve the payment, this is how long they have to do it in the app.
 */
export const CONFIRM_DAYS = 3;

/** "4 January": the day the campaign ends and charging starts. */
export const campaignEndLabel = new Date(CAMPAIGN_ENDS_AT).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Dublin" });

/** "4 January 2027": the same day with its year, for the terms. */
export const campaignEndLabelWithYear = new Date(CAMPAIGN_ENDS_AT).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Dublin" });

/** When a trial started by saving a card ends (ISO). */
export function trialEndsAt(): string {
  return new Date(Date.parse(CAMPAIGN_ENDS_AT) + CONFIRM_DAYS * 86_400_000).toISOString();
}

/** "6 January": the last full day (UTC) to approve a payment. The trial ends as the next day starts. */
export const approveByLabel = new Date(Date.parse(trialEndsAt()) - 1).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Dublin" });

export function campaignOpen(now = Date.now()): boolean {
  return now < Date.parse(CAMPAIGN_ENDS_AT);
}

// ── After the campaign ─────────────────────────────────────────────────
// Sign-up doesn't close (decided 2026-12-17): from the moment the campaign
// ends, students join at LIST_PRICE and pay the day they join, with full
// limits straight away (lib/stripe/join.ts). Pages pass `endDate` around as
// "4 January" during the campaign and null after it: null = paid today.

/** The monthly price someone joining now sees: the counter's tier, or the normal price after the campaign. */
export function joinPrice(joined: number): number {
  return campaignOpen() ? currentTier(joined).price : LIST_PRICE;
}

/** "4 January" while joining is free until then; null once joining means paying today. */
export function freeUntilLabel(): string | null {
  return campaignOpen() ? campaignEndLabel : null;
}

/** When someone joining now starts paying (ISO): the campaign's end, or today. */
export function billingStart(): string {
  return campaignOpen() ? CAMPAIGN_ENDS_AT : new Date().toISOString();
}

// ── Plans ──────────────────────────────────────────────────────────────
// Monthly: the same price each month, from the campaign's end (launch price)
// or from the day they join (after it).
// Until your exams: one payment on the same day for every month up to the
// student's exams, PAY_ONCE_DISCOUNT off (decided 2026-11-29).
//
// `from` is the first payment's date: CAMPAIGN_ENDS_AT for a campaign
// sign-up, billingStart() for someone joining now. It has no default on
// purpose, so a campaign sign-up is never counted from today by accident.

export type SignupPlan = "monthly" | "until_exams";

export const PAY_ONCE_DISCOUNT = 0.2;

/**
 * Days an until-your-exams payment must cover from the first exam. Sessions run
 * about three and a half weeks; 30 leaves room, so Pro never ends before
 * someone's last paper. (Was 24 until 2026-12-17: the months every launch
 * sign-up was quoted are the same with both.)
 */
const EXAM_SESSION_DAYS = 30;

/** `n` months after `iso`, the same day of the month or its last day (31 January + 1 = 28 February), like Stripe. */
export function addMonthsUtc(iso: string, n: number): Date {
  const d = new Date(iso);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

/**
 * Monthly periods from the first payment that cover a session's exams, or
 * null when the exams are over before it.
 */
export function monthsUntilExams(firstExamDate: string, from: string): number | null {
  const examsEnd = Date.parse(firstExamDate) + EXAM_SESSION_DAYS * 86_400_000;
  if (examsEnd <= Date.parse(from)) return null;
  let n = 1;
  while (addMonthsUtc(from, n).getTime() < examsEnd) n++;
  return n;
}

/** When an until-your-exams payment's Pro ends (ISO). */
export function untilExamsEndsAt(months: number, from: string): string {
  return addMonthsUtc(from, months).toISOString();
}

/** An exam session a student joining now can pay for, with what it covers. */
export type ExamOption = { id: string; label: string; months: number; endsLabel: string };

/** Every session still ahead for someone joining now, in the order given. */
export function examOptions(sessions: { id: string; label: string; firstExamDate: string }[], from = billingStart()): ExamOption[] {
  return sessions.flatMap((s) => {
    const months = monthsUntilExams(s.firstExamDate, from);
    if (months === null) return [];
    const endsLabel = new Date(untilExamsEndsAt(months, from)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Dublin" });
    return [{ id: s.id, label: s.label, months, endsLabel }];
  });
}

/** The one payment for `months` at a monthly `price`, with the discount (cents rounded). */
export function payOnceTotal(months: number, price: number): number {
  return Math.round(months * price * (1 - PAY_ONCE_DISCOUNT) * 100) / 100;
}

/** What someone joining after the campaign pays today, in cents. */
export function joinAmountCents(plan: SignupPlan, months: number | null): number {
  return Math.round((plan === "until_exams" && months ? payOnceTotal(months, LIST_PRICE) : LIST_PRICE) * 100);
}
