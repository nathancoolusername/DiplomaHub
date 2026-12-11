"use server";

import { badgeCounts, getAdminInbox } from "@/app/lib/admin-inbox";

/** Fresh tab-bar badges: the admin layout doesn't re-render between tabs, so the bar asks again. */
export async function getAdminBadges(): Promise<Record<string, number>> {
  return badgeCounts(await getAdminInbox()); // getAdminInbox checks the admin id
}
