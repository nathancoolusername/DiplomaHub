import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import type { PushMessage } from "./copy";
import { pushConfigured, sendToDevices, type Device } from "./send";

// Pushes something that just happened to the students it's for, on every
// device they turned notifications on, unless they switched that kind off
// (notification_prefs). Activity (likes, comments) goes once a day at most:
// the bell has the rest. Never throws: a push is a bonus, never in the way.

export type InstantKind = "messages" | "activity";

const clip = (s: string, n = 180) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

export async function pushToUsers(userIds: string[], kind: InstantKind, message: PushMessage): Promise<void> {
  try {
    if (!pushConfigured()) return;
    let ids = [...new Set(userIds)].filter(Boolean);
    if (!ids.length) return;
    const admin = createAdminClient();

    // Who switched this kind off. Before migration 20270125120000 the column
    // isn't there: everyone counts as on.
    const { data: prefs, error: prefsError } = await admin.from("notification_prefs").select(`user_id, ${kind}`).in("user_id", ids);
    if (!prefsError) {
      const off = new Set((prefs ?? []).filter((p) => (p as Record<string, unknown>)[kind] === false).map((p) => p.user_id as string));
      ids = ids.filter((id) => !off.has(id));
    }

    // Activity: one push a student a day (UTC day: it's only a cap).
    if (kind === "activity") {
      const day = new Date().toISOString().slice(0, 10);
      const claimed: string[] = [];
      for (const id of ids) {
        const { data } = await admin.rpc("push_claim", { p_user: id, p_kind: "activity", p_day: day });
        if (data === true) claimed.push(id);
      }
      ids = claimed;
    }
    if (!ids.length) return;

    const { data: devices } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth").in("user_id", ids);
    if (!devices?.length) return;
    const { gone } = await sendToDevices(devices as Device[], { ...message, title: clip(message.title, 80), body: clip(message.body) });
    if (gone.length) await admin.from("push_subscriptions").delete().in("endpoint", gone);
  } catch (e) {
    console.error("push notify", (e as Error).message);
  }
}

/** The title an admin's bell alert gets on the lock screen. */
function adminTitle(message: string, link: string): string {
  if (/^New ambassador application/i.test(message)) return "New ambassador application";
  if (link.startsWith("/admin/ambassadors#messages")) return "Ambassador message";
  return "DiplomaHub admin";
}

/**
 * The push for a bell notification (createNotification): every bell
 * notification is also pushed. Which kind (for the switches), and what it says.
 */
export function bellPush(type: string, message: string, link: string, ambassadorThread: string): { kind: InstantKind; message: PushMessage } {
  const fromUs = type.startsWith("admin_");
  const forAdmin = link.startsWith("/admin");
  return {
    kind: fromUs ? "messages" : "activity",
    message: {
      title: forAdmin ? adminTitle(message, link) : link === ambassadorThread ? "Message from Nathan" : fromUs ? "DiplomaHub" : "On your posts",
      body: forAdmin ? message.replace(/^New ambassador application:\s*/i, "") : message,
      url: link.startsWith("/") ? link : "/",
      tag: fromUs ? `message-${Date.now()}` : "activity",
    },
  };
}
