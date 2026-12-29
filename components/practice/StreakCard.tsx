"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { Flame } from "lucide-react";
import { useSeen } from "@/components/home/marked/useSeen";
import { press, pressQuiet, sm } from "@/components/design/kit";
import { Dialog } from "@/components/shared/Dialog";
import { streakSetAction } from "@/app/practice/actions";
import { Spinner } from "@/components/spinner";
import type { PracticeStreak, StreakTopic } from "@/lib/data";

/**
 * The practice streak (Practice and Home): days in a row with at least one
 * question answered. Games don't count (Forty-Five and Flags have their own:
 * components/games/GameStreak.tsx). Before today's practice it says the
 * streak ends at midnight and offers 3 quick questions to keep it, in today's
 * subject (it rotates daily through the student's subjects, no languages).
 *
 * One tap goes over topics they've practised before. "Pick a topic" is for a
 * new one, and is what the button opens while there's nothing to go over: we
 * never guess a topic they may not have been taught.
 */
export function StreakCard({ streak }: { streak: PracticeStreak }) {
  const [starting, start] = useTransition();
  const [picking, setPicking] = useState(false);
  const topics = streak.topics ?? [];
  const canReview = topics.length === 0 || topics.some((t) => t.covered);
  const { current, best, today } = streak;
  const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

  const headline =
    current === 0 ? "Start a streak today" : today ? `${days(current)} in a row` : `${days(current)} in a row: keep it going`;
  const line =
    current === 0
      ? best > 1
        ? `Your best was ${days(best)}. Answer one question today to start again.`
        : "Answer one practice question a day. Your streak shows next to your name on the leaderboard."
      : today
        ? `Today's done. Come back tomorrow to make it ${current + 1}.${best > current ? ` Best: ${days(best)}.` : ""}`
        : "You haven't practised today yet. One question keeps it alive; it ends at midnight.";

  const urgent = current > 0 && !today;

  return (
    <section
      aria-label="Practice streak"
      className={`rounded-xl border px-lg py-md flex flex-wrap items-center gap-x-lg gap-y-md ${
        urgent ? "border-[light-dark(#fdba74,#9a3412)] bg-[light-dark(#fff7ed,#2a1206)]" : "border-outline-variant bg-surface-container-lowest"
      }`}
    >
      <div className="flex-1 min-w-48 flex flex-col gap-0.5">
        <p className="text-body-lg font-semibold text-on-surface tabular-nums">{headline}</p>
        <p className="text-body-md text-on-surface-variant">{line}</p>
      </div>
      <StreakDays streak={streak} />
      {!today && (
        <div className="flex flex-wrap items-center gap-sm">
        <button
          type="button"
          disabled={starting}
          onClick={() => (canReview ? start(() => streakSetAction()) : setPicking(true))}
          className={`${press} ${sm} shrink-0 disabled:opacity-60`}
        >
          {starting && !picking && <Spinner size={14} />}
          {starting
            ? "Building…"
            : streak.subject
              ? current > 0
                ? `Keep it: 3 ${streak.subject} questions`
                : `3 quick ${streak.subject} questions`
              : current > 0
                ? "Keep it: 3 questions"
                : "3 quick questions"}
        </button>
        {canReview && topics.length > 0 && (
          <button type="button" disabled={starting} onClick={() => setPicking(true)} className={`${pressQuiet} ${sm} shrink-0`}>
            Pick a topic
          </button>
        )}
        </div>
      )}
      {picking && (
        <TopicDialog
          subject={streak.subject ?? "today's subject"}
          topics={topics}
          busy={starting}
          onClose={() => !starting && setPicking(false)}
          onPick={(code) => start(() => streakSetAction(code))}
        />
      )}
    </section>
  );
}

