import "server-only";

import { createHubSet } from "@/app/lib/actions/hub-sets";
import { setReminderPref } from "@/app/lib/actions/push";
import { createAdminClient } from "@/app/lib/supabase/admin";
import { createClient } from "@/app/lib/supabase/server";
import { addExtraClass, addHubItems, getExamSession, getThemePreference, getUserSubjects, removeExtraClass, setCoreSubjects, setExamSession, setProBadgeHidden, setSubjectLevel, setThemePreference } from "@/lib/data";
import { getAppearancePreference, setAppearancePreference } from "@/lib/data/supabase/viewer";
import { canUndo, cardLine, isWaiting, readCards, type BroCard, type HubCard, type HubChangesCard, type NotesCard, type SettingsCard, type SettingsOp } from "./cards";

// Carrying out, and undoing, what a Bro card says. Used by the chat route
// (safe changes happen at once, and "yes, do it" counts as the tap) and by
// the buttons (app/lib/actions/bro-cards.ts). Always the student's own
// account: their session client, plus owner_id on every write.

type ChangeCard = HubCard | HubChangesCard | SettingsCard | NotesCard;
export type Settled<C = ChangeCard> = { ok: true; card: C } | { ok: false; error: string };

const isChange = (c: BroCard | undefined): c is ChangeCard => c?.type === "hub" || c?.type === "hub_changes" || c?.type === "settings" || c?.type === "notes";

/** What puts an item back exactly as it was. */
const ROW = "id, title, kind, type, start_at, end_at, all_day, status, has_timer, notes, subject_id, stages, import_batch_id, hub_set_id";

export async function applyCard<C extends ChangeCard>(uid: string, card: C): Promise<Settled<C>> {
  const r: Settled = card.type === "hub" ? await addItems(card) : card.type === "hub_changes" ? await changeHub(uid, card) : card.type === "notes" ? await deleteNotes(uid, card) : await changeSettings(card);
  return r as Settled<C>;
}

async function deleteNotes(uid: string, card: NotesCard): Promise<Settled> {
  const { error } = await (await createClient()).from("desk_notes").delete().eq("user_id", uid).in("id", card.notes.map((n) => n.id));
  return error ? { ok: false, error: "Couldn't take that off your desk. Try again?" } : { ok: true, card: { ...card, status: "applied" } };
}

async function addItems(card: HubCard): Promise<Settled> {
  const ids = await addHubItems(card.items);
  // A named plan becomes a Hub set the student keeps (shown under Sets, shareable from there too).
  const set = card.title && ids.length > 1 ? await createHubSet(card.title, ids, "bro") : null;
  return { ok: true, card: { ...card, status: "added", addedIds: ids, setId: set?.success ? set.data.id : null } };
}

