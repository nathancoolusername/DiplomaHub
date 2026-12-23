import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { CONSENT_VERSION } from "@/lib/oral/consent";
import { presetPicture } from "@/lib/oral/practice-sets";
import { markOral } from "@/lib/oral/mark";
import { noteWarmup } from "@/lib/oral/notes";
import type { OralNotes, OralReport } from "@/lib/oral/report";
import type { OralInput } from "@/lib/oral/setup";
import { ENOUGH_WORDS, enoughToMark, saidWords, type OralKind, type OralSetup, type OralTurn, type OralWords } from "@/lib/oral/types";
import { limitTier, ORAL_READS_PER_DAY, oralCap } from "@/lib/plans";
import { cleanPages } from "@/lib/oral/pages";
import { check, db, requireUserId } from "./client";
import { getProStatus } from "./pro";
import { getViewer } from "@/lib/data";

// Mock orals (migration 20270210120000). Read as the student (RLS: own rows).
// Sessions, allowance, consent and feedback are written with the service-role
// client, always with the signed-in student's id in the filter.

export class OralsNotReadyError extends Error {}

function checkOral(error: { message: string; code?: string } | null): void {
  if (error && ["PGRST205", "PGRST202", "42P01", "42703"].includes(error.code ?? "")) throw new OralsNotReadyError("Mock orals aren't in the database yet");
  check(error);
}

export type OralStatus = "running" | "marking" | "done" | "failed";
export type Sitting = { id: string; oralId: string; kind: OralKind; status: OralStatus; startedAt: string; report: OralReport | null; /** A warm-up's two notes. */ notes: OralNotes | null; hasWords: boolean };
export type Oral = OralInput & { id: string; preset: string | null; updatedAt: string; sittings: Sitting[] };
export type SittingDetail = Sitting & OralWords & { oral: Oral };

const SITTING = "id, oral_id, kind, status, started_at, report, talk";
// Everything, so it still reads before migration 20270212120000 (languages) has run.
const ORAL = "*";

/* eslint-disable @typescript-eslint/no-explicit-any -- rows from an untyped client */
const toSitting = (s: any): Sitting => ({ id: s.id, oralId: s.oral_id, kind: s.kind, status: s.status, startedAt: s.started_at, report: s.kind === "full" ? s.report : null, notes: s.kind === "warmup" ? s.report : null, hasWords: !!s.talk });
const toOral = (o: any): Oral => ({
  id: o.id,
  lang: o.lang ?? "en",
  course: o.course,
  issue: o.issue,
  extracts: o.extracts,
  outline: o.outline,
  preset: o.preset,
  updatedAt: o.updated_at,
  sittings: (o.oral_sessions ?? []).map(toSitting).sort((a: Sitting, b: Sitting) => b.startedAt.localeCompare(a.startedAt)),
});
/* eslint-enable @typescript-eslint/no-explicit-any */

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function getOrals(): Promise<Oral[]> {
  await requireUserId();
  const { data, error } = await (await db()).from("orals").select(`${ORAL}, oral_sessions(${SITTING})`).order("updated_at", { ascending: false }).limit(60);
  checkOral(error);
  return (data ?? []).map(toOral);
}

export async function getOral(id: string): Promise<Oral | null> {
  await requireUserId();
  if (!UUID.test(id)) return null;
  const { data, error } = await (await db()).from("orals").select(`${ORAL}, oral_sessions(${SITTING})`).eq("id", id).maybeSingle();
  checkOral(error);
  return data ? toOral(data) : null;
}

export async function getSitting(id: string): Promise<SittingDetail | null> {
  await requireUserId();
  if (!UUID.test(id)) return null;
  const { data, error } = await (await db()).from("oral_sessions").select(`${SITTING}, turns, talk_ms, longest_pause_ms, orals(${ORAL})`).eq("id", id).maybeSingle();
  checkOral(error);
  if (!data) return null;
  return { ...toSitting(data), talk: data.talk, turns: data.turns as OralTurn[], talkMs: data.talk_ms, longestPauseMs: data.longest_pause_ms, oral: toOral(data.orals) };
}

