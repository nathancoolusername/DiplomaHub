"use server";

import { createAdminClient } from "../supabase/admin";
import { getCurrentUserId } from "../get-current-user";
import { checkRateLimit, getClientIp } from "../ratelimit";

// Counts the installed app being opened, once per device a day, for Admin →
// App (app_opens, migration 20270124120000; written with the service role only).
// Fire and forget: nothing here should ever bother the student.

const PLATFORMS = ["iphone", "ipad", "android", "mac", "windows", "chromebook", "linux", "other"] as const;
type Platform = (typeof PLATFORMS)[number];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function logAppOpen(deviceId: string, platform: string): Promise<void> {
  if (typeof deviceId !== "string" || !UUID.test(deviceId)) return;
  const p: Platform = (PLATFORMS as readonly string[]).includes(platform) ? (platform as Platform) : "other";
  const limit = await checkRateLimit("feed", `app-open:${await getClientIp()}`);
  if (!limit.allowed) return;
  const userId = await getCurrentUserId().catch(() => null);
  const row = { device_id: deviceId.toLowerCase(), day: new Date().toISOString().slice(0, 10), platform: p, ...(userId ? { user_id: userId } : {}) };
  // Signed in: fill in the account even if the device was counted signed out earlier today.
  const { error } = await createAdminClient().from("app_opens").upsert(row, { onConflict: "device_id,day", ignoreDuplicates: !userId });
  if (error && !/app_opens|schema cache|does not exist/.test(error.message)) console.error("app open", error.message);
}