async function changeHub(uid: string, card: HubChangesCard): Promise<Settled> {
  const supabase = await createClient();
  const failed: string[] = [];
  const removes = card.items.some((i) => i.action === "delete") || card.sets.some((s) => s.action === "delete");
  const touched = [...new Set([...card.items.map((i) => i.id), ...card.sets.flatMap((s) => s.itemIds ?? [])])];
  let rows: Record<string, unknown>[] = [];
  if (!removes && touched.length) {
    const { data, error } = await supabase.from("hub_items").select(ROW).eq("owner_id", uid).in("id", touched);
    if (error) return { ok: false, error: "Couldn't read your Hub. Try again?" };
    rows = data ?? [];
  }
  const made: string[] = [];

  for (const it of card.items) {
    if (it.action === "delete") {
      const { error } = await supabase.from("hub_items").delete().eq("id", it.id).eq("owner_id", uid);
      if (error) failed.push(it.before.title);
    } else if (it.after) {
      const a = it.after;
      const b = it.before;
      // Checklist: keep ticks on stages that stay.
      let stages: { label: string; done: boolean }[] | undefined;
      if (a.stages && JSON.stringify(a.stages) !== JSON.stringify(b.stages ?? [])) {
        const { data: cur } = await supabase.from("hub_items").select("stages").eq("id", it.id).eq("owner_id", uid).maybeSingle();
        const was = new Map(((cur?.stages as { label: string; done: boolean }[] | null) ?? []).map((st) => [st.label, st.done]));
        stages = a.stages.map((label) => ({ label, done: was.get(label) ?? false }));
      }
      const { data, error } = await supabase
        .from("hub_items")
        .update({
          title: a.title,
          ...(a.kind ? { kind: a.kind, type: a.kind === "study" ? "study_block" : "task" } : {}),
          start_at: a.start,
          end_at: a.end,
          all_day: a.allDay,
          ...(a.done !== undefined && a.done !== b.done ? { status: a.done ? "done" : "todo" } : {}),
          ...(a.timer !== undefined && a.timer !== b.timer ? { has_timer: a.timer } : {}),
          ...(a.notes !== undefined && a.notes !== b.notes ? { notes: a.notes ?? "" } : {}),
          ...(a.subjectId !== undefined && a.subjectId !== b.subjectId ? { subject_id: a.subjectId } : {}),
          ...(stages ? { stages } : {}),
          import_batch_id: null,
        })
        .eq("id", it.id)
        .eq("owner_id", uid)
        .select("id");
      if (error || !data?.length) failed.push(it.before.title);
    }
  }
  for (const st of card.sets) {
    if (st.action === "create" && st.itemIds?.length) {
      const r = await createHubSet(st.name, st.itemIds, "bro");
      if (r.success) made.push(r.data.id);
      else failed.push(st.name);
    } else if ((st.action === "add_items" || st.action === "remove_items") && st.itemIds?.length) {
      const q = supabase
        .from("hub_items")
        .update({ hub_set_id: st.action === "add_items" ? st.id : null })
        .eq("owner_id", uid)
        .in("id", st.itemIds);
      const { error } = st.action === "remove_items" ? await q.eq("hub_set_id", st.id) : await q;
      if (error) failed.push(st.name);
    } else if (st.action === "rename" && st.newName) {
      const { error } = await supabase.from("hub_sets").update({ name: st.newName, updated_at: new Date().toISOString() }).eq("id", st.id).eq("owner_id", uid);
      if (error) failed.push(st.name);
    } else if (st.action === "delete") {
      if (st.deleteItems) {
        const { error } = await supabase.from("hub_items").delete().eq("hub_set_id", st.id).eq("owner_id", uid);
        if (error) {
          failed.push(st.name);
          continue;
        }
      }
      const { error } = await supabase.from("hub_sets").delete().eq("id", st.id).eq("owner_id", uid);
      if (error) failed.push(st.name);
    }
  }
  if (failed.length) return { ok: false, error: `Couldn't change ${failed.slice(0, 3).join(", ")}${failed.length > 3 ? "…" : ""}. The rest is done; check your Hub.` };
  return { ok: true, card: { ...card, status: "applied", ...(removes ? {} : { undo: { rows, madeSets: made } }) } };
}

/** The changes that take these ones back, last first. One that can't be (nothing was set before) is left out. */
async function reverse(ops: SettingsOp[]): Promise<SettingsOp[]> {
  const has = (...kinds: SettingsOp["op"][]) => ops.some((o) => kinds.includes(o.op));
  const [theme, session, look, mine] = await Promise.all([
    has("theme") ? getThemePreference() : null,
    has("exam_session") ? getExamSession() : null,
    has("accent", "backdrop") ? getAppearancePreference().catch(() => null) : null,
    has("level", "add_core") ? getUserSubjects() : [],
  ]);
  const back = (o: SettingsOp): SettingsOp[] => {
    const words = { label: o.label, before: o.after, after: o.before };
    if (o.op === "theme") return [{ op: "theme", value: theme ?? "system", ...words }];
    if (o.op === "exam_session") return session ? [{ op: "exam_session", id: session.id, ...words }] : [];
    if (o.op === "accent") return [{ op: "accent", value: (look?.accent ?? "blue") as typeof o.value, ...words }];
    if (o.op === "backdrop") return [{ op: "backdrop", value: (look?.backdrop ?? "plain") as typeof o.value, ...words }];
    if (o.op === "reminder") return [{ op: "reminder", kind: o.kind, on: !o.on, ...words }];
    if (o.op === "pro_badge") return [{ op: "pro_badge", hidden: !o.hidden, ...words }];
    if (o.op === "add_class") return [{ op: "remove_class", subjectId: o.subjectId, ...words }];
    if (o.op === "level") {
      const was = mine.find((u) => u.subject.id === o.subjectId);
      return was?.levelSet ? [{ op: "level", subjectId: o.subjectId, level: was.level, ...words }] : [];
    }
    if (o.op === "add_core") {
      // It may have been one of their extra classes, which becoming a main subject replaced.
      const extra = mine.find((u) => !u.isCore && u.subject.id === o.subjectId);
      return [{ op: "drop_core", subjectId: o.subjectId, ...words }, ...(extra ? [{ op: "add_class" as const, subjectId: o.subjectId, level: extra.level, ...words }] : [])];
    }
    return [];
  };
  return [...ops].reverse().flatMap(back);
}

