import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { PRO_COMING_SOON } from "@/lib/plans";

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
  // Once sign-up is open: students who saved a card (and haven't cancelled).
  const query = PRO_COMING_SOON
    ? createAdminClient().from("pro_waitlist").select("*", { count: "exact", head: true })
    : createAdminClient().from("pro_signups").select("*", { count: "exact", head: true }).in("status", ["card_saved", "action_needed", "charged"]);
  const { count, error } = await query;
  if (error) throw new Error(error.message);
  return count ?? 0;
}
