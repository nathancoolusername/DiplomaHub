// Flags rules: change the numbers here and nowhere else. The caps are also in
// the migration's leaderboard views (supabase/migrations/…_flags.sql).

export type Mode = "daily" | "all" | "hard";
/** The replayable modes, each with its own best-run board. */
export type FreeMode = Exclude<Mode, "daily">;

export const FLAGS = {
  /** Daily sprint #1. The number is days since this + 1. */
  launchDate: "2026-11-24",
  /** Flags in the sprint by tier: 7 easy, 8 medium, 5 hard. */
  dailyMix: { 1: 7, 2: 8, 3: 5 } as const,
  /** Time caps, seconds. The run ends by itself when the cap is reached. */
  capSeconds: { daily: 300, all: 900, hard: 1200 } as Record<Mode, number>,
  /** Late answers accepted after the cap (network, slow tabs), ms. */
  graceMs: 5_000,
  /**
   * Runs faster than this per flag (with at least `minFlagsForPace` named)
   * don't make the board. 1000: the fastest real runs average 1.14 s a flag
   * (2026-12-03); a script did 255 flags at 0.94 s.
   * Only from 50 flags: over a short start of easy names a fast typist does
   * beat 1 s (10 in 9.8 s, 2026-12-07), and real runs reach 1.02 s over 30.
   */
  minMsPerFlag: 1_000,
  minFlagsForPace: 50,
  /**
   * Three answers inside this window don't make the board either (nobody types
   * three names that fast)…
   */
  burstWindowMs: 900,
  /**
   * …unless the last two are short: the window shrinks to this per letter of
   * their shortest names. "UK" then "US" took 615 ms in a real 197 run
   * (2026-12-08); 120 ms a letter is a fast typist (about 100 wpm).
   */
  burstMsPerLetter: 120,
} as const;