async function changeSettings(card: SettingsCard): Promise<Settled> {
  const undo = card.ops.some((o) => o.op === "swap_core" || o.op === "drop_core" || o.op === "remove_class") ? [] : await reverse(card.ops);
  const failed = await runOps(card.ops);
  if (failed.length) return { ok: false, error: `Couldn't change ${failed.join(", ")}. Anything else on the card is done.` };
  return { ok: true, card: { ...card, status: "applied", ...(undo.length ? { undo } : {}) } };
}

/** Each change goes through the function its settings page uses, which checks the student's own account. */
async function runOps(ops: SettingsOp[]): Promise<string[]> {
  const failed: string[] = [];
  for (const o of ops) {
    try {
      if (o.op === "theme") await setThemePreference(o.value);
      else if (o.op === "exam_session") await setExamSession(o.id);
      else if (o.op === "level") await setSubjectLevel(o.subjectId as never, o.level);
      else if (o.op === "add_class") await addExtraClass({ subjectId: o.subjectId as never, level: o.level });
      else if (o.op === "remove_class") await removeExtraClass(o.subjectId as never);
      else if (o.op === "pro_badge") await setProBadgeHidden(o.hidden);
      else if (o.op === "accent" || o.op === "backdrop") {
        const now = await getAppearancePreference().catch(() => null);
        await setAppearancePreference(o.op === "accent" ? o.value : (now?.accent ?? "blue"), o.op === "backdrop" ? o.value : (now?.backdrop ?? "plain"));
      } else if (o.op === "reminder") {
        const r = await setReminderPref(o.kind, o.on);
        if (!r.success) throw new Error(r.error);
      } else if (o.op === "add_core" || o.op === "drop_core") {
        const core = (await getUserSubjects()).filter((u) => u.isCore);
        const kept = core.filter((u) => u.subject.id !== o.subjectId);
        // Already done elsewhere (another tab): nothing left to change.
        if ((kept.length !== core.length) === (o.op === "add_core")) continue;
        await setCoreSubjects([
          ...kept.map((u) => ({ subjectId: u.subject.id, level: u.level, ...(u.subject.id.startsWith("custom:") ? { name: u.subject.name } : {}) })),
          ...(o.op === "add_core" ? [{ subjectId: o.subjectId as never, level: o.level }] : []),
        ]);
      } else if (o.op === "swap_core") {
        const core = (await getUserSubjects()).filter((u) => u.isCore);
        if (!core.some((u) => u.subject.id === o.from)) throw new Error("gone");
        await setCoreSubjects(
          core.map((u) =>
            u.subject.id === o.from
              ? { subjectId: o.to as never, level: o.level }
              : { subjectId: u.subject.id, level: u.level, ...(u.subject.id.startsWith("custom:") ? { name: u.subject.name } : {}) },
          ),
        );
      }
    } catch {
      failed.push(`${o.label} (${o.after})`);
    }
  }
  return failed;
}

