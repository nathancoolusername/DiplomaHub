import Link from "next/link";
import type { Metadata } from "next";
import { Timer, Trophy } from "lucide-react";
import { getCurrentPlayer } from "@/app/lib/get-current-user";
import { GuestUpgrade } from "@/components/deadline/Guest";
import { getDeadlineStats, getMyDeadlineStanding, getMySquads, logDeadlineEvent } from "@/lib/data";
import { RoomsLink } from "@/components/room/RoomsPromo";
import { PlayStart, SquadGameButton } from "@/components/deadline/PlayStart";
import { h3, kicker, pageLede, pageTitle, wrap } from "@/components/design/kit";
import { DeadlinePreview, TierKey } from "@/components/games/Previews";
import { Paper } from "@/components/design/Paper";
import { PenCircle } from "@/components/home/marked/PenCircle";

export const metadata: Metadata = {
  title: "Deadline",
  description: "A fast typing party game for IB students: name answers before your deadline, rarer answers score more, last one in wins.",
  robots: { index: false },
};

// Deadline's home: your record, Create a room, Join with a code, and a game
// with any of your squads.
export default async function DeadlinePlayPage() {
  // Signed out: join with a code (as a guest, from the room's page) or sign up to create.
  // Guests: the same, plus "keep your wins". Accounts: everything.
  const player = await getCurrentPlayer();
  const member = player && !player.guest ? player.id : null;
  const [stats, week, squads] = await Promise.all([
    player ? getDeadlineStats(player.id) : null,
    member ? getMyDeadlineStanding("week") : null,
    member ? getMySquads() : [],
    player ? logDeadlineEvent("play_page_opened") : null,
  ]);

  return (
    <div className="px-md py-14 md:py-20">
      <div className={`${wrap} flex flex-col gap-[3.5rem]`}>
        <div className="grid lg:grid-cols-[1.1fr_1fr] gap-xl lg:gap-[4rem] items-center">
          <div className="flex flex-col gap-lg min-w-0">
            <header className="flex flex-col gap-sm">
              <p className={`${kicker} inline-flex items-center gap-xs`}>
                <Timer size={14} aria-hidden="true" /> The IB party game · 2–8 players
              </p>
              <h1 className={`${pageTitle} md:text-[3.9rem]`}>
                Beat the <PenCircle>deadline</PenCircle>.
              </h1>
              <p className={pageLede}>
                Name an answer before your deadline, then pass the draft. Rarer answers score more. Miss a deadline and you burn an extension. Last one in wins.
              </p>
            </header>
            {player?.guest && <GuestUpgrade next="/play/deadline" />}
            <PlayStart canCreate={!!member} />
          </div>
          <SampleRound />
        </div>

        {stats && (
          <section className="flex flex-col gap-sm" aria-labelledby="dl-record">
            <div className="flex flex-wrap items-baseline justify-between gap-sm">
              <h2 id="dl-record" className={h3}>
                Your record
              </h2>
              <p className="text-label-md text-on-surface-variant">
                {week?.rank ? (
                  <>
                    You&apos;re <strong className="text-on-surface">#{week.rank}</strong> this week ·{" "}
                  </>
                ) : null}
                <Link href="/leaderboard?period=deadline" className="inline-flex items-center gap-xs font-semibold text-primary hover:underline">
                  <Trophy size={13} aria-hidden="true" />
                  Leaderboard
                </Link>
              </p>
            </div>
            <dl className="grid grid-cols-3 border-y border-outline-variant divide-x divide-outline-variant">
              {(
                [
                  ["Wins", stats.wins],
                  ["Games", stats.games],
                  ["Best streak", stats.bestStreak],
                ] as const
              ).map(([label, n]) => (
                <div key={label} className="py-md px-md first:pl-0 flex flex-col">
                  <dt className="text-label-md text-on-surface-variant">{label}</dt>
                  <dd className="font-semibold tracking-[-0.02em] text-headline-lg tabular-nums text-on-surface">{n}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <RoomsLink title="More than 8 of you? Open a room" text="Up to 20 people split into tables, and the winners meet in a final." />

        {squads.length > 0 && (
          <section className="flex flex-col gap-sm" aria-labelledby="dl-squads">
            <h2 id="dl-squads" className={h3}>
              Play with a squad
            </h2>
            <ul className="border-t border-outline-variant">
              {squads.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-sm border-b border-outline-variant py-sm">
                  <Link href={`/squads/${s.id}`} className="font-semibold text-on-surface hover:text-primary">
                    {s.name}
                    <span className="font-normal text-label-md text-on-surface-variant">
                      {" "}
                      · {s.members} member{s.members === 1 ? "" : "s"}
                    </span>
                  </Link>
                  <SquadGameButton squadId={s.id} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

/** A made-up round, drawn the way the game shows it: answers land in their tier's colour and points. Decorative. */
function SampleRound() {
  return (
    <div className="w-full max-w-[28rem] mx-auto lg:mx-0 lg:ml-auto">
      <Paper raised className="pr-lg pt-lg pb-md flex flex-col gap-md">
        <p className="text-label-sm font-semibold text-on-surface-variant">Sample round</p>
        <DeadlinePreview full />
        <div className="border-t border-outline-variant pt-sm flex flex-col gap-xs">
          <p className="text-label-sm font-semibold text-on-surface-variant">The rarer the answer, the more it scores</p>
          <TierKey />
        </div>
      </Paper>
    </div>
  );
}
