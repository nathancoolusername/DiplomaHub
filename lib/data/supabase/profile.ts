import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { getPublicShareUses } from "./codes";
import { getDeadlineStats, type DeadlineStats } from "./deadline";
import { getGameStreaksFor, getStreaksFor } from "./streak";

// What a profile says someone has done. Everything here is already on a public
// leaderboard, read through the same views, which leave out students who hid
// themselves. The profile page never asks for a hidden student's record, so
// "hide me from leaderboards" covers their profile too.

export type ProfileRecord = {
  /** Days in a row with practice, today or yesterday included. */
  streak: number;
  /** Days in a row of the two daily games. */
  gameStreaks: { fortyFive: number; flags: number };
  practicePoints: number;
  /** Best all-flags run. */
  flags: { correct: number; total: number; seconds: number } | null;
  fortyFive: { games: number; average: number } | null;
  deadline: DeadlineStats;
  shareUses: number;
};

const EMPTY: ProfileRecord = { streak: 0, gameStreaks: { fortyFive: 0, flags: 0 }, practicePoints: 0, flags: null, fortyFive: null, deadline: { games: 0, wins: 0, bestStreak: 0 }, shareUses: 0 };

/** One part failing (a game's tables, a migration not run) only loses its own line. */
const or = <T>(p: PromiseLike<T>, fallback: T): Promise<T> => Promise.resolve(p).catch(() => fallback);

export async function getProfileRecord(userId: string, hidden: boolean): Promise<ProfileRecord> {
  if (hidden) return EMPTY;
  const sb = createAdminClient();
  const [streaks, points, flags, fortyFive, deadline, shareUses, ffStreak, flagStreak] = await Promise.all([
    or(getStreaksFor([userId]), new Map<string, number>()),
    or(sb.from("practice_points").select("points").eq("user_id", userId).limit(1000), null),
    or(sb.from("flag_all_best").select("correct, total, seconds").eq("user_id", userId).maybeSingle(), null),
    or(sb.from("forty_five_alltime").select("games, avg_score").eq("user_id", userId).maybeSingle(), null),
    getDeadlineStats(userId),
    or(getPublicShareUses(userId), null),
    or(getGameStreaksFor([userId], "forty_five"), new Map<string, number>()),
    or(getGameStreaksFor([userId], "flags"), new Map<string, number>()),
  ]);
  return {
    streak: streaks.get(userId) ?? 0,
    gameStreaks: { fortyFive: ffStreak.get(userId) ?? 0, flags: flagStreak.get(userId) ?? 0 },
    practicePoints: ((points?.data ?? []) as { points: number }[]).reduce((n, r) => n + Number(r.points), 0),
    flags: flags?.data ? { correct: Number(flags.data.correct), total: Number(flags.data.total), seconds: Number(flags.data.seconds) } : null,
    fortyFive: fortyFive?.data ? { games: Number(fortyFive.data.games), average: Number(fortyFive.data.avg_score) } : null,
    deadline,
    shareUses: shareUses ?? 0,
  };
}
