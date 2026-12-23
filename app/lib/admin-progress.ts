import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { isAdmin } from "@/app/lib/admin";

// Admin → Progress: is each part of the site growing? Every metric is counted
// in rolling 7-day weeks (week 0 = the last 7 days), 8 weeks back, so the page
// can say "up 20% on last week" and draw the trend. Admins and Deadline
// guests are left out of student counts.

export const WEEKS = 8;
const DAY = 86_400_000;

export type ProgressMetric = {
  key: string;
  label: string;
  /** What one unit is, for the hint ("students", "games"). */
  unit: string;
  href: string;
  /** Oldest first; the last value is this week. */
  weeks: number[];
  /** Shown as a percentage (retention). */
  percent?: boolean;
  /** Missing table: shown greyed out. */
  missing?: boolean;
};

export type ProgressSection = { title: string; metrics: ProgressMetric[] };

/** One over-time chart: a count per day for each series, oldest first. */
export type ProgressChart = {
  key: string;
  title: string;
  description: string;
  href: string;
  series: { key: string; label: string; data: { date: string; count: number }[] }[];
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export async function getProgressStats(range = 30): Promise<Result<{ sections: ProgressSection[]; charts: ProgressChart[]; range: number }>> {
  if (!isAdmin(await getCurrentUserId())) return { ok: false, error: "Not authorized" };
  const sb = createAdminClient();
  const now = Date.now();
  // Enough for the 8 weekly cards and for the chart's range (up to 90 days).
  const sinceIso = new Date(now - Math.max(WEEKS * 7, range) * DAY).toISOString();
  const missing = new Set<string>();

  /** Every row since the start of the window (the API returns 1,000 at a time). */
  async function rows<T>(table: string, select: string, tsCol: string, filter?: (q: any) => any): Promise<T[]> { // eslint-disable-line @typescript-eslint/no-explicit-any
    const out: T[] = [];
    for (let from = 0; ; from += 1000) {
      let q = sb.from(table).select(select).gte(tsCol, tsCol === "day" ? sinceIso.slice(0, 10) : sinceIso);
      if (filter) q = filter(q);
      const { data, error } = await q.order(tsCol).range(from, from + 999);
      if (error) {
        missing.add(table);
        return out;
      }
      out.push(...((data ?? []) as T[]));
      if (!data || data.length < 1000) return out;
    }
  }

  type Row = Record<string, string | null>;
  const [users, days, attempts, reviews, bro, ff, ffGuests, dlGames, hub, pro, feedback, sets, orals, photos, calls] = await Promise.all([
    rows<Row & { is_guest: boolean | null }>("users", "id, created_at, is_guest", "created_at"),
    rows<Row>("user_activity_days", "user_id, day", "day"),
    rows<Row>("attempts", "user_id, finished_at", "finished_at"),
    rows<Row>("review_drafts", "user_id, finished_at", "finished_at", (q) => q.eq("status", "done")),
    rows<Row>("bro_messages", "user_id, created_at", "created_at"),
    rows<Row>("forty_five_plays", "user_id, finished_at", "finished_at"),
    rows<Row>("forty_five_guest_finishes", "created_at", "created_at"),
    rows<Row>("dl_games", "started_at", "started_at"),
    rows<Row>("hub_items", "owner_id, created_at", "created_at"),
    rows<Row>("pro_signups", "user_id, created_at", "created_at"),
    rows<Row>("feedback", "user_id, created_at", "created_at"),
    rows<Row>("practice_sets", "owner_id, created_at", "created_at"),
    rows<Row>("oral_sessions", "user_id, kind, started_at", "started_at"),
    rows<Row>("photo_marks", "user_id, created_at", "created_at", (q) => q.eq("refunded", false)),
    rows<Row>("bro_voice_calls", "user_id, started_at", "started_at"),
  ]);

  // Guests from before the window can still appear in activity; check them too.
  const guestIds = new Set(users.filter((u) => u.is_guest).map((u) => u.id as string));
  const { data: olderGuests } = await sb.from("users").select("id").eq("is_guest", true).lt("created_at", sinceIso).limit(10000);
  for (const g of olderGuests ?? []) guestIds.add(g.id as string);
  const real = (id: string | null | undefined): id is string => !!id && !isAdmin(id) && !guestIds.has(id);

  /** Week index for a timestamp: 0 = the last 7 days … WEEKS-1; -1 = outside. */
  const weekOf = (at: string | null) => {
    if (!at) return -1;
    const t = Date.parse(at.length === 10 ? `${at}T12:00:00Z` : at);
    const w = Math.floor((now - t) / (7 * DAY));
    return w >= 0 && w < WEEKS ? w : -1;
  };
  const oldestFirst = (perWeek: number[]) => [...perWeek].reverse();

  /** Rows per week. */
  function countBy(list: Row[], tsCol: string, userCol?: string): number[] {
    const out = Array<number>(WEEKS).fill(0);
    for (const r of list) {
      if (userCol && !real(r[userCol])) continue;
      const w = weekOf(r[tsCol]);
      if (w >= 0) out[w]++;
    }
    return oldestFirst(out);
  }
  /** Different students per week. */
  function peopleBy(list: Row[], tsCol: string, userCol: string): Set<string>[] {
    const out = Array.from({ length: WEEKS }, () => new Set<string>());
    for (const r of list) {
      const id = r[userCol];
      if (!real(id)) continue;
      const w = weekOf(r[tsCol]);
      if (w >= 0) out[w].add(id);
    }
    return out; // newest first
  }
  const sizes = (sets_: Set<string>[]) => oldestFirst(sets_.map((s) => s.size));

  const active = peopleBy(days, "day", "user_id");
  // Of the students active the week before, the share active again this week.
  // (The oldest week has no week before it, so this line is one week shorter.)
  const kept = oldestFirst(
    active.slice(0, WEEKS - 1).map((s, w) => (active[w + 1].size ? Math.round(([...active[w + 1]].filter((u) => s.has(u)).length / active[w + 1].size) * 100) : 0)),
  );
  const guestGames = countBy(ffGuests, "created_at");
  const ffGames = countBy(ff, "finished_at", "user_id").map((n, i) => n + guestGames[i]);

  const m = (key: string, label: string, unit: string, href: string, weeks: number[], tables: string[], extra: Partial<ProgressMetric> = {}): ProgressMetric => ({
    key,
    label,
    unit,
    href,
    weeks,
    missing: tables.some((t) => missing.has(t)),
    ...extra,
  });

  const sections: ProgressSection[] = [
    {
      title: "Students",
      metrics: [
        m("signups", "New sign-ups", "students", "/admin", countBy(users.filter((u) => !u.is_guest) as Row[], "created_at", "id"), ["users"]),
        m("active", "Active students", "students", "/admin", sizes(active), ["user_activity_days"]),
        m("kept", "Came back from last week", "of last week's active", "/admin", kept, ["user_activity_days"], { percent: true }),
        m("pro", "Pro sign-ups", "students", "/admin/signups", countBy(pro, "created_at", "user_id"), ["pro_signups"]),
      ],
    },
    {
      title: "Studying",
      metrics: [
        m("sets", "Practice sets built", "sets", "/admin/practice", countBy(sets, "created_at", "owner_id"), ["practice_sets"]),
        m("finished", "Practice sets finished", "sets", "/admin/practice", countBy(attempts, "finished_at", "user_id"), ["attempts"]),
        m("reviews", "Coursework reviews", "reviews", "/admin/reviews", countBy(reviews, "finished_at", "user_id"), ["review_drafts"]),
        m("orals", "Mock orals, warm-ups included", "orals", "/admin/orals", countBy(orals, "started_at", "user_id"), ["oral_sessions"]),
        m("photos", "Sets marked from photos", "sets", "/admin/orals", countBy(photos, "created_at", "user_id"), ["photo_marks"]),
        m("voice", "Students talking to Bro out loud", "students", "/admin/orals", sizes(peopleBy(calls, "started_at", "user_id")), ["bro_voice_calls"]),
        m("bro", "Students talking to Bro", "students", "/admin/bro", sizes(peopleBy(bro, "created_at", "user_id")), ["bro_messages"]),
        m("hub", "Students using the Hub", "students", "/admin/hub", sizes(peopleBy(hub, "created_at", "owner_id")), ["hub_items"]),
      ],
    },
    {
      title: "Games",
      metrics: [
        m("ff", "Forty-Five games", "games, guests included", "/admin/forty-five", ffGames, ["forty_five_plays"]),
        m("ffPlayers", "Forty-Five players", "signed-in students", "/admin/forty-five", sizes(peopleBy(ff, "finished_at", "user_id")), ["forty_five_plays"]),
        m("dl", "Deadline games", "games", "/admin/deadline", countBy(dlGames, "started_at"), ["dl_games"]),
      ],
    },
    {
      title: "Hearing from students",
      metrics: [m("feedback", "Feedback messages", "messages", "/admin/feedback", countBy(feedback, "created_at"), ["feedback"])],
    },
  ];

  // ── Daily series for the charts: the last `range` UTC days, today included.
  const today = new Date(now).toISOString().slice(0, 10);
  const dates = Array.from({ length: range }, (_, i) => new Date(Date.parse(`${today}T00:00:00Z`) - (range - 1 - i) * DAY).toISOString().slice(0, 10));
  const dateIndex = new Map(dates.map((d, i) => [d, i]));
  /** Rows per day (only real students when userCol is given). */
  const perDay = (list: Row[], tsCol: string, userCol?: string) => {
    const out = Array<number>(range).fill(0);
    for (const r of list) {
      if (userCol && !real(r[userCol])) continue;
      const i = dateIndex.get((r[tsCol] ?? "").slice(0, 10));
      if (i !== undefined) out[i]++;
    }
    return out;
  };
  /** Different students per day. */
  const peoplePerDay = (list: Row[], tsCol: string, userCol: string) => {
    const out = Array.from({ length: range }, () => new Set<string>());
    for (const r of list) {
      const id = r[userCol];
      if (!real(id)) continue;
      const i = dateIndex.get((r[tsCol] ?? "").slice(0, 10));
      if (i !== undefined) out[i].add(id);
    }
    return out.map((x) => x.size);
  };
  const line = (key: string, label: string, counts: number[]) => ({ key, label, data: dates.map((date, i) => ({ date, count: counts[i] })) });
  const guestPerDay = perDay(ffGuests, "created_at");

  const charts: ProgressChart[] = [
    {
      key: "students",
      title: "Students",
      description: "Students active each day, new sign-ups, and Pro sign-ups.",
      href: "/admin",
      series: [
        line("active", "Active", peoplePerDay(days, "day", "user_id")),
        line("signups", "New sign-ups", perDay(users.filter((u) => !u.is_guest) as Row[], "created_at", "id")),
        line("pro", "Pro sign-ups", perDay(pro, "created_at", "user_id")),
      ],
    },
    {
      key: "practice",
      title: "Practice, reviews and orals",
      description: "Practice sets built and finished, coursework reviews done and mock orals sat, each day.",
      href: "/admin/practice",
      series: [
        line("sets", "Sets built", perDay(sets, "created_at", "owner_id")),
        line("finished", "Sets finished", perDay(attempts, "finished_at", "user_id")),
        line("reviews", "Reviews", perDay(reviews, "finished_at", "user_id")),
        line("orals", "Mock orals", perDay(orals, "started_at", "user_id")),
      ],
    },
    {
      key: "tools",
      title: "Bro and the Hub",
      description: "Different students who talked to Bro, or added to the Hub, each day.",
      href: "/admin/bro",
      series: [line("bro", "Talked to Bro", peoplePerDay(bro, "created_at", "user_id")), line("hub", "Used the Hub", peoplePerDay(hub, "created_at", "owner_id"))],
    },
    {
      key: "games",
      title: "Games",
      description: "Forty-Five games finished (guests included) and Deadline games started, each day.",
      href: "/admin/forty-five",
      series: [line("ff", "Forty-Five", perDay(ff, "finished_at", "user_id").map((n, i) => n + guestPerDay[i])), line("dl", "Deadline", perDay(dlGames, "started_at"))],
    },
  ];

  return { ok: true, data: { sections, charts, range } };
}
