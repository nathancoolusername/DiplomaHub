"use client";

import { useState } from "react";
import { useSeen } from "@/components/home/marked/useSeen";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { ProTag } from "@/components/shared/ProTag";
import { AmbassadorTag } from "@/components/shared/AmbassadorTag";
import { StreakTag } from "@/components/shared/StreakTag";
import type { HomeBoard } from "@/lib/marketing/home-leaderboard";

const MEDALS = ["bg-[#f5c542] text-[#3d2e00]", "bg-[#c9d1dc] text-[#25303d]", "bg-[#d99a5b] text-[#3a2105]"];

/** The homepage board with a Practice / Forty-Five / Flags switcher. All boards arrive pre-rendered from the server. */
export function LeaderboardTabs({ boards }: { boards: HomeBoard[] }) {
  const [id, setId] = useState(boards[0].id);
  const board = boards.find((b) => b.id === id) ?? boards[0];
  const [ref, seen] = useSeen<HTMLDivElement>(0.3);
  return (
    <div ref={ref} className="flex flex-col gap-sm min-w-0">
      {boards.length > 1 && (
        <div role="tablist" aria-label="Leaderboard" className="self-start inline-flex max-w-full overflow-x-auto gap-0.5 rounded-xl bg-surface-container p-0.5">
          {boards.map((b) => (
            <button
              key={b.id}
              type="button"
              role="tab"
              id={`home-board-tab-${b.id}`}
              aria-selected={b.id === board.id}
              aria-controls="home-board-panel"
              onClick={() => setId(b.id)}
              className={`shrink-0 whitespace-nowrap rounded-lg px-md py-xs text-label-md font-semibold transition-colors ${
                b.id === board.id ? "bg-surface-container-lowest text-on-surface shadow-sm" : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {b.label}
            </button>
          ))}
        </div>
      )}

      <div
        id="home-board-panel"
        role="tabpanel"
        aria-labelledby={`home-board-tab-${board.id}`}
        className="rounded-xl bg-surface-container-lowest border border-outline-variant overflow-hidden"
      >
        <div className="flex items-center justify-between gap-md px-lg py-sm border-b border-outline-variant">
          <p className="text-body-md font-semibold text-on-surface">{board.title}</p>
          <p className="text-label-sm text-on-surface-variant text-right">{board.note}</p>
        </div>
        <ol className="divide-y divide-outline-variant">
          {board.rows.map((r, i) => (
            <li
              key={`${board.id}-${r.rank}-${r.userId ?? r.name}`}
              className={`dm-motion flex items-center gap-md px-lg py-sm transition-[opacity,transform] duration-500 ease-out ${seen ? "opacity-100 translate-x-0" : "opacity-0 translate-x-4"}`}
              style={{ transitionDelay: `${150 + i * 90}ms` }}
            >
              <span
                className={`w-7 h-7 shrink-0 inline-flex items-center justify-center rounded-[50%] text-label-md font-bold tabular-nums ${
                  r.rank <= 3 ? MEDALS[r.rank - 1] : "text-on-surface-variant"
                }`}
              >
                {r.rank}
              </span>
              <Avatar src={r.avatarUrl} name={r.name} size={32} />
              <span className="flex-1 min-w-0 truncate text-body-md font-semibold text-on-surface">
                {r.userId ? (
                  <Link href={`/profile/${r.userId}`} prefetch={false} className="hover:text-primary">
                    {r.name}
                  </Link>
                ) : (
                  r.name
                )}
                {r.isPro && <ProTag />}
                {r.isAmbassador && <AmbassadorTag />}
                <StreakTag days={r.streak} />
              </span>
              <span className="shrink-0 flex flex-col items-end leading-tight">
                <span className="text-body-md font-semibold text-on-surface tabular-nums">{r.value}</span>
                {r.sub && <span className="text-label-sm text-on-surface-variant tabular-nums">{r.sub}</span>}
              </span>
            </li>
          ))}
        </ol>
        <div className="border-t border-outline-variant px-lg py-sm">
          <Link href={board.href} className="text-label-lg font-semibold text-primary hover:underline">
            Full {board.label} leaderboard →
          </Link>
        </div>
      </div>
    </div>
  );
}
