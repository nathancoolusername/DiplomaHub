"use server";

import { createClient } from "../supabase/server";
import { getCurrentUserId } from "../get-current-user";
import { checkRateLimit } from "../ratelimit";
import type { ActionResult } from "../types";
import { pushConfigured, sendToDevices } from "@/lib/push/send";
import { TEST_MESSAGE } from "@/lib/push/copy";
import { createAdminClient } from "../supabase/admin";

// Reminders (push notifications): this device on or off, which reminders,
// and a test. Devices are saved through security-definer functions
// (migration 20270124120000): the push keys never come back to the browser.

export type BrowserSubscription = { endpoint: string; keys: { p256dh: string; auth: string } };
export type ReminderPrefs = { deadlines: boolean; streak: boolean; messages: boolean; activity: boolean; news: boolean; email: boolean };
const KINDS: (keyof ReminderPrefs)[] = ["deadlines", "streak", "messages", "activity", "news", "email"];
export type ReminderKind = keyof ReminderPrefs;

const MISSING = /push_subscriptions|notification_prefs|save_push_subscription|schema cache|does not exist/i;
const friendly = (message: string) => (MISSING.test(message) ? "Reminders aren't switched on for the site yet." : "Couldn't save that. Try again?");

function cleanSubscription(sub: BrowserSubscription | null | undefined): BrowserSubscription | null {
  const endpoint = typeof sub?.endpoint === "string" ? sub.endpoint : "";
  const p256dh = typeof sub?.keys?.p256dh === "string" ? sub.keys.p256dh : "";
  const auth = typeof sub?.keys?.auth === "string" ? sub.keys.auth : "";
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || !p256dh || p256dh.length > 200 || !auth || auth.length > 100) return null;
  return { endpoint, keys: { p256dh, auth } };
}

/** Saves this browser as a device to remind (or moves it to whoever is signed in now). */
export async function savePushDevice(input: { subscription: BrowserSubscription; tz: string | null; device: string | null }): Promise<ActionResult<null>> {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Log in first" };
  const sub = cleanSubscription(input.subscription);
  if (!sub) return { success: false, error: "This browser gave an address we can't use." };
  const rateLimit = await checkRateLimit("write", userId);
  if (!rateLimit.allowed) return { success: false, error: rateLimit.error };
  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: sub.keys.p256dh,
    p_auth: sub.keys.auth,
    p_tz: typeof input.tz === "string" ? input.tz.slice(0, 64) : null,
    p_device: typeof input.device === "string" ? input.device.slice(0, 60) : null,
  });
  if (error) return { success: false, error: friendly(error.message) };
  return { success: true, data: null };
}

export async function removePushDevice(endpoint: string): Promise<ActionResult<null>> {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Log in first" };
  if (typeof endpoint !== "string" || endpoint.length > 1000) return { success: false, error: "Couldn't do that." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_push_subscription", { p_endpoint: endpoint });
  if (error) return { success: false, error: friendly(error.message) };
  return { success: true, data: null };
}

export async function getReminderPrefs(): Promise<ActionResult<ReminderPrefs & { ready: boolean }>> {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Log in first" };
  const supabase = await createClient();
  // "*": messages, activity and news only exist after migration 20270125120000, email after 20270129120000 (on until then).
  const { data, error } = await supabase.from("notification_prefs").select("*").eq("user_id", userId).maybeSingle();
  if (error) return { success: false, error: friendly(error.message) };
  const row = (data ?? {}) as Partial<Record<keyof ReminderPrefs, boolean>>;
  const prefs = Object.fromEntries(KINDS.map((k) => [k, row[k] ?? true])) as ReminderPrefs;
  return { success: true, data: { ...prefs, ready: pushConfigured() } };
}

export async function setReminderPref(kind: ReminderKind, on: boolean): Promise<ActionResult<null>> {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Log in first" };
  if (!KINDS.includes(kind)) return { success: false, error: "Couldn't do that." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("notification_prefs")
    .upsert({ user_id: userId, [kind]: on === true, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return { success: false, error: friendly(error.message) };
  return { success: true, data: null };
}

/** Sends the test reminder to this browser only (its address must already be saved as one of yours). */
export async function sendTestReminder(endpoint: string): Promise<ActionResult<null>> {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Log in first" };
  if (!pushConfigured()) return { success: false, error: "Reminders aren't switched on for the site yet." };
  const rateLimit = await checkRateLimit("write", userId);
  if (!rateLimit.allowed) return { success: false, error: rateLimit.error };
  // The keys are only readable by the service role; the row must be this student's.
  const admin = createAdminClient();
  const { data } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth").eq("endpoint", endpoint).eq("user_id", userId).maybeSingle();
  if (!data) return { success: false, error: "Turn reminders on for this device first." };
  const { sent, gone } = await sendToDevices([data], TEST_MESSAGE);
  if (gone.length) await admin.from("push_subscriptions").delete().in("endpoint", gone);
  return sent ? { success: true, data: null } : { success: false, error: "The browser didn't take it. Try turning reminders off and on." };
}
