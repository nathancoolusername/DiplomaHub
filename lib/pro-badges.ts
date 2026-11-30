import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";

/**
 * Which of these students show the Pro badge: public_profiles.is_pro (active
 * Pro and the badge not hidden), so it matches profiles and comments. Never
 * throws: a failed lookup just shows no badges.
 */
export async function proBadgeIds(ids: (string | null | undefined)[]): Promise<Set<string>> {
  const unique = [...new Set(ids.filter((id): id is string => !!id))];
  if (unique.length === 0) return new Set();
  try {
    const { data, error } = await createAdminClient().from("public_profiles").select("id").in("id", unique).eq("is_pro", true);
    if (error) return new Set();
    return new Set((data ?? []).map((r) => r.id as string));
  } catch {
    return new Set();
  }
}
