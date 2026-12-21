import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUserId, getCurrentUserProfile } from "@/app/lib/get-current-user";
import { getProStatus } from "@/lib/data";
import { getReviewAllowance } from "@/lib/data/supabase/reviews";
import { YoureIn } from "@/components/pro/YoureIn";
import { finishJoin } from "@/lib/stripe/join";
import { campaignEndLabel } from "@/lib/campaign";
import { isStartingName } from "@/lib/welcome";

export const metadata: Metadata = { title: "Welcome to DiplomaPro", robots: { index: false } };

// Right after saving a card (or paying) on /pro/join (components/pro/YoureIn.tsx).

export default async function ProWelcomePage({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  if (!(await getCurrentUserId())) redirect("/login?next=/pro");
  const status = await getProStatus().catch(() => null);
  if (!status?.isPro) {
    // Paid a second ago and not switched on yet (the page's own call failed): do it here, and only then.
    const { paid } = await searchParams;
    const uid = await getCurrentUserId();
    const r = paid && uid ? await finishJoin(paid, uid).catch(() => "processing" as const) : null;
    redirect(r === "joined" ? "/pro" : r === "processing" ? "/pro?payment=processing" : "/pro");
  }
  const [profile, allowance] = await Promise.all([getCurrentUserProfile().catch(() => null), getReviewAllowance().catch(() => null)]);
  const name = isStartingName(profile?.display_name, profile?.email) ? "" : (profile?.display_name ?? "");
  // MYP students have no IA, EE or TOK, and a trial's review may be used up already: those start with Bro.
  const draftFirst = profile?.ib_year !== "MYP" && allowance?.remaining !== 0;

  return (
    <YoureIn
      firstName={name.trim().split(/\s+/)[0] || null}
      // On the launch trial nothing has been charged yet; otherwise they just paid.
      freeUntil={status.plan === "trial" ? campaignEndLabel : null}
      draftFirst={draftFirst}
    />
  );
}
