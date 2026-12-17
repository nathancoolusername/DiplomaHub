"use client";

import Link from "next/link";
import { Flame } from "lucide-react";
import { StreakDays } from "@/components/practice/StreakCard";
import type { GameStreak, GameStreaks, StreakGame } from "@/lib/games/streaks";
import { useGameStreaks } from "@/lib/games/useGameStreaks";

// Streaks for the two daily games, drawn like the practice one.

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;
const GAME: Record<StreakGame, { name: string; href: string; did: string; start: string; keep: string }> = {
  forty_five: { name: "Forty-Five", href: "/forty-five", did: "played", start: "Play today's puzzle to start a streak.", keep: "Play today's puzzle to keep it." },
  flags: { name: "Flags", href: "/flags", did: "played", start: "Finish a run today to start a streak.", keep: "Finish a run today to keep it." },
};
const ORANGE = "text-[light-dark(#c2410c,#fdba74)]";

/** In the game, before and after playing. Shows nothing until the streak is read. */
export function GameStreakCard({ game, streak }: { game: StreakGame; streak: GameStreak }) {
  const { current, best, today } = streak;
  const g = GAME[game];
  const urgent = current > 0 && !today;
  const line = today
    ? `Today's done. Come back tomorrow to make it ${current + 1}.${best > current ? ` Best: ${days(best)}.` : ""}`
    : current > 0 ? g.keep : best > 1 ? `Your best was ${days(best)}. ${g.start}` : g.start;
  return (
    <section
      aria-label={`${g.name} streak`}
      className={`flex w-full flex-wrap items-center justify-between gap-x-lg gap-y-sm rounded-xl border px-lg py-md text-left ${urgent ? "border-[light-dark(#fdba74,#9a3412)] bg-[light-dark(#fff7ed,#2a1206)]" : "border-outline-variant bg-surface-container-lowest"}`}
    >
      <div className="min-w-44 flex-1">
        <p className="text-body-lg font-semibold text-on-surface tabular-nums">{current > 0 ? `${days(current)} in a row` : `${g.name} streak`}</p>
        <p className="text-body-md text-on-surface-variant">{line}</p>
      </div>
      <StreakDays streak={streak} did={g.did} />
    </section>
  );
}

/** Reads the streak itself; `played` changes when a game has just been saved. */
export function MyGameStreak({ game, played = null, off = false }: { game: StreakGame; played?: unknown; off?: boolean }) {
  const all = useGameStreaks(played, off);
  return all ? <GameStreakCard game={game} streak={all[game]} /> : null;
}

/** Before a game starts, one line, and only with a streak to lose. */
export function MyGameStreakLine({ game, off = false }: { game: StreakGame; off?: boolean }) {
  const streak = useGameStreaks(null, off)?.[game];
  if (!streak || streak.current < 1) return null;
  return (
    <p className="text-center text-body-md text-on-surface">
      <Flame size={16} className={`mr-xs inline -mt-0.5 fill-current ${ORANGE}`} aria-hidden="true" />
      <span className="font-semibold tabular-nums">{days(streak.current)} in a row.</span> {streak.today ? "Today already counts." : GAME[game].keep}
    </p>
  );
}

/** On the Games page, inside a game's card: the week and the flame. */
export function GameStreakStrip({ game, streak }: { game: StreakGame; streak: GameStreak }) {
  return (
    <span className="flex flex-col gap-xs pt-xs">
      <span className="text-label-md text-on-surface-variant">{streak.today ? "Today's done." : streak.current > 0 ? GAME[game].keep : GAME[game].start}</span>
      <StreakDays streak={streak} did={GAME[game].did} />
    </span>
  );
}
export function MyGameStreakStrip({ game }: { game: StreakGame }) {
  const all = useGameStreaks();
  return all ? <GameStreakStrip game={game} streak={all[game]} /> : null;
}

/** On Home, under the practice streak: only the games with a streak going. */
export function GameStreakLinks({ streaks }: { streaks: GameStreaks }) {
  const going = (["forty_five", "flags"] as const).filter((g) => streaks[g].current > 0);
  if (!going.length) return null;
  return (
    <ul className="flex flex-wrap gap-sm" aria-label="Game streaks">
      {going.map((g) => (
        <li key={g}>
          <Link href={GAME[g].href} prefetch={false} className="inline-flex items-center gap-xs rounded-lg border border-outline-variant bg-surface-container-lowest px-md py-xs text-label-lg text-on-surface hover:border-on-surface-variant">
            <span className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${ORANGE}`}><Flame size={15} className="fill-current" aria-hidden="true" />{streaks[g].current}</span>
            <span className="font-semibold">{GAME[g].name}</span>
            <span className="text-on-surface-variant">{streaks[g].today ? "done today" : "still to play today"}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
