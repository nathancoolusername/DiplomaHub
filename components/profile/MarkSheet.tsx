import Link from "next/link";
import type { ProfileRecord } from "@/lib/data";
import { hand } from "@/components/home/marked/pen";

// What someone has done here, as an examiner's mark sheet: one line each,
// marked in red pen. Only lines with something on them; each opens its
// leaderboard, where the number comes from.

/** ", 4-day streak" after a game's line, from two days. */
const run = (days: number) => (days > 1 ? `, ${days}-day streak` : "");

type Line = { label: string; note?: string; mark: string; href?: string };

const n = (x: number) => x.toLocaleString("en-GB");
const time = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;
const plural = (x: number, one: string) => `${n(x)} ${one}${x === 1 ? "" : "s"}`;

export function markLines({
  record: r,
  points,
  rank,
  downloads,
  likes,
}: {
  record: ProfileRecord;
  /** Sharing points and place on the Contribution board; rank null while hidden or on 0. */
  points: number;
  rank: number | null;
  downloads: number;
  likes: number;
}): Line[] {
  const lines: (Line | false)[] = [
    r.streak > 0 && { label: "Practice streak", mark: plural(r.streak, "day"), href: "/leaderboard" },
    r.practicePoints > 0 && { label: "Practice points", note: "From finished practice sets", mark: n(r.practicePoints), href: "/leaderboard?period=all" },
    !!r.fortyFive && { label: "Forty-Five", note: (r.fortyFive.games === 1 ? "From one game" : `Average over ${n(r.fortyFive.games)} games`) + run(r.gameStreaks.fortyFive), mark: `${Math.round(r.fortyFive.average)}/45`, href: "/leaderboard?period=forty-five-all" },
    !!r.flags && { label: "Flags", note: `Best run, in ${time(r.flags.seconds)}${run(r.gameStreaks.flags)}`, mark: `${r.flags.correct}/${r.flags.total}`, href: "/leaderboard?period=flags-all" },
    r.deadline.wins > 0 && {
      label: "Deadline",
      note: r.deadline.bestStreak > 1 ? `Best run: ${r.deadline.bestStreak} in a row` : `From ${plural(r.deadline.games, "game")}`,
      mark: plural(r.deadline.wins, "win"),
      href: "/leaderboard?period=deadline-all",
    },
    rank !== null && { label: "Sharing", note: `${n(points)} points`, mark: `#${n(rank)}`, href: "/leaderboard?period=contribution" },
    downloads > 0 && { label: "Downloads", note: "Of shared files", mark: n(downloads) },
    likes > 0 && { label: "Likes", mark: n(likes) },
    r.shareUses > 0 && { label: "Codes used", note: "Sets and calendars passed on", mark: n(r.shareUses) },
  ];
  return lines.filter((l): l is Line => !!l);
}

export function MarkSheet({ lines, children }: { lines: Line[]; children?: React.ReactNode }) {
  return (
    <section aria-labelledby="mark-sheet" className="paper-sheet relative overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest pl-11 pr-md py-md">
      <h2 id="mark-sheet" className="text-headline-md font-semibold tracking-[-0.02em] text-on-surface pb-xs">
        Mark sheet
      </h2>
      {lines.length > 0 && (
        <ul className="flex flex-col divide-y divide-outline-variant">
          {lines.map((l) => {
            const row = (
              <>
                <span className="min-w-0 flex flex-col">
                  <span className="text-body-md font-semibold text-on-surface group-hover:text-primary">{l.label}</span>
                  {l.note && <span className="text-label-md text-on-surface-variant">{l.note}</span>}
                </span>
                <span className={`${hand} shrink-0 text-pen text-[1.9rem] leading-none tabular-nums`}>{l.mark}</span>
              </>
            );
            const cls = "group flex items-center justify-between gap-md py-sm min-h-13";
            return (
              <li key={l.label}>
                {l.href ? (
                  <Link href={l.href} prefetch={false} className={cls}>
                    {row}
                  </Link>
                ) : (
                  <div className={cls}>{row}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {children}
    </section>
  );
}