async function undoCard(uid: string, card: ChangeCard): Promise<Settled> {
  if (!canUndo(card) || card.type === "notes") return { ok: false, error: "That can't be undone here any more." };
  const sb = await createClient();
  const oops = { ok: false as const, error: "Couldn't undo all of that. Check your Hub." };
  if (card.type === "settings") {
    const failed = await runOps(card.undo!);
    return failed.length ? { ok: false, error: `Couldn't change back ${failed.join(", ")}.` } : { ok: true, card: { ...card, status: "undone" } };
  }
  if (card.type === "hub") {
    const { error } = await sb.from("hub_items").delete().eq("owner_id", uid).in("id", card.addedIds!);
    if (error) return oops;
    if (card.setId) await sb.from("hub_sets").delete().eq("id", card.setId).eq("owner_id", uid);
    return { ok: true, card: { ...card, status: "undone" } };
  }
  let ok = true;
  for (const { id, ...row } of card.undo!.rows) {
    const { error } = await sb.from("hub_items").update(row).eq("id", id as string).eq("owner_id", uid);
    if (error) ok = false;
  }
  for (const st of card.sets.filter((s) => s.action === "rename")) {
    const { error } = await sb.from("hub_sets").update({ name: st.name, updated_at: new Date().toISOString() }).eq("id", st.id).eq("owner_id", uid);
    if (error) ok = false;
  }
  if (card.undo!.madeSets.length) await sb.from("hub_sets").delete().eq("owner_id", uid).in("id", card.undo!.madeSets);
  return ok ? { ok: true, card: { ...card, status: "undone" } } : oops;
}

/**
 * Settles a card stored on one of the student's own messages: exactly what's
 * on it, never anything the browser or the model sent, and marks it.
 */
export async function settleStored(uid: string, messageId: number, index: number, what: "apply" | "cancel" | "undo"): Promise<Settled> {
  if (!Number.isSafeInteger(messageId) || !Number.isInteger(index) || index < 0 || index > 5) return { ok: false, error: "Bad request." };
  // RLS: only their own message comes back.
  const { data: msg } = await (await createClient()).from("bro_messages").select("id, attachments").eq("id", messageId).eq("user_id", uid).eq("role", "assistant").maybeSingle();
  const cards = readCards(msg?.attachments);
  const card = cards[index];
  if (!isChange(card)) return { ok: false, error: "That card is gone." };
  // Settled already (another tab, or said and tapped at once): show it as it is.
  if (what === "undo" ? card.status === "undone" : !isWaiting(card)) return { ok: true, card };
  const r: Settled = what === "apply" ? await applyCard(uid, card) : what === "undo" ? await undoCard(uid, card) : card.type === "hub" ? { ok: true, card } : { ok: true, card: { ...card, status: "cancelled" } };
  if (!r.ok) return r;
  const { error } = await createAdminClient()
    .from("bro_messages")
    .update({ attachments: cards.map((c, i) => (i === index ? r.card : c)) })
    .eq("id", messageId)
    .eq("user_id", uid);
  if (error) return { ok: false, error: what === "cancel" ? "Couldn't save that. Try again?" : "It's done, but the card couldn't be updated." };
  return r;
}

export type OpenCard = { ref: string; messageId: number; index: number; card: BroCard; can: "ok" | "undo" };

/**
 * The cards "yes, do it" and "undo that" can mean: ones waiting in this chat,
 * and changes made in the last hour. Ones from the reply being written aren't
 * in it, so Bro can never approve his own card.
 */
export async function openCards(uid: string, conversationId: string | null): Promise<OpenCard[]> {
  const { data } = await (await createClient())
    .from("bro_messages")
    .select("id, conversation_id, attachments")
    .eq("user_id", uid)
    .eq("role", "assistant")
    .gte("created_at", new Date(Date.now() - 3_600_000).toISOString())
    .order("id", { ascending: false })
    .limit(12);
  return (data ?? [])
    .flatMap((m) =>
      readCards(m.attachments).flatMap((card, index): OpenCard[] => {
        const can = isWaiting(card) && conversationId && m.conversation_id === conversationId ? "ok" : canUndo(card) ? "undo" : null;
        return can ? [{ ref: `${m.id}:${index}`, messageId: m.id as number, index, card, can }] : [];
      }),
    )
    .slice(0, 6);
}

export function openCardsBlock(open: OpenCard[]): string | null {
  if (!open.length) return null;
  return `Cards from your earlier replies, newest first (settle_card works on these):\n${open
    .map((o) => `- [${o.ref}] ${o.can === "ok" ? (o.card.type === "redeem" ? "waiting for them to choose dates" : "waiting for their OK") : "done, can still be undone"}: ${cardLine(o.card)}`)
    .join("\n")}`;
}
