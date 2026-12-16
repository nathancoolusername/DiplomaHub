import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { parseSource } from "./signup-source";

/** Saves where a just-made account came from. Never throws: sign-up must never fail here. */
export async function recordSignupSource(userId: string, raw: unknown): Promise<void> {
  const source = parseSource(raw);
  if (!source) return;
  try {
    const { error } = await createAdminClient().from("signup_sources").upsert({ user_id: userId, ...source }, { onConflict: "user_id", ignoreDuplicates: true });
    if (error) console.warn("sign-up source not recorded", error.message);
  } catch (e) {
    console.warn("sign-up source not recorded", e);
  }
}
