import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { StreakCard } from "@/components/practice/StreakCard";
import { StreakTag } from "@/components/shared/StreakTag";
import { ProTag } from "@/components/shared/ProTag";
import { TasteDemo } from "./TasteDemo";
import { AskBroButton } from "@/components/shared/bro/AskBroButton";

export const metadata: Metadata = { title: "Streak and Bro taste (demo)", robots: { index: false } };

// Dev-only: the streak card in each state, the leaderboard tag, and the free
// Bro taste in the player, with sample data (no sign-in or migration needed).
// Not served in production. The buttons do nothing useful here.
export default function StreakDemoPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="max-w-[900px] mx-auto px-md py-xl flex flex-col gap-lg">
      <h1 className="font-semibold tracking-[-0.02em] text-headline-lg text-on-surface">Streak and Bro taste</h1>

      <h2 className="font-serif font-bold text-body-lg text-on-surface">Streak card</h2>
      <StreakCard streak={{ current: 0, best: 0, today: false, week: [false, false, false, false, false, false, false], todayIndex: 2 }} />
      <StreakCard streak={{ current: 0, best: 6, today: false, week: [true, false, false, false, false, false, false], todayIndex: 3 }} />
      <StreakCard streak={{ current: 2, best: 9, today: false, week: [true, false, true, true, false, false, false], todayIndex: 4 }} />
      <StreakCard streak={{ current: 5, best: 9, today: true, week: [true, true, true, true, true, false, false], todayIndex: 4 }} />
      <p className="text-label-md text-on-surface-variant">Before migration 20270117120000 (last 7 days, current run only):</p>
      <StreakCard streak={{ current: 4, best: 9, today: false, week: null, todayIndex: null }} />

      <h2 className="font-serif font-bold text-body-lg text-on-surface">Leaderboard row</h2>
      <ul className="rounded-2xl bg-surface-container-lowest border border-outline-variant divide-y divide-outline-variant">
        {[
          { name: "AKJ", pts: 142, streak: 12, pro: false },
          { name: "yoyo", pts: 126, streak: 3, pro: true },
          { name: "Chamoila", pts: 105, streak: 1, pro: false },
        ].map((r, i) => (
          <li key={r.name} className="flex items-center gap-md px-lg py-sm">
            <span className="w-6 text-on-surface-variant tabular-nums">{i + 1}</span>
            <span className="flex-1 font-semibold text-on-surface">
              {r.name}
              {r.pro && <ProTag />}
              <StreakTag days={r.streak} />
            </span>
            <span className="text-on-surface-variant tabular-nums">{r.pts} pts</span>
          </li>
        ))}
      </ul>

      <h2 className="font-serif font-bold text-body-lg text-on-surface">Bro taste (player, free students)</h2>
      <TasteDemo />
      <div className="flex gap-sm">
        <AskBroButton attemptId="demo" questionId="demo" label="Question 1" isPro={false} />
        <AskBroButton attemptId="demo" questionId="demo" label="Question 1" isPro />
      </div>
    </div>
  );
}
