import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";

/**
 * Current profile pictures for the students quoted on /pro, by user id, read
 * from public_profiles (public data). The default picture counts as none, so
 * the card shows their initial instead. Read live, so a new upload appears
 * without editing the quotes.
 */
export async function getTestimonialAvatars(userIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (userIds.length === 0) return out;
  const { data, error } = await createAdminClient().from("public_profiles").select("id, avatar_url").in("id", userIds);
  if (error) throw new Error(error.message);
  for (const p of data ?? []) {
    if (p.id && p.avatar_url && !p.avatar_url.endsWith("/defaultprofile.png")) out.set(p.id, p.avatar_url);
  }
  return out;
}
