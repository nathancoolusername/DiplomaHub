import Link from "next/link";
import { Flag, LayoutGrid, ListChecks, PenLine, Timer, Users, type LucideIcon } from "lucide-react";
import { MiniTable } from "@/components/room/RoomsPromo";
import { Paper } from "@/components/design/Paper";
import { kicker, lede, md, press, pressQuiet, tint, wrap } from "@/components/design/kit";

// Signed-out homepage: live rooms, pitched at a class (20 fits one), with the
// games as much as practice, then Squads for keeping the group. Same for every
// visitor (the page is ISR).

// Everything a room does, not just practice: the games are half the point.
const WAYS: { icon: LucideIcon; name: string; body: string }[] = [
  { icon: ListChecks, name: "Practice round", body: "The same question for everyone, then how the room answered and why. Any topic, SL or HL, or hard only." },
  { icon: PenLine, name: "Swap and mark", body: "Write an answer, then mark someone else's against the markscheme. No names. Up to 15 questions." },
  { icon: Flag, name: "Flags race", body: "The same 20 flags for everyone. First to name them all wins." },
  { icon: LayoutGrid, name: "Forty-Five race", body: "A past puzzle against the clock. First to find the four groups." },
  { icon: Timer, name: "Deadline", body: "The IB party game. More than 8 people make several tables, then a final." },
];

export function RoomsSection() {
  return (
    <section className={`${tint} px-md py-24`} aria-labelledby="home-rooms">
      <div className={`${wrap} flex flex-col gap-[3.5rem]`}>
        <div className="grid items-center gap-xl lg:grid-cols-[1.1fr_1fr] lg:gap-[4rem]">
          <div className="flex flex-col gap-lg">
            <div className="flex flex-col gap-md">
              <p className={kicker}>Rooms</p>
              <h2 id="home-rooms" className="scroll-mt-40 text-[clamp(2rem,4.2vw,3.25rem)] font-semibold leading-[1.06] tracking-[-0.03em] text-on-surface text-balance">
                One code on the board. The whole class is in.
              </h2>
              <p className={`${lede} max-w-[40rem]`}>
                Up to 20 people in one room, live. Practise the same questions, mark each other&apos;s answers, then race through flags or play Deadline. The host picks what&apos;s next.
              </p>
            </div>
            <ul className="border-t border-outline-variant">
              {WAYS.map((w) => (
                <li key={w.name} className="flex gap-md border-b border-outline-variant py-sm">
                  <w.icon size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block text-body-md font-semibold text-on-surface">{w.name}</span>
                    <span className="block text-body-md text-on-surface-variant">{w.body}</span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-md">
              <Link href="/room" prefetch={false} className={`${press} ${md}`}>Open a room</Link>
              <Link href="/room" prefetch={false} className={`${pressQuiet} ${md}`}>Join with a code</Link>
            </div>
          </div>

          <Paper raised className="flex flex-col gap-md py-lg pr-lg">
            <div className="flex items-end justify-between gap-md">
              <div>
                <p className="text-label-md text-on-surface-variant">Room code</p>
                <p className="font-mono text-[2.25rem] font-black leading-none tracking-[0.18em] text-on-surface">K7MP</p>
              </div>
              <p className="text-label-md tabular-nums text-on-surface-variant">18 of 20 here</p>
            </div>
            <MiniTable className="mx-auto" />
            <p className="border-t border-outline-variant pt-md text-body-md text-on-surface-variant">
              Open a room, put the code on the board, and everyone joins on their phone. <span className="font-semibold text-on-surface">Joining needs no account.</span>
            </p>
          </Paper>
        </div>

        <div className="flex flex-col gap-md border-t border-outline-variant pt-xl md:flex-row md:items-center md:justify-between">
          <div className="flex gap-md">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary" aria-hidden="true"><Users size={18} /></span>
            <div className="max-w-[44rem]">
              <h3 className="text-body-lg font-semibold text-on-surface">Keep the group: make it a squad.</h3>
              <p className="text-body-md text-on-surface-variant">
                A weekly board, a league against other squads, notes to each other, and rooms that open for the squad. Grades and results stay private.
              </p>
            </div>
          </div>
          <Link href="/signup?next=/squads" prefetch={false} className="shrink-0 text-label-lg font-semibold text-primary hover:underline">Start a squad →</Link>
        </div>
      </div>
    </section>
  );
}
