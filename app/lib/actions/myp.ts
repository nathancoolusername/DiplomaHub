"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "../supabase/server";
import { getCurrentUserId } from "../get-current-user";
import { checkRateLimit } from "../ratelimit";
import type { ActionResult } from "../types";
import { MYP_WANTS, PP_DEADLINE_TITLE, type MypWant } from "@/components/hub/myp-wants";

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

// ── The /myp page (2026-12-14) ──

export type PpDeadline = { id: string; startsAt: string };

/** The student's Personal Project deadline on the Hub, or null if they haven't set one. */
export async function getMyPersonalProjectDeadline(): Promise<PpDeadline | null> {
  const userId = await getCurrentUserId();
  if (!userId) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("hub_items")
    .select("id, start_at")
    .eq("owner_id", userId)
    .eq("title", PP_DEADLINE_TITLE)
    .order("start_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? { id: data.id as string, startsAt: data.start_at as string } : null;
}

/**
 * Puts the Personal Project deadline on the student's Hub (or moves it), with
 * the Home countdown on. The browser sends the start and end in its own time
 * zone, like every other Hub item.
 */
export async function setPersonalProjectDeadline(startIso: string, endIso: string): Promise<ActionResult<PpDeadline>> {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Log in first" };
  const rateLimit = await checkRateLimit("write", userId);
  if (!rateLimit.allowed) return { success: false, error: rateLimit.error };
  const start = new Date(startIso);
  const end = new Date(endIso);
  const now = Date.now();
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return { success: false, error: "Pick a date" };
  if (start.getTime() < now - 86_400_000 || start.getTime() > now + 2 * 365 * 86_400_000) {
    return { success: false, error: "Pick a date in the next two years" };
  }

  const supabase = await createClient();
  const existing = await getMyPersonalProjectDeadline();
  if (existing) {
    const { error } = await supabase
      .from("hub_items")
      .update({ start_at: start.toISOString(), end_at: end.toISOString(), has_timer: true, import_batch_id: null })
      .eq("id", existing.id)
      .eq("owner_id", userId);
    if (error) return { success: false, error: error.message };
  } else {
    const { error } = await supabase.from("hub_items").insert({
      id: `itm-${crypto.randomUUID().slice(0, 8)}`,
      owner_id: userId,
      title: PP_DEADLINE_TITLE,
      type: "ib_component",
      subject_id: null,
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      all_day: false,
      status: "todo",
      stages: [],
      notes: "Set from your MYP page.",
      resource_ids: [],
      has_timer: true,
      kind: "deadline",
    });
    if (error) return { success: false, error: error.message };
  }
  revalidatePath("/myp");
  revalidatePath("/hub");
  revalidatePath("/");
  const saved = await getMyPersonalProjectDeadline();
  return saved ? { success: true, data: saved } : { success: false, error: "Couldn't save it" };
}

/** "I'm in the MYP": sets the signed-in student's year to MYP (from the /myp page). */
export async function becomeMypStudent(): Promise<ActionResult<null>> {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Log in first" };
  const rateLimit = await checkRateLimit("write", userId);
  if (!rateLimit.allowed) return { success: false, error: rateLimit.error };
  const supabase = await createClient();
  const { error } = await supabase.from("users").update({ ib_year: "MYP" }).eq("id", userId);
  if (error) return { success: false, error: error.message };
  revalidatePath("/myp");
  revalidatePath("/");
  return { success: true, data: null };
}