export async function saveOral(input: OralInput, preset: string | null, id?: string): Promise<string> {
  const uid = await requireUserId();
  // Only their own pages: the names come from the browser.
  const extracts = input.extracts.map(({ pages, ...e }) => {
    const own = (pages ?? []).filter((p) => p.startsWith(`${uid}/`));
    return own.length ? { ...e, pages: own } : e;
  });
  const row = { lang: input.lang, course: input.course, issue: input.issue, extracts, outline: input.outline };
  const client = await db();
  const write = (r: Partial<typeof row>) => {
    const t = client.from("orals");
    return (id ? t.update({ ...r, updated_at: new Date().toISOString() }).eq("id", id) : t.insert({ ...r, preset, user_id: uid })).select("id").single();
  };
  let { data, error } = await write(row);
  if (error && ["42703", "PGRST204"].includes(error.code)) {
    // Before the languages migration: English A as it always was, the rest not yet.
    if (input.lang !== "en" || input.course.startsWith("b_")) throw new OralsNotReadyError("Oral languages aren't in the database yet");
    const { lang: _, ...before } = row;
    void _;
    ({ data, error } = await write(before));
  }
  checkOral(error);
  return data!.id as string;
}

export async function countOrals(): Promise<number> {
  const { count, error } = await (await db()).from("orals").select("id", { count: "exact", head: true });
  checkOral(error);
  return count ?? 0;
}

export async function deleteOral(id: string): Promise<void> {
  checkOral((await (await db()).from("orals").delete().eq("id", id)).error);
  await sweepPages(await requireUserId(), 0).catch((e) => console.error("oral pages sweep:", e instanceof Error ? e.message : e));
}
export async function deleteSitting(id: string): Promise<void> {
  checkOral((await (await db()).from("oral_sessions").delete().eq("id", id)).error);
}

// Pictures of their pages (migration 20270211120000): a private bucket only the server touches.

const PAGES = "oral-pages";

/** Counts one reading of photos or a PDF. Only while they have an oral left to use it for. */
export async function claimRead(): Promise<boolean> {
  const [uid, tier, left] = await Promise.all([requireUserId(), tierNow(), getOralAllowance()]);
  if (left.full.left === 0 && left.warmup.left === 0) return false;
  const { data, error } = await createAdminClient().rpc("dp_claim_oral_read", { p_user: uid, p_cap: ORAL_READS_PER_DAY[tier] });
  // Before the migration, on this computer only: reads without counting.
  if (error?.code === "PGRST202" && process.env.NODE_ENV === "development") return true;
  checkOral(error);
  return data === true;
}

/** Keeps the pages, and returns their names. [] when they can't be kept: the text is what matters. */
export async function keepPages(pages: string[]): Promise<string[]> {
  const uid = await requireUserId();
  if (!cleanPages(pages)) return [];
  const bucket = createAdminClient().storage.from(PAGES);
  const keys = await Promise.all(
    pages.map(async (p) => {
      const key = `${uid}/${crypto.randomUUID()}.jpg`;
      const { error } = await bucket.upload(key, Buffer.from(p, "base64"), { contentType: "image/jpeg" });
      if (error) console.error("oral page:", error.message);
      return error ? null : key;
    }),
  );
  return keys.every((k) => k !== null) ? keys : [];
}

/** Addresses that show the pages of these texts for a few hours, or our own picture. */
export async function pagePictures(oral: Pick<Oral, "extracts" | "preset">): Promise<string[][]> {
  const { extracts } = oral;
  const ours = presetPicture(oral);
  if (ours) return [[ours]];
  const uid = await requireUserId();
  const keys = extracts.flatMap((e) => e.pages ?? []).filter((k) => k.startsWith(`${uid}/`));
  if (!keys.length) return extracts.map(() => []);
  const { data } = await createAdminClient().storage.from(PAGES).createSignedUrls(keys, 4 * 3600);
  const url = new Map((data ?? []).flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl] as const] : [])));
  return extracts.map((e) => (e.pages ?? []).flatMap((k) => url.get(k) ?? []));
}

