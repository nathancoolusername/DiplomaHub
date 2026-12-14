import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { digestMessage, streakMessage, type DigestPayload, type StreakPayload } from "./copy";
import { pushConfigured, sendToDevices, type Device } from "./send";

// The reminder job (app/api/cron/reminders): asks the database who is due a
// reminder now, in their own time zone (push_due), records each one as sent
// before sending (push_claim, so overlapping runs send it once), sends it to
// every device of that student, and removes devices that are gone.
// Safe to run as often as you like: hourly is enough.

type DueRow = { user_id: string; kind: "deadlines" | "streak"; local_day: string; payload: unknown };

export async function runReminders(now = new Date()) {
  if (!pushConfigured()) return { skipped: "VAPID keys not set" };
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("push_due", { p_now: now.toISOString() });
  if (error) throw new Error(`push_due: ${error.message}`);
  const due = (data ?? []) as DueRow[];
  let sent = 0;
  let removed = 0;
  for (const row of due) {
    const day = String(row.local_day).slice(0, 10);
    const { data: claimed, error: claimError } = await admin.rpc("push_claim", { p_user: row.user_id, p_kind: row.kind, p_day: day });
    if (claimError) throw new Error(`push_claim: ${claimError.message}`);
    if (!claimed) continue;
    const message = row.kind === "deadlines" ? digestMessage(row.payload as DigestPayload, day) : streakMessage(row.payload as StreakPayload, day);
    const { data: devices } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", row.user_id);
    const result = await sendToDevices((devices ?? []) as Device[], message);
    sent += result.sent;
    if (result.gone.length) {
      await admin.from("push_subscriptions").delete().in("endpoint", result.gone);
      removed += result.gone.length;
    }
  }
  return { due: due.length, sent, removed };
}
