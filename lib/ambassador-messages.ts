import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";

// Ambassador ⇄ Nathan messages, with no table of their own:
// - an ambassador's message is a `feedback` row whose content starts with
//   AMB_MESSAGE_PREFIX (so it also shows in Admin → Feedback, labelled);
// - Nathan's reply (and the welcome note from "Make ambassador") is a
//   notification to them that links to AMB_THREAD_LINK.
// Both are read with the service-role client: `feedback` has no select policy,
// and these helpers are only called for the signed-in ambassador's own id or
// after the admin check.

export const AMB_MESSAGE_PREFIX = "Ambassador message: ";
export const AMB_THREAD_LINK = "/ambassador#messages";
export const AMB_MESSAGE_MAX = 2000;

export type AmbMessage = { id: string; fromAdmin: boolean; text: string; at: string };

const stripPrefix = (content: string) => (content.startsWith(AMB_MESSAGE_PREFIX) ? content.slice(AMB_MESSAGE_PREFIX.length) : content);

/** One ambassador's conversation, oldest first (the last `limit` items). */
export async function getAmbassadorThread(userId: string, limit = 40): Promise<AmbMessage[]> {
  const admin = createAdminClient();
  const [sent, replies] = await Promise.all([
    admin.from("feedback").select("id, content, created_at").eq("user_id", userId).like("content", `${AMB_MESSAGE_PREFIX}%`).order("created_at", { ascending: false }).limit(limit),
    admin.from("notifications").select("id, message, created_at").eq("user_id", userId).eq("link", AMB_THREAD_LINK).order("created_at", { ascending: false }).limit(limit),
  ]);
  const items: AmbMessage[] = [
    ...(sent.data ?? []).map((r) => ({ id: `f-${r.id}`, fromAdmin: false, text: stripPrefix(r.content as string), at: r.created_at as string })),
    ...(replies.data ?? []).map((r) => ({ id: `n-${r.id}`, fromAdmin: true, text: r.message as string, at: r.created_at as string })),
  ];
  return items.sort((a, b) => a.at.localeCompare(b.at)).slice(-limit);
}

export type AmbConversation = { userId: string; displayName: string; avatarUrl: string | null; lastAt: string; messages: AmbMessage[] };

/**
 * Admin: every current ambassador (`currentIds`, so you can write first) plus
 * anyone who has written, newest conversation first, the silent ones last.
 * Call only after the admin check.
 */
export async function getAmbassadorConversations(currentIds: readonly string[] = [], limit = 60): Promise<AmbConversation[]> {
  const admin = createAdminClient();
  const { data } = await admin
    .from("feedback")
    .select("user_id, created_at")
    .like("content", `${AMB_MESSAGE_PREFIX}%`)
    .not("user_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(300);
  const ids: string[] = [];
  for (const r of data ?? []) if (!ids.includes(r.user_id as string)) ids.push(r.user_id as string);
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
    };
  });
  return all.sort((a, b) => (b.lastAt || "").localeCompare(a.lastAt || ""));
}