/** Removes a student's pages that no oral of theirs uses. The last day's are left: they may be setting one up. */
export async function sweepPages(uid: string, olderThanMs = 24 * 3600_000): Promise<void> {
  const admin = createAdminClient();
  const [files, mine] = await Promise.all([admin.storage.from(PAGES).list(uid, { limit: 1000 }), admin.from("orals").select("extracts").eq("user_id", uid)]);
  if (files.error || mine.error || !files.data) return;
  const used = new Set((mine.data as { extracts: OralInput["extracts"] }[]).flatMap((o) => o.extracts.flatMap((e) => e.pages ?? [])));
  const old = files.data.filter((f) => f.created_at && Date.now() - new Date(f.created_at).getTime() >= olderThanMs).map((f) => `${uid}/${f.name}`);
  const drop = old.filter((k) => !used.has(k));
  if (drop.length) await admin.storage.from(PAGES).remove(drop);
}

// Allowance

export type OralAllowance = Record<OralKind, { cap: number | null; left: number | null }> & { isPro: boolean; resetsAt: string };

const tierNow = async () => limitTier(await getProStatus());

export async function getOralAllowance(): Promise<OralAllowance> {
  const [uid, tier] = await Promise.all([requireUserId(), tierNow()]);
  const now = new Date();
  const month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const count = async (kind: OralKind) => {
    const cap = oralCap(tier, kind);
    if (!cap) return { cap, left: cap };
    let q = createAdminClient().from("oral_claims").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("kind", kind).eq("refunded", false);
    if (tier !== "free") q = q.gte("claimed_at", month);
    const { count: used, error } = await q;
    checkOral(error);
    return { cap, left: Math.max(0, cap - (used ?? 0)) };
  };
  const [full, warmup] = await Promise.all([count("full"), count("warmup")]);
  return { full, warmup, isPro: tier !== "free", resetsAt: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString() };
}

export async function claimOral(oralId: string, kind: OralKind): Promise<{ allowed: true; session: string } | { allowed: false; reason: "used" | "busy" | "banned" }> {
  const [uid, tier] = await Promise.all([requireUserId(), tierNow()]);
  const { data, error } = await createAdminClient().rpc("dp_claim_oral", { p_user: uid, p_oral: oralId, p_kind: kind, p_cap: oralCap(tier, kind), p_forever: tier === "free" });
  checkOral(error);
  return data;
}

// Consent to the microphone

export async function hasOralConsent(): Promise<boolean> {
  await requireUserId();
  const { data, error } = await (await db()).from("oral_consents").select("id").eq("version", CONSENT_VERSION).is("withdrawn_at", null).limit(1);
  checkOral(error);
  return !!data?.length;
}
export async function giveOralConsent(): Promise<void> {
  if (await hasOralConsent()) return;
  checkOral((await createAdminClient().from("oral_consents").insert({ user_id: await requireUserId(), version: CONSENT_VERSION })).error);
}
export async function withdrawOralConsent(): Promise<void> {
  const uid = await requireUserId();
  checkOral((await createAdminClient().from("oral_consents").update({ withdrawn_at: new Date().toISOString() }).eq("user_id", uid).is("withdrawn_at", null)).error);
}

// A sitting under way

/** No sitting may cost more than this in dollars, whatever happens. A normal full one is well under half. */
const CEILING: Record<OralKind, number> = { full: 2, warmup: 0.6 };

/** In front of every paid call: theirs, under an hour old, under the ceiling. Adds `usd` when it is. */
export async function spendOral(uid: string, session: string, usd: number, kind: OralKind | null, live = true): Promise<boolean> {
  const { data, error } = await createAdminClient().rpc("dp_spend_oral", { p_user: uid, p_session: session, p_usd: usd, p_cap: live ? CEILING[kind ?? "full"] : null, p_live: live });
  checkOral(error);
  return data === true;
}

/** The setup behind a sitting, as saved: never as the browser says. */
export async function sittingSetup(session: string): Promise<{ setup: OralSetup; kind: OralKind } | null> {
  const [s, viewer] = await Promise.all([getSitting(session), getViewer()]);
  if (!s) return null;
  const { lang, course, issue, extracts, outline } = s.oral;
  return { kind: s.kind, setup: { name: viewer.firstName || "there", lang, course, issue, extracts, outline } };
}

