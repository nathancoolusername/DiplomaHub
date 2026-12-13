import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { isAdmin } from "@/app/lib/admin";

// Admin → Hub → Desk notes: how students use sticky notes (desk_notes,
// migration 20270118120000). Counts only, never what a note says: students
// are told only they see their notes. Peeled-off notes are deleted, so these
// are the notes on desks now; "made" counts only the ones still there.
// Admin accounts are left out.

const DAY = 86_400_000;

export type DeskNoteStats = {
  students: number;
  notes: number;
  /** Made by the students themselves (not Bro). */
  own: number;
  fromBro: number;
  studentsWithBroNote: number;
  fromPractice: number;
  pinned: number;
  studentsPinning: number;
  byPage: { label: string; count: number }[];
  byColour: { label: string; count: number }[];
  /** Notes per student: 1, 2–3, 4–6, 7+. */
  perStudent: { label: string; count: number }[];
  rewritten: number;
  madeInRange: number;
  studentsInRange: number;
  /** Signed-in students who have seen the news card (closed it or followed it). */
  sawNews: number;
  series: { date: string; own: number; bro: number }[];
};

type Row = { user_id: string; author: "me" | "bro"; colour: string; page: string | null; link_href: string | null; created_at: string; updated_at: string };

const PAGE_LABEL: Record<string, string> = { home: "Home", hub: "Hub", practice: "Practice" };
const COLOUR_LABEL: Record<string, string> = { yellow: "Yellow", pink: "Pink", blue: "Blue", green: "Green", orange: "Orange", lilac: "Lilac" };

export async function getDeskNoteStats(days: number): Promise<{ ok: true; data: DeskNoteStats } | { ok: false; error: string }> {
  if (!isAdmin(await getCurrentUserId())) return { ok: false, error: "Not authorized" };
  const sb = createAdminClient();

  const rows: Row[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await sb.from("desk_notes").select("user_id, author, colour, page, link_href, created_at, updated_at").order("created_at").range(i, i + 999);
    if (error) return { ok: false, error: error.message };
    rows.push(...((data ?? []) as Row[]).filter((r) => !isAdmin(r.user_id)));
    if (!data || data.length < 1000) break;
  }
  const { count: sawNews } = await sb.from("users").select("id", { count: "exact", head: true }).contains("dismissed_hints", ["news-desk-notes"]);

  const own = rows.filter((r) => r.author === "me");
  const bro = rows.filter((r) => r.author === "bro");
  const users = (list: Row[]) => new Set(list.map((r) => r.user_id)).size;
  const tally = (list: (string | null)[], labels: Record<string, string>) => {
    const m = new Map<string, number>();
    for (const k of list) if (k) m.set(labels[k] ?? k, (m.get(labels[k] ?? k) ?? 0) + 1);
    return [...m].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
  };

  const perUser = new Map<string, number>();
  for (const r of rows) perUser.set(r.user_id, (perUser.get(r.user_id) ?? 0) + 1);
  const buckets = [
    { label: "1 note", min: 1, max: 1 },
    { label: "2–3 notes", min: 2, max: 3 },
    { label: "4–6 notes", min: 4, max: 6 },
    { label: "7 or more", min: 7, max: 99 },
  ];
  const perStudent = buckets.map((b) => ({ label: b.label, count: [...perUser.values()].filter((n) => n >= b.min && n <= b.max).length }));

  const since = new Date(Date.now() - days * DAY).toISOString();
  const inRange = rows.filter((r) => r.created_at >= since);
  const series = Array.from({ length: days }, (_, i) => {
    const date = new Date(Date.now() - (days - 1 - i) * DAY).toISOString().slice(0, 10);
    const that = inRange.filter((r) => r.created_at.slice(0, 10) === date);
    return { date, own: that.filter((r) => r.author === "me").length, bro: that.filter((r) => r.author === "bro").length };
  });

  const pinned = rows.filter((r) => r.page);
  return {
    ok: true,
    data: {
      students: perUser.size,
      notes: rows.length,
      own: own.length,
      fromBro: bro.length,
      studentsWithBroNote: users(bro),
      fromPractice: rows.filter((r) => r.link_href).length,
      pinned: pinned.length,
      studentsPinning: users(pinned),
      byPage: [{ label: "In the box (every page)", count: rows.length - pinned.length }, ...tally(pinned.map((r) => r.page), PAGE_LABEL).map((p) => ({ label: `Pinned on ${p.label}`, count: p.count }))].filter((p) => p.count > 0),
      byColour: tally(rows.map((r) => r.colour), COLOUR_LABEL),
      perStudent,
      rewritten: rows.filter((r) => Date.parse(r.updated_at) - Date.parse(r.created_at) > 60_000).length,
      madeInRange: inRange.length,
      studentsInRange: users(inRange.filter((r) => r.author === "me")),
      sawNews: sawNews ?? 0,
      series,
    },
  };
}
