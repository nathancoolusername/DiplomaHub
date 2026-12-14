import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { resolveOrigin } from "@/app/lib/resolveOrigin";
import { getAmbassadorStats, getAmbassadorWeeks, getExtraCodes, getMyAmbassador } from "@/lib/ambassadors";
import { AmbassadorView } from "@/components/ambassador/AmbassadorView";
import { getAmbassadorThread } from "@/lib/ambassador-messages";
import { getAmbassadorFiles } from "@/lib/ambassador-files";
import { getDismissedHints } from "@/lib/data";
import { PROFILE_TIP_ID } from "@/lib/ambassador-tips";

export const metadata: Metadata = { title: "Your ambassador page", robots: { index: false } };

// An ambassador's own page (components/ambassador/AmbassadorView.tsx).
export default async function AmbassadorPage() {
  const uid = await getCurrentUserId();
  if (!uid) redirect(`/login?next=${encodeURIComponent("/ambassador")}`);
  const me = await getMyAmbassador(uid);
  if (!me) redirect("/ambassadors");
  const [[stats], weeks, thread, dismissed, extraCodes, files] = await Promise.all([
    getAmbassadorStats(uid),
    getAmbassadorWeeks(uid, 12),
    getAmbassadorThread(uid).catch(() => []),
    getDismissedHints().catch(() => [PROFILE_TIP_ID]),
    getExtraCodes(uid),
    getAmbassadorFiles(uid),
  ]);
  const link = `${resolveOrigin(await headers())}/a/${me.code}`;
  return <AmbassadorView me={me} stats={stats} weeks={weeks} link={link} extraCodes={extraCodes} files={files} thread={thread} showProfileTip={!dismissed.includes(PROFILE_TIP_ID)} />;
}
