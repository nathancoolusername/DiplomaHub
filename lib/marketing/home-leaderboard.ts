import "server-only";

import { unstable_cache } from "next/cache";
import { createPublicClient } from "@/app/lib/supabase/public";
import { getStreaksFor } from "@/lib/data/supabase/streak";
import { getAmbassadorIds } from "@/lib/ambassadors";
import { getAllTimeBoard } from "@/lib/forty-five/server";
import { getBestBoard } from "@/lib/flags/server";
import { formatTime } from "@/lib/flags/engine";
import { proBadgeIds } from "@/lib/pro-badges";

/** One row on a homepage board, already formatted (the switcher is a client component). */
export type HomeBoardRow = {
  rank: number;
  name: string;
  avatarUrl: string | null;
  userId?: string;
  value: string;
  sub?: string;
  isPro: boolean;
  isAmbassador: boolean;
  streak?: number;
};

export type HomeBoard = {
  id: "practice" | "forty-five" | "flags" | "deadline";
  label: string;
  /** Shown in the board's header, e.g. "Practice · this week". */
  title: string;
  note: string;
  href: string;
  rows: HomeBoardRow[];
};

type PracticeRow = { rank: number; user_id?: string; display_name: string | null; avatar_url: string | null; points: number; is_pro?: boolean };

// Practice: the public `leaderboard` RPC, read as a signed-out visitor. Early in
// the week the board is nearly empty, so it falls back to all time.
async function practiceBoard(): Promise<HomeBoard> {
  const sb = createPublicClient();
  const read = async (period: "week" | "all") => {
    const { data, error } = await sb.rpc("leaderboard", { p_period: period, p_limit: 5, p_offset: 0 });
    if (error) throw new Error(error.message);
    return ((data as { rows?: PracticeRow[] } | null)?.rows ?? []) as PracticeRow[];
  };
  let period: "week" | "all" = "week";
  let rows = await read("week");
  if (rows.length < 3) {
    period = "all";
    rows = await read("all");
  }
  const [amb, streaks] = await Promise.all([getAmbassadorIds(), getStreaksFor(rows.map((r) => r.user_id))]);
  return {
    id: "practice",
    label: "Practice",
    title: period === "week" ? "Practice · this week" : "Practice · all time",
    note: period === "week" ? "Resets Monday" : "Points from marked sets",
    href: period === "week" ? "/leaderboard" : "/leaderboard?period=all",
    rows: rows.map((x) => ({
      rank: x.rank,
      name: x.display_name ?? "Student",
      avatarUrl: x.avatar_url ?? null,
      userId: x.user_id,
      value: `${x.points.toLocaleString("en-GB")} pts`,
      isPro: !!x.is_pro,
      isAmbassador: !!x.user_id && amb.has(x.user_id),
      streak: x.user_id ? streaks.get(x.user_id) : undefined,
    })),
  };
}

// The games use their all-time boards: the page is cached for an hour, so a
// "today" board would be yesterday's for a while after midnight.
async function fortyFiveBoard(): Promise<HomeBoard> {
  const { rows } = await getAllTimeBoard(5, 0, null);
  return {
    id: "forty-five",
    label: "Forty-Five",
    title: "Forty-Five · all time",
    note: "Daily puzzles, played on their day",
    href: "/leaderboard?period=forty-five-all",
    rows: rows.map((r) => ({
      rank: r.rank,
      name: r.name,
      avatarUrl: r.avatarUrl ?? null,
      value: `${r.total.toLocaleString("en-GB")} pts`,
      sub: `${r.games} ${r.games === 1 ? "game" : "games"}`,
      isPro: !!r.isPro,
      isAmbassador: !!r.isAmbassador,
      streak: r.streak,
    })),
  };
}

async function flagsBoard(): Promise<HomeBoard> {
  const { rows } = await getBestBoard("all", 5, 0, null);
  return {
    id: "flags",
    label: "Flags",
    title: "Flags · best all-flags run",
    note: "Most flags, then fastest",
    href: "/leaderboard?period=flags-all",
    rows: rows.map((r) => ({
      rank: r.rank,
      name: r.name,
      avatarUrl: r.avatarUrl ?? null,
      value: `${r.correct}/${r.total}`,
      sub: formatTime(r.seconds),
      isPro: !!r.isPro,
      isAmbassador: !!r.isAmbassador,
      streak: r.streak,
    })),
  };
}

type DeadlineRow = { rank: number; user_id: string; display_name: string | null; avatar_url: string | null; wins: number; games: number };

// Deadline: most wins, read as a signed-out visitor like practice (guests and
// hidden students are left out by the RPC); this week, or all time early on.
async function deadlineBoard(): Promise<HomeBoard> {
  const sb = createPublicClient();
  const read = async (period: "week" | "all") => {
    const { data, error } = await sb.rpc("deadline_leaderboard", { p_period: period, p_limit: 5, p_offset: 0 });
    if (error) throw new Error(error.message);
    return (data ?? []) as DeadlineRow[];
  };
  let period: "week" | "all" = "week";
  let rows = await read("week");
  if (rows.length < 3) {
    period = "all";
    rows = await read("all");
  }
  const ids = rows.map((r) => r.user_id);
  const [pro, amb, streaks] = await Promise.all([proBadgeIds(ids), getAmbassadorIds(), getStreaksFor(ids)]);
  return {
    id: "deadline",
    label: "Deadline",
    title: period === "week" ? "Deadline · this week" : "Deadline · all time",
    note: period === "week" ? "Most wins · resets Monday" : "Most wins",
    href: period === "week" ? "/leaderboard?period=deadline" : "/leaderboard?period=deadline-all",
    rows: rows.map((r) => {
      const wins = Number(r.wins);
      const games = Number(r.games);
      return {
        rank: Number(r.rank),
        name: r.display_name ?? "Student",
        avatarUrl: r.avatar_url,
        userId: r.user_id,
        value: `${wins} ${wins === 1 ? "win" : "wins"}`,
        sub: `${games} ${games === 1 ? "game" : "games"}`,
        isPro: pro.has(r.user_id),
        isAmbassador: amb.has(r.user_id),
        streak: streaks.get(r.user_id),
      };
    }),
  };
}

// Cached for an hour across all visitors, like the stat line, so the homepage
// stays static. Students who hid themselves are left out by the database. A
// board that fails or is empty is dropped; the others still show.
const load = unstable_cache(
  async (): Promise<HomeBoard[]> => {
    const boards = await Promise.all([practiceBoard(), fortyFiveBoard(), flagsBoard(), deadlineBoard()].map((p) => p.catch(() => null)));
    return boards.filter((b): b is HomeBoard => !!b && b.rows.length > 0);
  },
  ["homepage-leaderboards-v2"],
  { revalidate: 3600 },
);

export async function getHomeLeaderboards(): Promise<HomeBoard[]> {
  return load().catch(() => []);
}
