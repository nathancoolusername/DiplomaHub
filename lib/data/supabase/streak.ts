import "server-only";

import { cache } from "react";
import { headers } from "next/headers";
import { createAdminClient } from "@/app/lib/supabase/admin";
import { check, db, requireUserId, rpc } from "./client";
import { getUserSubjects } from "./viewer";
import { getSubjectsWithQuestions } from "./practice";
import { getStrengthMap } from "./strength";
import { onlySubtopics, practisedOnPurpose } from "@/lib/practice/fair-set";
import { streakSubjectFor } from "@/lib/practice/streak-subject";
import { toGameStreaks, type GameStreaks, type StreakGame } from "@/lib/games/streaks";
import { classTopics } from "@/lib/catalog";
import type { StrengthMap, UserSubject } from "@/lib/data/types";

// Practice streaks (migration 20270113120000): days in a row with at least one
// practice question answered. Games don't count here: Forty-Five and Flags keep
// their own, below. The database trigger on
// attempt_answers does the counting; these only read it.

export type PracticeStreak = {
  /** Days in a row, today or yesterday included; 0 once a day is missed. */
  current: number;
  best: number;
  /** Practised today already (the streak is safe until their midnight). */
  today: boolean;
  /**
   * This week, Monday to Sunday in their time zone: which days had practice.
   * Null before migration 20270117120000 runs.
   */
  week: boolean[] | null;
  /** Today's place in `week` (0 = Monday); null with `week`. */
  todayIndex: number | null;
  /** Today's streak-set subject (short name); it rotates daily. Null for the old pick. */
  subject?: string | null;
  /** That subject's topics, for "Pick a topic"; `covered` once they've practised it. */
  topics?: StreakTopic[];
};

export type StreakTopic = { code: string; name: string; covered: boolean };

/**
 * The strength map with only what they've really practised, for the streak set
 * (see practisedOnPurpose). The whole map if the sets can't be read.
 */
export const getPractisedMap = cache(async (us: UserSubject): Promise<StrengthMap | null> => {
  const map = await getStrengthMap(us.subject.id);
  if (!map) return null;
  try {
    const { data, error } = await (await db())
      .from("practice_activity")
      .select("subtopic, attempts(practice_sets(title))")
      .eq("user_id", await requireUserId())
      .eq("subject", us.subject.id)
      .order("created_at", { ascending: false })
      .limit(1000);
    check(error);
    const rows = (data ?? []) as unknown as { subtopic: string; attempts: { practice_sets: { title: string } | null } | null }[];
    return onlySubtopics(map, practisedOnPurpose(rows.map((r) => ({ subtopic: r.subtopic, setTitle: r.attempts?.practice_sets?.title ?? null })), us.subject.shortName));
  } catch {
    return map;
  }
});

/** Today's subject's topics (its strength map is already loaded for Home and Practice). */
async function streakTopics(us: UserSubject | null): Promise<StreakTopic[]> {
  const map = us && (await getStrengthMap(us.subject.id));
  if (!map) return [];
  const practised = new Set((await getPractisedMap(us))?.topics.filter((t) => t.subtopics.some((s) => s.answeredCount > 0)).map((t) => t.code));
  const taught = new Set(classTopics(us.subject.id).map((t) => t.code));
  return map.topics.filter((t) => taught.has(t.code)).map((t) => ({ code: t.code, name: t.name, covered: practised.has(t.code) }));
}

/** The signed-in student's streak; null before the migration runs. */
export const getMyStreak = cache(async (): Promise<PracticeStreak | null> => {
  try {
    const [r, subject] = await Promise.all([
      rpc<{ current: number; best: number; today: boolean; week?: unknown; today_index?: unknown } | null>("my_practice_streak"),
      getStreakSubject().catch(() => null),
    ]);
    if (!r) return null;
    const topics = r.today ? [] : await streakTopics(subject).catch(() => []);
    const week = Array.isArray(r.week) && r.week.length === 7 ? r.week.map((d) => d === true) : null;
    const todayIndex = week && typeof r.today_index === "number" && r.today_index >= 0 && r.today_index <= 6 ? r.today_index : null;
    return { current: Number(r.current) || 0, best: Number(r.best) || 0, today: !!r.today, week: todayIndex === null ? null : week, todayIndex, subject: subject?.subject.shortName ?? null, topics };
  } catch {
    return null;
  }
});

/** The student's date ("YYYY-MM-DD") from the time zone Vercel reports; UTC otherwise. */
async function studentDate(): Promise<string> {
  const utc = new Date().toISOString().slice(0, 10);
  try {
    const tz = (await headers()).get("x-vercel-ip-timezone");
    return tz ? new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date()) : utc;
  } catch {
    return utc;
  }
}

/**
 * Today's subject for the streak set: rotates daily through the student's
 * own non-language subjects (lib/practice/streak-subject.ts). Null when none
 * qualifies, and the set falls back to its old pick.
 */
export const getStreakSubject = cache(async (): Promise<UserSubject | null> => {
  const [subjects, withQuestions, date] = await Promise.all([
    getUserSubjects(),
    getSubjectsWithQuestions().catch(() => null),
    studentDate(),
  ]);
  return streakSubjectFor(subjects, withQuestions, date);
});

/**
 * Days end at the student's own midnight: Vercel says which time zone the
 * request came from. Called where practice starts; never blocks the page.
 */
export async function syncStreakTimeZone(): Promise<void> {
  try {
    const tz = (await headers()).get("x-vercel-ip-timezone");
    if (tz) await rpc("set_my_practice_tz", { p_tz: tz });
  } catch {
    // Not deployed on Vercel, or before the migration: UTC days.
  }
}

/** The signed-in student's game streaks, for the server; null before the migration. The games read theirs in the browser (lib/games/useGameStreaks.ts). */
export async function getMyGameStreaks(): Promise<GameStreaks | null> {
  try {
    return toGameStreaks(await rpc("my_game_streaks"));
  } catch {
    return null;
  }
}

/** Live game streaks for a leaderboard page, like getStreaksFor. */
export async function getGameStreaksFor(ids: (string | null | undefined)[], game: StreakGame): Promise<Map<string, number>> {
  const list = [...new Set(ids.filter((x): x is string => !!x))];
  if (!list.length) return new Map();
  const { data, error } = await createAdminClient().rpc("game_streaks_for", { p_ids: list, p_game: game });
  if (error || !data) return new Map();
  return new Map((data as { user_id: string; streak: number }[]).map((r) => [r.user_id, Number(r.streak)]));
}

/**
 * Live streaks (1 day or more) for students already on a public leaderboard
 * page; students who hid themselves are left out by the database. The ids
 * come from the board itself, so the service role reads nothing new.
 */
export async function getStreaksFor(ids: (string | null | undefined)[]): Promise<Map<string, number>> {
  const list = [...new Set(ids.filter((x): x is string => !!x))];
  if (!list.length) return new Map();
  const { data, error } = await createAdminClient().rpc("practice_streaks_for", { p_ids: list });
  if (error || !data) return new Map();
  return new Map((data as { user_id: string; streak: number }[]).map((r) => [r.user_id, Number(r.streak)]));
}
