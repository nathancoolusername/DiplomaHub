import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";

// Ambassador ⇄ Nathan messages:
// - an ambassador's message is a row in `ambassador_messages` (migration
//   20270122120000; before it they were `feedback` rows starting with
//   "Ambassador message: ", moved by that migration). `read_at` is set when
//   an admin replies or presses "Mark as read"; unread ones badge
//   Admin → Ambassadors.
// - Nathan's reply (and the welcome note from "Make ambassador") is a
//   notification to them that links to AMB_THREAD_LINK.
// Both are read with the service-role client (`ambassador_messages` has no
// policies), and these helpers are only called for the signed-in
// ambassador's own id or after the admin check.

export const AMB_THREAD_LINK = "/ambassador#messages";
export const AMB_MESSAGE_MAX = 2000;

export type AmbMessage = { id: string; fromAdmin: boolean; text: string; at: string };

/** One ambassador's conversation, oldest first (the last `limit` items). */
export async function getAmbassadorThread(userId: string, limit = 40): Promise<AmbMessage[]> {
  const admin = createAdminClient();
  const [sent, replies] = await Promise.all([
    admin.from("ambassador_messages").select("id, content, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(limit),
    admin.from("notifications").select("id, message, created_at").eq("user_id", userId).eq("link", AMB_THREAD_LINK).order("created_at", { ascending: false }).limit(limit),
  ]);
  const items: AmbMessage[] = [
    ...(sent.data ?? []).map((r) => ({ id: `m-${r.id}`, fromAdmin: false, text: r.content as string, at: r.created_at as string })),
    ...(replies.data ?? []).map((r) => ({ id: `n-${r.id}`, fromAdmin: true, text: r.message as string, at: r.created_at as string })),
  ];
  return items.sort((a, b) => a.at.localeCompare(b.at)).slice(-limit);
}

export type AmbConversation = {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  lastAt: string;
  messages: AmbMessage[];
  /** Their messages you haven't answered or marked as read. */
  unread: number;
};

/**
 * Admin: every current ambassador (`currentIds`, so you can write first) plus
 * anyone who has written, newest conversation first, the silent ones last.
 * Call only after the admin check.
 */
export async function getAmbassadorConversations(currentIds: readonly string[] = [], limit = 60): Promise<AmbConversation[]> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("ambassador_messages")
    .select("user_id, read_at")
    .order("created_at", { ascending: false })
    .limit(300);
  const ids: string[] = [];
  const unread = new Map<string, number>();
  for (const r of data ?? []) {
    const id = r.user_id as string;
    if (!ids.includes(id)) ids.push(id);
    if (!r.read_at) unread.set(id, (unread.get(id) ?? 0) + 1);
  }
  for (const id of currentIds) if (!ids.includes(id)) ids.push(id);
  const top = ids.slice(0, limit);
  if (top.length === 0) return [];
  const [profiles, threads] = await Promise.all([
    admin.from("public_profiles").select("id, display_name, avatar_url").in("id", top),
    Promise.all(top.map((id) => getAmbassadorThread(id, 12))),
  ]);
  const byId = new Map((profiles.data ?? []).map((p) => [p.id as string, p]));
  const all = top.map((id, i) => {
    const p = byId.get(id);
    const messages = threads[i];
    return {
      userId: id,
      displayName: (p?.display_name as string | undefined) || "Student",
      avatarUrl: (p?.avatar_url as string | null | undefined) ?? null,
      lastAt: messages.at(-1)?.at ?? "",
      messages,
      unread: unread.get(id) ?? 0,
    };
  });
  return all.sort((a, b) => (b.lastAt || "").localeCompare(a.lastAt || ""));
}

/** Admin badge: ambassador messages nobody has answered or marked as read. Call only after the admin check. */
export async function countUnreadAmbassadorMessages(): Promise<number> {
  const { count, error } = await createAdminClient().from("ambassador_messages").select("id", { count: "exact", head: true }).is("read_at", null);
  return error ? 0 : (count ?? 0);
}

/** Marks every unread message from this ambassador as read. Call only after the admin check. */
export async function markAmbassadorMessagesRead(userId: string): Promise<{ error: string | null }> {
  const { error } = await createAdminClient().from("ambassador_messages").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
  return { error: error?.message ?? null };
}
