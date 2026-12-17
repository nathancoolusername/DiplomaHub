// Forty-Five and Flags streaks (migration 20270202120000). Days are UTC, like
// the puzzle and the sprint. Deadline has none. Plain, for server and browser.

export type StreakGame = "forty_five" | "flags";

export type GameStreak = {
  /** Days in a row, today or yesterday included; 0 once a day is missed. */
  current: number;
  best: number;
  /** Today's done already. */
  today: boolean;
  /** This week, Monday to Sunday. */
  week: boolean[];
  /** Today's place in `week` (0 = Monday). */
  todayIndex: number;
};
export type GameStreaks = Record<StreakGame, GameStreak>;

function one(x: unknown): GameStreak | null {
  const r = x as { current?: unknown; best?: unknown; today?: unknown; week?: unknown; today_index?: unknown } | null;
  if (!r || !Array.isArray(r.week) || r.week.length !== 7) return null;
  return { current: Number(r.current) || 0, best: Number(r.best) || 0, today: r.today === true, week: r.week.map((d) => d === true), todayIndex: Number(r.today_index) || 0 };
}

/** What my_game_streaks() returns, checked. */
export function toGameStreaks(data: unknown): GameStreaks | null {
  const d = data as Record<string, unknown> | null;
  const forty_five = one(d?.forty_five);
  const flags = one(d?.flags);
  return forty_five && flags ? { forty_five, flags } : null;
}