/** Keeps what's been said so far. Nothing changes once it has ended. */
export async function saveWords(uid: string, session: string, w: OralWords): Promise<void> {
  const row = { talk: w.talk, turns: w.turns, talk_ms: w.talkMs, longest_pause_ms: w.longestPauseMs };
  checkOral((await createAdminClient().from("oral_sessions").update(row).eq("id", session).eq("user_id", uid).eq("status", "running")).error);
}

/**
 * Ends a sitting. With too little said it isn't marked and doesn't count,
 * unless it was used (and paid for) all the same. Says what to write next, once.
 */
export async function finishSitting(uid: string, session: string): Promise<"feedback" | "notes" | null> {
  const s = await getSitting(session);
  if (!s) return null;
  const admin = createAdminClient();
  const { data: row } = await admin.from("oral_sessions").select("cost_usd").eq("id", session).eq("user_id", uid).single();
  const said = saidWords(s);
  const used = Number(row?.cost_usd ?? 0) > 0.15;
  const mark = s.kind === "full" && said >= enoughToMark(s.oral.course);
  const counts = used || said >= (s.kind === "full" ? enoughToMark(s.oral.course) : ENOUGH_WORDS);
  const { data, error } = await admin.rpc("dp_finish_oral", { p_user: uid, p_session: session, p_mark: mark, p_counts: counts });
  checkOral(error);
  if (data !== true) return null;
  return mark ? "feedback" : s.kind === "warmup" && said >= ENOUGH_WORDS ? "notes" : null;
}

/** Writes the feedback. Runs after the response, so it takes everything it needs with it. */
export async function writeFeedback(uid: string, s: SittingDetail, name: string): Promise<void> {
  const admin = createAdminClient();
  const { lang, course, issue, extracts, outline } = s.oral;
  const end = (row: Record<string, unknown>) => admin.from("oral_sessions").update({ ...row, finished_at: new Date().toISOString() }).eq("id", s.id).eq("status", "marking");
  try {
    const { report, usd } = await markOral({ name, lang, course, issue, extracts, outline }, s, s.talkMs === 0);
    check((await end({ status: "done", report })).error);
    await spendOral(uid, s.id, usd, null, false);
  } catch (e) {
    console.error("oral feedback:", e instanceof Error ? e.message : e);
    await end({ status: "failed" });
  }
}

/** Writes the two notes after a warm-up. Runs after the response. Without them the warm-up is still over and saved. */
export async function writeNotes(uid: string, s: SittingDetail, name: string): Promise<void> {
  const { lang, course, issue, extracts, outline } = s.oral;
  try {
    const { notes, usd } = await noteWarmup({ name, lang, course, issue, extracts, outline }, s);
    if (notes) check((await createAdminClient().from("oral_sessions").update({ report: notes }).eq("id", s.id).eq("user_id", uid).eq("kind", "warmup")).error);
    await spendOral(uid, s.id, usd, null, false);
  } catch (e) {
    console.error("oral notes:", e instanceof Error ? e.message : e);
  }
}

/** For the admin page: warm-ups over the last `days`, and who joined Pro after one. Null when it can't be read. */
export async function getWarmupFunnel(days: number): Promise<{ started: number; finished: number; joined: number } | null> {
  const admin = createAdminClient();
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const [sat, joins] = await Promise.all([
    admin.from("oral_sessions").select("user_id, status, started_at").eq("kind", "warmup").gte("started_at", since).order("started_at").limit(1000),
    admin.from("pro_signups").select("user_id, created_at").gte("created_at", since).limit(1000),
  ]);
  if (sat.error || joins.error) return null;
  const first = new Map<string, string>();
  for (const r of sat.data) if (!first.has(r.user_id)) first.set(r.user_id, r.started_at);
  return {
    started: sat.data.length,
    finished: sat.data.filter((r) => r.status === "done").length,
    joined: joins.data.filter((j) => (first.get(j.user_id) ?? "~") < j.created_at).length,
  };
}
