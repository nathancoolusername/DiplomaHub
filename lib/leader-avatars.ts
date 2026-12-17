import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";

/**
 * Profile pictures for students already on a public leaderboard page, from
 * public_profiles. The game views only have names. Empty if it can't be read:
 * the coloured initials show instead.
 */
export async function getLeaderAvatars(ids: string[]): Promise<Map<string, string>> {
  if (!ids.length) return new Map();
  const { data } = await createAdminClient().from("public_profiles").select("id, avatar_url").in("id", [...new Set(ids)]).not("avatar_url", "is", null);
  return new Map(((data ?? []) as { id: string; avatar_url: string }[]).map((r) => [r.id, r.avatar_url]));
}
