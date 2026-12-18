import type { Metadata } from "next";
import { Flag, LayoutGrid, ListChecks, Timer, type LucideIcon } from "lucide-react";
import { getCurrentPlayer } from "@/app/lib/get-current-user";
import { getMySquads } from "@/lib/data";
import { pageLede, pageTitle, wrap } from "@/components/design/kit";
import { RoomStart } from "@/components/room/RoomStart";
import { SquadsBox } from "@/components/room/SquadsBox";

export const metadata: Metadata = {
  title: "Rooms",
  description: "Do the same IB questions at the same time as your friends: 2 to 20 people round one table.",
  robots: { index: false },
};

// What a host can start (components/room/LobbySheet.tsx). The subjects are the
// ones rm_menu() offers in the lobby: update them here when the bank grows.
const ACTIVITIES: { name: string; icon: LucideIcon; text: string; ways?: { name: string; text: string; subjects: string }[] }[] = [
  {
    name: "Practice round", icon: ListChecks, text: "The same question for everyone, at the same time. Choose topics or subtopics, or only hard questions.",
    ways: [
      { name: "Multiple choice", text: "See the answer, how the room voted and why.", subjects: "Biology, Chemistry, Physics, Maths AA, Maths AI" },
      { name: "Swap and mark", text: "Write an answer, then mark someone else's with the markscheme. No names.", subjects: "Biology, Business, Computer Science, Economics, ESS, Geography" },
    ],
  },
  { name: "Flags race", icon: Flag, text: "The same 20 flags. First to name them all." },
  { name: "Forty-Five race", icon: LayoutGrid, text: "A past puzzle against the clock." },
  { name: "Deadline", icon: Timer, text: "More than 8 people make several tables, then a final for the winners." },
];

// Live rooms' front page: open one, or join with a code.
export default async function RoomsPage() {
  const player = await getCurrentPlayer();
  const signedIn = !!player && !player.guest;
  const squads = signedIn ? await getMySquads() : [];
  return (
    <div className="paper-desk min-h-full px-md py-14 md:py-16">
      <div className={`${wrap} grid items-start gap-xl lg:grid-cols-[1.15fr_1fr] lg:gap-x-[4rem]`}>
        <header className="flex flex-col gap-md">
          <h1 className={pageTitle}>Practise and play round one table.</h1>
          <p className={pageLede}>Open a room, send the code or put it on the board, and do it together: practice, marking each other, or a game. 2 to 20 people, so a whole class fits.</p>
        </header>
        <div className="flex flex-col gap-md lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <RoomStart canOpen={signedIn} />
          <SquadsBox squads={signedIn ? squads : null} />
        </div>
        <div className="flex flex-col gap-md">
          <ul className="flex max-w-[36rem] flex-col divide-y divide-outline-variant border-y border-outline-variant">
            {ACTIVITIES.map((a) => (
              <li key={a.name} className="flex gap-md py-md">
                <a.icon size={20} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
                <div className="min-w-0">
                  <h2 className="text-body-lg font-semibold text-on-surface">{a.name}</h2>
                  <p className="text-body-md text-on-surface-variant">{a.text}</p>
                  {a.ways?.map((w) => (
                    <div key={w.name} className="mt-sm border-l-2 border-outline-variant pl-sm">
                      <p className="text-body-md text-on-surface-variant"><strong className="font-semibold text-on-surface">{w.name}.</strong> {w.text}</p>
                      <p className="text-label-md text-on-surface">{w.subjects}</p>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <p className="max-w-[36rem] text-body-md text-on-surface-variant">The host picks what&apos;s next, as often as you like. Practice answers go into your own practice, so you can redo the ones you missed.</p>
          <section className="max-w-[36rem] rounded-lg border-l-2 border-primary bg-surface-container-lowest px-md py-sm" aria-labelledby="in-class">
            <h2 id="in-class" className="text-body-md font-semibold text-on-surface">In class</h2>
            <p className="text-body-md text-on-surface-variant">
              Open a room on the classroom computer and press <strong className="font-semibold text-on-surface">Show on the board</strong>. Everyone joins on their phone with the code, no account needed. A swap and mark question takes 5 to 10 minutes, so 5 of them fill most lessons.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