/** Today's subject, topic by topic: go over one, or start a new one. */
function TopicDialog({ subject, topics, busy, onClose, onPick }: { subject: string; topics: StreakTopic[]; busy: boolean; onClose: () => void; onPick: (code: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null);
  const groups = [
    { name: "New to you here", note: "Pick one you've started in class.", list: topics.filter((t) => !t.covered) },
    { name: "Go over again", note: null, list: topics.filter((t) => t.covered) },
  ].filter((g) => g.list.length > 0);
  return (
    <Dialog title={`3 ${subject} questions on…`} onClose={onClose}>
      <div className="flex flex-col gap-lg">
        {groups.map((g) => (
          <section key={g.name} className="flex flex-col gap-sm" aria-label={g.name}>
            <p className="text-label-md text-on-surface-variant">
              <span className="font-semibold text-on-surface">{g.name}</span>
              {g.note && ` · ${g.note}`}
            </p>
            <ul className="grid gap-xs">
              {g.list.map((t) => (
                <li key={t.code}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setPicked(t.code);
                      onPick(t.code);
                    }}
                    className="w-full min-h-11 flex items-center justify-between gap-sm rounded-lg border border-outline-variant bg-surface-container-lowest px-md py-sm text-left text-body-md font-semibold text-on-surface hover:border-primary disabled:opacity-60 cursor-pointer"
                  >
                    {t.name}
                    {busy && picked === t.code && <Spinner size={16} />}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Dialog>
  );
}

const WEEK = ["M", "T", "W", "T", "F", "S", "S"];
const LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const noop = () => () => {};

/**
 * The week strip, as on the public homepage: practised days fill in one by one
 * when the card scrolls into view, then the flame. Today, not yet practised,
 * gets a dashed ring; days still to come are faint.
 *
 * With the real week from the database (migration 20270117120000) it's Monday
 * to Sunday. Before that, it's the last 7 days ending today with only the
 * current run filled, and the letters come from the student's own clock (so
 * they render after hydration).
 */
export function StreakDays({ streak, did = "practised" }: { streak: Pick<PracticeStreak, "current" | "today" | "week" | "todayIndex">; /** What was done on a filled day. */ did?: string }) {
  const { current, today, week, todayIndex } = streak;
  const [ref, seen] = useSeen<HTMLDivElement>(0.6);
  const clockDay = useSyncExternalStore(noop, () => new Date().getDay(), () => null);

  const real = week !== null && todayIndex !== null;
  const todayAt = real ? todayIndex : 6;
  // Fallback: the run ends today if it's done, else yesterday.
  const end = today ? 6 : 5;
  const lit = (i: number) => (real ? week[i] : current > 0 && i <= end && i > end - current);
  const litIdx = [0, 1, 2, 3, 4, 5, 6].filter(lit);
  const letter = (i: number) => (real ? WEEK[i] : clockDay === null ? "" : LETTERS[(clockDay - 6 + i + 7) % 7]);
  const label = real
    ? `This week: ${did} ${litIdx.length} of ${todayAt + 1} days so far. ${current > 0 ? `${current}-day streak.` : "No streak yet."}`
    : current > 0
      ? `${current}-day streak${today ? "" : ", today not done yet"}`
      : "No streak yet";

  return (
    <div ref={ref} className="flex items-center gap-1.5 shrink-0" role="img" aria-label={label}>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const on = seen && lit(i);
        const pending = i === todayAt && !today;
        const future = i > todayAt;
        const delay = Math.max(0, litIdx.indexOf(i)) * 120;
        return (
          <span
            key={i}
            aria-hidden="true"
            className={`dm-motion w-8 h-8 rounded-[50%] flex items-center justify-center text-label-sm font-semibold ${
              on
                ? "bg-on-surface text-surface scale-100"
                : pending
                  ? "text-[light-dark(#c2410c,#fdba74)] border-[1.5px] border-dashed border-[light-dark(#c2410c,#fdba74)] scale-100"
                  : `bg-surface-container-lowest text-on-surface-variant ring-1 ring-inset ring-outline-variant scale-[0.92] ${future ? "opacity-50" : ""}`
            }`}
            style={{
              transition: `background-color 300ms ${delay}ms, color 300ms ${delay}ms, transform 400ms cubic-bezier(0.2, 0.8, 0.2, 1.4) ${delay}ms`,
            }}
          >
            {letter(i)}
          </span>
        );
      })}
      <span
        aria-hidden="true"
        className={`ml-xs inline-flex items-center gap-0.5 text-label-md font-semibold tabular-nums transition-opacity duration-300 ${
          current > 0 ? "text-[light-dark(#c2410c,#fdba74)]" : "text-on-surface-variant"
        } ${seen ? "opacity-100" : "opacity-0"}`}
        style={{ transitionDelay: `${litIdx.length * 120 + 60}ms` }}
      >
        <Flame size={16} className={current > 0 ? "fill-current" : ""} />
        {current}
      </span>
    </div>
  );
}
