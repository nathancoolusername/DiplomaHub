import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { StreakCard } from "@/components/practice/StreakCard";
import { RankCard } from "@/components/leaderboard/RankCard";
import { GameStreakCard, GameStreakLinks, GameStreakStrip } from "@/components/games/GameStreak";
import type { GameStreak } from "@/lib/games/streaks";
import { StreakTag } from "@/components/shared/StreakTag";
import { ProTag } from "@/components/shared/ProTag";
import { TasteDemo } from "./TasteDemo";
import { AskBroButton } from "@/components/shared/bro/AskBroButton";
import { classTopics, subjectById } from "@/lib/catalog";
import { streakRotation, streakSubjectFor } from "@/lib/practice/streak-subject";
import type { UserSubject } from "@/lib/data/types";

export const metadata: Metadata = { title: "Streak and Bro taste (demo)", robots: { index: false } };

const g = (x: Partial<GameStreak>): GameStreak => ({ current: 0, best: 0, today: false, week: [false, false, false, false, false, false, false], todayIndex: 3, ...x });

// Dev-only: the streak card in each state, the leaderboard tag, and the free
// Bro taste in the player, with sample data (no sign-in or migration needed).
// Not served in production. The buttons do nothing useful here.
export default function StreakDemoPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="max-w-[900px] mx-auto px-md py-xl flex flex-col gap-lg">
      <h1 className="font-semibold tracking-[-0.02em] text-headline-lg text-on-surface">Streak and Bro taste</h1>

      <h2 className="font-serif font-bold text-body-lg text-on-surface">Streak card</h2>
      <StreakCard streak={{ current: 0, best: 0, today: false, week: [false, false, false, false, false, false, false], todayIndex: 2, subject: "Maths AA" }} />
      <StreakCard streak={{ current: 0, best: 6, today: false, week: [true, false, false, false, false, false, false], todayIndex: 3 }} />
      <StreakCard streak={{ current: 2, best: 9, today: false, week: [true, false, true, true, false, false, false], todayIndex: 4, subject: "Physics" }} />
      <StreakCard streak={{ current: 5, best: 9, today: true, week: [true, true, true, true, true, false, false], todayIndex: 4 }} />
      <p className="text-label-md text-on-surface-variant">Before migration 20270117120000 (last 7 days, current run only):</p>
      <StreakCard streak={{ current: 4, best: 9, today: false, week: null, todayIndex: null }} />

      <p className="text-label-md text-on-surface-variant">With topics (the button asks old or new): class topics saved, then not asked yet:</p>
      <StreakCard streak={{ current: 2, best: 9, today: false, week: [true, false, true, true, false, false, false], todayIndex: 4, subject: "Physics", subjectId: "physics", inClass: classTopics("physics").slice(0, 2).map((t) => t.code), topics: classTopics("physics").map((t, i) => ({ ...t, covered: i < 2 })) }} />
      <StreakCard streak={{ current: 0, best: 0, today: false, week: [false, false, false, false, false, false, false], todayIndex: 2, subject: "Biology", subjectId: "biology", inClass: null, topics: classTopics("biology").map((t) => ({ ...t, covered: false })) }} />

      <h2 className="font-serif font-bold text-body-lg text-on-surface">With the rank beside it (Practice)</h2>
      <div className="grid gap-md items-center lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:w-[72rem] lg:-ml-28">
        <StreakCard streak={{ current: 2, best: 9, today: false, week: [true, false, true, true, false, false, false], todayIndex: 4, subject: "Physics" }} />
        <RankCard standing={{ points: 42, rank: 7, total: 61, hidden: false } as Parameters<typeof RankCard>[0]["standing"]} />
      </div>

      <h2 className="font-serif font-bold text-body-lg text-on-surface">Forty-Five and Flags</h2>
      <GameStreakCard game="flags" streak={g({ current: 6, best: 9, today: true, week: [true, true, true, true, false, false, false] })} />
      <GameStreakCard game="flags" streak={g({ current: 5, best: 9, week: [true, true, true, false, false, false, false] })} />
      <GameStreakCard game="forty_five" streak={g({ best: 4, week: [true, true, true, false, false, false, false] })} />
      <GameStreakCard game="forty_five" streak={g({})} />
      <div className="max-w-[320px] rounded-xl border border-outline-variant bg-surface-container-lowest p-lg"><GameStreakStrip game="flags" streak={g({ current: 2, best: 9, week: [false, true, true, false, false, false, false] })} /></div>
      <GameStreakLinks streaks={{ forty_five: g({ current: 12, best: 12, today: true }), flags: g({ current: 3, best: 9 }) }} />

      <RotationDemo />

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

/** A sample timetable and the next 8 days of streak-set subjects. */
function RotationDemo() {
  const ids = ["math_aa", "physics", "english_a_lit", "economics", "french_b", "history", "chemistry"];
  const subjects: UserSubject[] = ids.flatMap((id, i) => {
    const subject = subjectById(id);
    return subject ? [{ subject, level: "HL", levelSet: true, isCore: i < 6 }] : [];
  });
  const start = Date.parse(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
  const days = Array.from({ length: 8 }, (_, i) => new Date(start + i * 86_400_000).toISOString().slice(0, 10));
  return (
    <div className="flex flex-col gap-xs text-body-md text-on-surface">
      <h2 className="font-serif font-bold text-body-lg text-on-surface">Daily rotation</h2>
      <p className="text-label-md text-on-surface-variant">
        Takes {subjects.map((s) => s.subject.shortName).join(", ")}. Rotates through:{" "}
        {streakRotation(subjects, null).map((s) => s.subject.shortName).join(" → ")}
      </p>
      <ul data-testid="rotation">
        {days.map((d) => (
          <li key={d} className="tabular-nums">
            {d}: {streakSubjectFor(subjects, null, d)?.subject.shortName ?? "none"}
          </li>
        ))}
      </ul>
    </div>
  );
}
