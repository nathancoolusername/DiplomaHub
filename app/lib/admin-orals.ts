import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { isAdmin } from "@/app/lib/admin";

// Admin → Orals & voice: mock orals, sets marked from photos, and talking to
// Bro. Counts, minutes and costs only: what students said, their texts and
// their feedback are never read here.

const DAY = 86_400_000;
const HOUR = 3_600_000;

type Day = { date: string; count: number };
export type OralAdminStats = {
  orals: { full: number; warmups: number; students: number; done: number; failed: number; stuck: number; cost: number; perFull: number; perWarmup: number; talkSeconds: number; byLanguage: { label: string; value: number }[] };
  photos: { sets: number; pages: number; students: number; failed: number; stuck: number; cost: number; perSet: number };
  voice: { calls: number; students: number; minutes: number; cost: number; perMinute: number };
  /** All three together since the 1st of the month (UTC). */
  costMonth: number;
  series: { full: Day[]; warmups: Day[]; photos: Day[]; calls: Day[] };
};

type Sitting = { user_id: string; kind: "full" | "warmup"; status: string; cost_usd: number | string; started_at: string; marking_at: string | null; talk_ms: number | null; orals: { lang: string | null; course: string } | null };
type Photo = { user_id: string; pages: number; usd: number | string | null; refunded: boolean; created_at: string };
type Call = { user_id: string; started_at: string; last_at: string; usd: number | string };

const LANG: Record<string, string> = { en: "English", fr: "French", es: "Spanish", de: "German" };
const sum = <T>(list: T[], f: (x: T) => number) => list.reduce((n, x) => n + f(x), 0);
const people = (list: { user_id: string }[]) => new Set(list.map((x) => x.user_id)).size;

export async function getOralAdminStats(range: number): Promise<{ ok: true; data: OralAdminStats } | { ok: false; error: string }> {
  if (!isAdmin(await getCurrentUserId())) return { ok: false, error: "Not authorized" };
  const sb = createAdminClient();
  const now = Date.now();
  const month = new Date(new Date(now).toISOString().slice(0, 7) + "-01T00:00:00Z").toISOString();
  const today = new Date(now).toISOString().slice(0, 10);
  const since = new Date(Date.parse(`${today}T00:00:00Z`) - (range - 1) * DAY).toISOString();
  const from = since < month ? since : month;

  /** Every row since `from`, 1,000 at a time. */
  async function rows<T>(table: string, select: string, at: string): Promise<T[]> {
    const out: T[] = [];
    for (let i = 0; ; i += 1000) {
      const { data, error } = await sb.from(table).select(select).gte(at, from).order(at).order("id").range(i, i + 999);
      if (error) throw new Error(error.message);
      out.push(...((data ?? []) as T[]));
      if (!data || data.length < 1000) return out;
    }
  }

  try {
    const [allSat, allPhotos, allCalls] = await Promise.all([
      rows<Sitting>("oral_sessions", "user_id, kind, status, cost_usd, started_at, marking_at, talk_ms, orals(lang, course)", "started_at"),
      rows<Photo>("photo_marks", "user_id, pages, usd, refunded, created_at", "created_at"),
      rows<Call>("bro_voice_calls", "user_id, started_at, last_at, usd", "started_at"),
    ]);
    const sat = allSat.filter((s) => s.started_at >= since);
    const photos = allPhotos.filter((p) => p.created_at >= since);
    const calls = allCalls.filter((c) => c.started_at >= since);
    const full = sat.filter((s) => s.kind === "full");
    const warmups = sat.filter((s) => s.kind === "warmup");
    const cost = (l: Sitting[]) => sum(l, (s) => Number(s.cost_usd));
    const usd = (l: { usd: number | string | null }[]) => sum(l, (x) => Number(x.usd ?? 0));
    const kept = photos.filter((p) => !p.refunded);
    const minutes = sum(calls, (c) => Math.max(0, Date.parse(c.last_at) - Date.parse(c.started_at))) / 60_000;

    const langs = new Map<string, number>();
    for (const s of sat) {
      const label = s.orals ? `${LANG[s.orals.lang ?? "en"] ?? s.orals.lang} ${s.orals.course.startsWith("b_") ? "B" : "A"}` : "Deleted";
      langs.set(label, (langs.get(label) ?? 0) + 1);
    }
    const dates = Array.from({ length: range }, (_, i) => new Date(Date.parse(since) + i * DAY).toISOString().slice(0, 10));
    const perDay = (times: string[]): Day[] => {
      const n = new Map<string, number>();
      for (const t of times) n.set(t.slice(0, 10), (n.get(t.slice(0, 10)) ?? 0) + 1);
      return dates.map((date) => ({ date, count: n.get(date) ?? 0 }));
    };

    return {
      ok: true,
      data: {
        orals: {
          full: full.length,
          warmups: warmups.length,
          students: people(sat),
          done: full.filter((s) => s.status === "done").length,
          failed: sat.filter((s) => s.status === "failed").length,
          stuck: sat.filter((s) => s.status === "marking" && s.marking_at !== null && now - Date.parse(s.marking_at) > HOUR).length,
          cost: cost(sat),
          perFull: full.length ? cost(full) / full.length : 0,
          perWarmup: warmups.length ? cost(warmups) / warmups.length : 0,
          talkSeconds: full.length ? sum(full, (s) => s.talk_ms ?? 0) / full.length / 1000 : 0,
          byLanguage: [...langs].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
        },
        photos: {
          sets: kept.length,
          pages: sum(kept, (p) => p.pages),
          students: people(kept),
          failed: photos.length - kept.length,
          stuck: kept.filter((p) => p.usd === null && now - Date.parse(p.created_at) > HOUR).length,
          cost: usd(photos),
          perSet: kept.length ? usd(photos) / kept.length : 0,
        },
        voice: { calls: calls.length, students: people(calls), minutes, cost: usd(calls), perMinute: minutes ? usd(calls) / minutes : 0 },
        costMonth: cost(allSat.filter((s) => s.started_at >= month)) + usd(allPhotos.filter((p) => p.created_at >= month)) + usd(allCalls.filter((c) => c.started_at >= month)),
        series: {
          full: perDay(full.map((s) => s.started_at)),
          warmups: perDay(warmups.map((s) => s.started_at)),
          photos: perDay(kept.map((p) => p.created_at)),
          calls: perDay(calls.map((c) => c.started_at)),
        },
      },
    };
  } catch (e) {
    console.error("admin orals", e);
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't read the numbers" };
  }
}
