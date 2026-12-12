"use client";

import { useTransition } from "react";
import { Flame } from "lucide-react";
import { streakSetAction } from "@/app/practice/actions";
import { Spinner } from "@/components/spinner";
import type { PracticeStreak } from "@/lib/data";

/**
 * The practice streak (Practice and Home): days in a row with at least one
 * question answered. Games don't count. Before today's practice it says the
 * streak ends at midnight and offers 3 quick questions to keep it.
 */
export function StreakCard({ streak }: { streak: PracticeStreak }) {
  const [starting, start] = useTransition();
  const { current, best, today } = streak;
  const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

  const headline =
    current === 0 ? "Start a streak today" : today ? `${days(current)} in a row` : `${days(current)} in a row: keep it going`;
  const line =
    current === 0
      ? best > 1
        ? `Your best was ${days(best)}. Answer one question today to start again.`
        : "Answer one practice question a day. Your streak shows next to your name on every leaderboard."
      : today
        ? `Today's done. Come back tomorrow to make it ${current + 1}.${best > current ? ` Best: ${days(best)}.` : ""}`
        : "You haven't practised today yet. One question keeps it alive; it ends at midnight.";

  const lit = current > 0;
  const urgent = current > 0 && !today;

  return (
    <section
      aria-label="Practice streak"
      className={`rounded-2xl border px-lg py-md flex flex-wrap items-center gap-md ${
        urgent ? "border-[light-dark(#fdba74,#9a3412)] bg-[light-dark(#fff7ed,#2a1206)]" : "border-outline-variant bg-surface-container-lowest"
      }`}
    >
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-[50%] w-11 h-11 ${
          lit ? "bg-[light-dark(#ffedd5,#4a1d08)] text-[light-dark(#c2410c,#fdba74)]" : "bg-surface-container text-on-surface-variant"
        }`}
        aria-hidden="true"
      >
        <Flame size={22} className={lit ? "fill-current" : ""} />
      </span>
      <div className="flex-1 min-w-48 flex flex-col">
        <p className="text-body-lg font-semibold text-on-surface tabular-nums">{headline}</p>
        <p className="text-body-md text-on-surface-variant">{line}</p>
      </div>
      {!today && (
        <button
          type="button"
          disabled={starting}
          onClick={() => start(() => streakSetAction())}
          className="shrink-0 inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:bg-primary/90 disabled:opacity-60 cursor-pointer"
        >
          {starting && <Spinner size={14} />}
          {starting ? "Building…" : current > 0 ? "Keep it: 3 questions" : "3 quick questions"}
        </button>
      )}
    </section>
  );
}
