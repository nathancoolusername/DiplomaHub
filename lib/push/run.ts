import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { ANNOUNCEMENTS } from "@/lib/announcements";
import { subjectById } from "@/lib/catalog";
import { digestMessage, newsMessage, sessionMessage, streakMessage, type DigestPayload, type StreakPayload } from "./copy";
import { pushConfigured, sendToDevices, type Device } from "./send";

// The reminder job (app/api/cron/reminders): asks the database who is due a
// reminder now, in their own time zone (push_due), records each one as sent
// before sending (push_claim, so overlapping runs send it once), sends it to
// every device of that student, and removes devices that are gone.
// Then squad sessions in the next hour, and the news: announcements marked `push` (lib/announcements.ts).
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
  const sessions = await runSessionPushes(admin, now);
  const news = await runNewsPushes(admin, now);
  return { due: due.length, sent: sent + sessions.sent + news.sent, removed: removed + sessions.removed + news.removed, sessions: sessions.due, news: news.due };
}

/** Squad sessions starting within the hour, to everyone who said they're in (migration 20270201120000). */
async function runSessionPushes(admin: ReturnType<typeof createAdminClient>, now: Date) {
  const { data, error } = await admin.rpc("push_sessions_due", { p_now: now.toISOString() });
  if (error) {
    console.error("push_sessions_due", error.message);
    return { due: 0, sent: 0, removed: 0 };
  }
  const rows = (data ?? []) as { user_id: string; session_id: string; squad_id: string; squad: string; subject_id: string | null; starts_at: string; going: number; tz: string }[];
  let sent = 0;
  let removed = 0;
  for (const row of rows) {
    const { data: claimed } = await admin.rpc("push_session_claim", { p_session: row.session_id, p_user: row.user_id });
    if (!claimed) continue;
    const { data: devices } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", row.user_id);
    const result = await sendToDevices((devices ?? []) as Device[], sessionMessage({ ...row, going: Number(row.going), subject: row.subject_id ? subjectById(row.subject_id)?.shortName ?? null : null }));
    sent += result.sent;
    if (result.gone.length) {
      await admin.from("push_subscriptions").delete().in("endpoint", result.gone);
      removed += result.gone.length;
    }
  }
  return { due: rows.length, sent, removed };
}

/** Announcements marked `push`, to whoever is due one now (push_news_due; migration 20270125120000). */
async function runNewsPushes(admin: ReturnType<typeof createAdminClient>, now: Date) {
  const today = now.toISOString().slice(0, 10);
  const live = ANNOUNCEMENTS.filter((a) => a.push && a.until >= today);
  if (!live.length) return { due: 0, sent: 0, removed: 0 };
  const { data, error } = await admin.rpc("push_news_due", { p_news: live.map((a) => a.id), p_now: now.toISOString() });
  if (error) {
    console.error("push_news_due", error.message);
    return { due: 0, sent: 0, removed: 0 };
  }
  const rows = (data ?? []) as { user_id: string; news_id: string; local_day: string }[];
  let sent = 0;
  let removed = 0;
  for (const row of rows) {
    const a = live.find((x) => x.id === row.news_id);
    if (!a) continue;
    if (a.notMyp) {
      const { data: u } = await admin.from("users").select("ib_year").eq("id", row.user_id).maybeSingle();
      if (u?.ib_year === "MYP") continue;
    }
    const day = String(row.local_day).slice(0, 10);
    const { data: first } = await admin.from("push_news_sent").upsert({ user_id: row.user_id, news_id: a.id }, { onConflict: "user_id,news_id", ignoreDuplicates: true }).select("user_id");
    if (!first?.length) continue;
    const { data: claimed } = await admin.rpc("push_claim", { p_user: row.user_id, p_kind: "news", p_day: day });
    if (!claimed) continue;
    const { data: devices } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth").eq("user_id", row.user_id);
    const result = await sendToDevices((devices ?? []) as Device[], newsMessage(a));
    sent += result.sent;
    if (result.gone.length) {
      await admin.from("push_subscriptions").delete().in("endpoint", result.gone);
      removed += result.gone.length;
    }
  }
  return { due: rows.length, sent, removed };
}
