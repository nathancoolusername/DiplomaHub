import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { CalendarItem, ExamSession, Suggestion } from "@/lib/data/types";
import { Greeting } from "@/components/shared/Greeting";
import { Countdown } from "@/components/shared/Countdown";
import { HomeNudge } from "@/components/home/pro-home/HomeNudge";
import { kicker, press, pressQuiet, sm } from "@/components/design/kit";
import "@/components/design/desk.css";

export const metadata: Metadata = { title: "Top of Home (demo)", robots: { index: false } };

const may27: ExamSession = { id: "may-2027", label: "May 2027", firstExamDate: "2027-04-27" };
const nov26: ExamSession = { id: "nov-2026", label: "November 2026", firstExamDate: "2026-10-23" };
const may29: ExamSession = { id: "may-2029", label: "May 2029", firstExamDate: "2029-04-25" };
const suggestion: Suggestion = {
  id: "s",
  text: "",
  headline: "Yale is due in 8 days. Block out time?",
  actionLabel: "Plan time",
  action: { type: "plan_time", itemId: "x" },
  source: "rule",
};

// Dev-only: the greeting and countdown on signed-in Home, in each state.
export default function HomeTopDemo() {
  if (process.env.NODE_ENV === "production") notFound();
  const test: CalendarItem = {
    id: "t",
    title: "Maths AA test: Calculus",
    kind: "test",
    subjectId: null,
    startsAt: new Date(new Date().getTime() + 5 * 86_400_000).toISOString(),
    isDeadline: false,
    hasTimer: true,
    setId: null,
  };
  const winBack: Suggestion = {
    id: "w",
    text: "",
    headline: "You lost 3 marks on Quadratic functions. Win them back?",
    actionLabel: "3 questions",
    action: { type: "win_back", attemptId: "x", subjectId: "math_aa", subtopicId: "AHL2.1" },
    source: "rule",
  };
  const states: { name: string; suggestion?: Suggestion; item: CalendarItem | null; session: ExamSession | null; invite: boolean }[] = [
    { name: "Never had a countdown", item: null, session: may27, invite: true },
    { name: "Has had one, none now", item: null, session: may27, invite: false },
    { name: "A test counting down", item: test, session: may27, invite: false },
    { name: "Marks to win back", suggestion: winBack, item: test, session: may27, invite: false },
    { name: "Exams over", item: null, session: nov26, invite: true },
    { name: "Diploma not started", item: test, session: may29, invite: false },
  ];
  return (
    <div className="paper-desk">
      <div className="max-w-[1200px] mx-auto px-md md:px-xl py-12 flex flex-col gap-16">
        {states.map((s) => (
          <header key={s.name} className="flex flex-col md:flex-row md:items-start md:justify-between gap-lg">
            <div className="min-w-0 flex flex-col gap-1">
              <p className={kicker}>{s.name}</p>
              <Greeting firstName="Maya" />
              <HomeNudge suggestion={s.suggestion ?? suggestion} broLine={null} />
              <div className="hidden lg:flex gap-sm mt-md">
                <span className={`${press} ${sm}`}>Practice</span>
                <span className={`${pressQuiet} ${sm}`}>Hub</span>
              </div>
            </div>
            <Countdown nextItem={s.item} session={s.session} showAddTest={s.invite} />
          </header>
        ))}
      </div>
    </div>
  );
}
