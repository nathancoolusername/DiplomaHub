import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { PRO_COMING_SOON } from "@/lib/plans";
import { billingStart, monthsUntilExams } from "@/lib/campaign";

/**
 * How many students have joined the launch campaign.
 *
 * Decided 2026-11-24: only PAID sign-ups (card saved at checkout) count
 * towards the launch price. While Pro is coming soon (no checkout yet),
 * this shows the DiplomaPro list (pro_waitlist) as a pre-launch number; once
 * sign-up opens it counts pro_signups (lib/stripe/signup.ts). The counter and
 * the API route don't need to change.
 */
export async function getCampaignJoined(): Promise<number> {
  if (!PRO_COMING_SOON) return countActiveJoins();
  const { count, error } = await createAdminClient().from("pro_waitlist").select("*", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  return count ?? 0;
}

/**
 * Students who paid the admin in cash instead of saving a card (decided
 * 2026-12-02: one friend whose bank card can't pay online). Their Pro is an
 * admin grant (Admin → Pro); they only need counting here.
 */
const CASH_JOINS = 1;

/**
 * Everyone who joined the campaign and hasn't cancelled: saved cards
 * (pro_signups) plus CASH_JOINS. The counter and the final price both use this.
 */
export async function countActiveJoins(): Promise<number> {
  const { count, error } = await createAdminClient()
    .from("pro_signups")
    .select("*", { count: "exact", head: true })
    .in("status", ["card_saved", "action_needed", "charged"]);
  if (error) throw new Error(error.message);
  return (count ?? 0) + CASH_JOINS;
}

/**
 * The next exam session an until-your-exams payment can cover, for pages
 * cached for everyone (the signed-out homepage): no cookies, so the admin
 * client. Exam sessions are public data. Null when none is ahead.
 */
export async function getNextPayOnceSession(): Promise<{ label: string; months: number } | null> {
  const { data, error } = await createAdminClient().from("exam_sessions").select("label, first_exam_date").order("first_exam_date");
  if (error) throw new Error(error.message);
  for (const s of data ?? []) {
    const months = monthsUntilExams(s.first_exam_date, billingStart());
    if (months !== null) return { label: s.label, months };
  }
  return null;
}
