import type { ReactNode } from "react";
import Link from "next/link";
import { Flag, Flame, Timer, Users } from "lucide-react";
import { getHomeLeaderboards } from "@/lib/marketing/home-leaderboard";
import { FortyFiveMark } from "@/components/forty-five/FortyFiveMark";
import { StreakWeek } from "@/components/home/marked/StreakWeek";
import { LeaderboardTabs } from "./LeaderboardTabs";
import { h2, press } from "./sections";

// Why come back tomorrow, in one section: the streak, the daily games and
// Squads as a plain ruled list, and the real leaderboards beside them (read
// signed out and cached hourly; the board column is left out when none can be read).

const GAMES: { icon: ReactNode; name: string; body: string; href: string }[] = [
  { icon: <FortyFiveMark />, name: "Forty-Five", body: "Today's puzzle: 16 IB words hide 4 groups of 4.", href: "/forty-five" },
  { icon: <Flag size={15} aria-hidden="true" />, name: "Flags", body: "20 flags a day, the same for everyone. Or all 197 against the clock.", href: "/flags" },
  { icon: <Timer size={15} aria-hidden="true" />, name: "Deadline", body: "The IB party game: name an answer before your time runs out.", href: "/play/deadline" },
  { icon: <Users size={15} aria-hidden="true" />, name: "Squads", body: "One code and your friends are in: a weekly board, never grades.", href: "/squads" },
];

export async function LeaderboardSection() {
  const boards = await getHomeLeaderboards();
  const longest = Math.max(0, ...boards.flatMap((b) => b.rows.map((r) => r.streak ?? 0)));
  return (
    <section className="px-md py-20 bg-surface-container-low" aria-labelledby="home-leaderboard">
      <div className={`max-w-[1120px] mx-auto grid grid-cols-1 gap-x-16 gap-y-xl items-start ${boards.length ? "lg:grid-cols-2" : ""}`}>
        <div className="flex flex-col gap-md">
          <h2 id="home-leaderboard" className={h2}>
            Five minutes a day adds up.
          </h2>
          <p className="text-body-lg text-on-surface-variant max-w-120">
            Practise on consecutive days and a flame appears by your name. Forty-Five and Flags each keep one too. Miss a day and it starts again.
          </p>
          <StreakWeek />
          {longest >= 2 && (
            <p className="text-body-md text-on-surface-variant">
              <Flame size={15} className="inline -mt-0.5 mr-xs fill-current text-[light-dark(#c2410c,#fdba74)]" aria-hidden="true" />
              {`Longest streak on the boards right now: `}
              <span className="font-semibold text-on-surface tabular-nums whitespace-nowrap">{longest} days</span>
            </p>
          )}

          <ul className="mt-sm border-t border-outline-variant">
            {GAMES.map((g) => (
              <li key={g.name} className="border-b border-outline-variant">
                <Link href={g.href} prefetch={false} className="group flex items-center gap-md py-sm">
                  <span
                    className="w-8 h-8 shrink-0 rounded-lg border border-outline-variant bg-surface-container-lowest flex items-center justify-center text-on-surface"
                    aria-hidden="true"
                  >
                    {g.icon}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-body-md font-semibold text-on-surface group-hover:text-primary">{g.name}</span>
                    <span className="block text-label-md text-on-surface-variant">{g.body}</span>
                  </span>
                  <span className="text-on-surface-variant transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true">
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <Link href="/signup" className={`${press} self-start mt-sm px-lg py-2.5 text-body-md`}>
            Get on the board
          </Link>
        </div>

        {boards.length > 0 && <LeaderboardTabs boards={boards} />}
      </div>
    </section>
  );
}
