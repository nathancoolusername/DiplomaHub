import type { Metadata } from "next";
import Link from "next/link";
import { Archive, ChevronRight } from "lucide-react";
import { card, h3, kicker, pageLede, pageTitle, wrap } from "@/components/design/kit";
import { RoomsLink } from "@/components/room/RoomsPromo";
import { MyGameStreakStrip } from "@/components/games/GameStreak";
import { DeadlinePreview, FlagsPreview, FortyFivePreview } from "@/components/games/Previews";

export const metadata: Metadata = {
  title: "Games",
  description: "DiplomaHub's games: Forty-Five, the daily word puzzle; Deadline, the party game to play with friends; and Flags, every flag against the clock.",
  alternates: { canonical: "/games" },
};

// /games: every game in one place (the menu's "Games" item). Static.
const GAMES = [
  {
    href: "/forty-five",
    name: "Forty-Five",
    kind: "Daily puzzle · on your own",
    text: "16 words from across the IB. Find the four hidden groups of four before you run out of lives. A new puzzle every day at midnight UTC.",
    cta: "Play today's puzzle",
    art: "grid",
  },
  {
    href: "/play/deadline",
    name: "Deadline",
    kind: "Party game · with friends",
    text: "Name an answer to an IB prompt before your deadline. Rarer answers score more, and the last one in wins. Share a code and play together.",
    cta: "Start a game",
    art: "deadline",
  },
  {
    href: "/flags",
    name: "Flags",
    kind: "Daily sprint · against the clock",
    text: "Type a country and its flag fills in. Twenty flags a day, the same for everyone, or all 197 in fifteen minutes.",
    cta: "Play today's sprint",
    art: "flags",
  },
] as const;

export default function GamesPage() {
  return (
    <div className={`${wrap} w-full px-md py-14 md:py-16 flex flex-col gap-xl`}>
      <header className="flex flex-col gap-sm">
        <p className={kicker}>Five minutes off</p>
        <h1 className={pageTitle}>Games</h1>
        <p className={pageLede}>A few minutes off, for a break between sets or a night with friends. Every game has its own leaderboard.</p>
      </header>

      <RoomsLink title="More than one of you? Open a room" text="Flags race, Forty-Five race and a Deadline tournament for up to 20, with practice rounds in between." />

      <ul className="grid gap-md md:grid-cols-2 lg:grid-cols-3">
        {GAMES.map((g) => (
          <li key={g.href}>
            <Link href={g.href} className={`${card} group h-full overflow-hidden flex flex-col hover:border-on-surface-variant transition-colors`}>
              <div className="h-52 px-lg bg-surface-container-low border-b border-outline-variant flex items-center justify-center">
                {g.art === "grid" ? <FortyFivePreview /> : g.art === "deadline" ? <DeadlinePreview /> : <FlagsPreview />}
              </div>
              <div className="p-lg flex flex-col gap-sm flex-1">
                <span className="flex flex-col gap-0.5">
                  <span className={h3}>{g.name}</span>
                  <span className="text-label-md text-on-surface-variant">{g.kind}</span>
                </span>
                <span className="text-body-md text-on-surface-variant">{g.text}</span>
                {(g.art === "grid" || g.art === "flags") && <MyGameStreakStrip game={g.art === "grid" ? "forty_five" : "flags"} />}
                <span className="mt-auto pt-sm inline-flex items-center gap-xs text-label-lg font-semibold text-primary">
                  {g.cta} <ChevronRight size={16} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <Link href="/forty-five/archive" className="self-start inline-flex items-center gap-xs text-label-md text-on-surface-variant hover:text-on-surface">
        <Archive size={14} aria-hidden="true" /> Forty-Five archive: every past puzzle
      </Link>
    </div>
  );
}
