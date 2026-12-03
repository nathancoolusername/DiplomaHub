"use server";

import { createClient } from "../supabase/server";
import { getCurrentUserId } from "../get-current-user";
import { checkRateLimit } from "../ratelimit";
import type { ActionResult } from "../types";
import { MYP_WANTS, type MypWant } from "@/components/hub/myp-wants";

export type MypInterest = { wants: MypWant[]; note: string | null };

/** The signed-in student's saved MYP wishlist, or null if they haven't sent one. */
export async function getMyMypInterest(): Promise<MypInterest | null> {
  const userId = await getCurrentUserId();
  if (!userId) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("myp_interest").select("wants, note").eq("user_id", userId).maybeSingle();
  return data ? { wants: (data.wants ?? []) as MypWant[], note: data.note } : null;
}

/** Saves which MYP tools the student wants (owner-only row, upserted). */
export async function saveMypInterest(wants: string[], note: string): Promise<ActionResult<null>> {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Log in first" };
  const rateLimit = await checkRateLimit("write", userId);
  if (!rateLimit.allowed) return { success: false, error: rateLimit.error };
  const clean = [...new Set(wants)].filter((w): w is MypWant => (MYP_WANTS as readonly string[]).includes(w));
  if (clean.length === 0) return { success: false, error: "Pick at least one" };
  const trimmed = note.trim();
  if (trimmed.length > 500) return { success: false, error: "Keep the note under 500 characters" };

  const supabase = await createClient();
  const { error } = await supabase.from("myp_interest").upsert(
    { user_id: userId, wants: clean, note: trimmed || null, updated_at: new Date().toISOString() },
    { onConflict: "user_id" },
  );
  if (error) return { success: false, error: error.message };
  return { success: true, data: null };
}
