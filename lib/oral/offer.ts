import "server-only";

import { euros, freeUntilLabel, joinPrice } from "@/lib/campaign";
import { getCampaignJoined } from "@/lib/data/supabase/campaign";
import { ORAL_CAPS, PRO_COMING_SOON, PRO_ORALS_PER_MONTH } from "@/lib/plans";
import { parentPayUrl } from "@/lib/stripe/parent-link";
import { hasSignedUp } from "@/lib/stripe/signup";

/** What the end of a free warm-up says about Pro. */
export type OralOffer = {
  /** Free until then; null after the launch campaign, when joining means paying today. */
  endDate: string | null;
  price: string;
  /** Full orals a month, and how many while it's free. */
  perMonth: number;
  whileFree: number;
  payUrl: string | null;
};

/** Null for Pro students, anyone who has already joined, and while Pro can't be joined. */
export async function getOralOffer(uid: string, isPro: boolean): Promise<OralOffer | null> {
  if (isPro || PRO_COMING_SOON) return null;
  try {
    const [signedUp, joined, payUrl] = await Promise.all([hasSignedUp(uid), getCampaignJoined().catch(() => 0), parentPayUrl(uid).catch(() => null)]);
    if (signedUp) return null;
    return { endDate: freeUntilLabel(), price: euros(joinPrice(joined)), perMonth: PRO_ORALS_PER_MONTH, whileFree: ORAL_CAPS.trial.full, payUrl };
  } catch (e) {
    // Selling Pro never gets in the way of an oral.
    console.error("oral offer:", e instanceof Error ? e.message : e);
    return null;
  }
}
