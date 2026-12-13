import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getBoundaryOverrides, getMarksWonBack, getPracticeProgress, getResults, getTestsToLog, getUserSubjects } from "@/lib/data";
import { MarksWonBackCard } from "@/components/progress/MarksWonBackCard";
import { subjectById } from "@/lib/catalog";
import { links } from "@/lib/practice/links";
import { ProgressBoard } from "@/components/progress/ProgressBoard";
import { kicker, pageTitle } from "@/components/design/kit";

export const metadata: Metadata = { title: "Progress", robots: { index: false } };

// Progress (free): students log their test, mock and predicted results and
// see each subject's grades over time. Past tests on their Hub ask "How did
// it go?". Bro (Pro) reads these and can log one when told in chat.
export default async function ProgressPage() {
  if (!(await getCurrentUserId())) redirect("/login?next=/progress");
  const [results, subjects, testsToLog, practiceRows, overrides, wonBack] = await Promise.all([
    getResults(),
    getUserSubjects(),
    getTestsToLog(),
    getPracticeProgress(),
    getBoundaryOverrides(),
    getMarksWonBack(),
  ]);
  // The student's subjects first (in their order), then any other subject they practised.
  const order = subjects.map((s) => s.subject.id as string);
  const practice = practiceRows
    .map((p) => {
      const subject = subjectById(p.subjectId as Parameters<typeof subjectById>[0]);
      return { ...p, name: subject?.shortName ?? p.subjectId, href: links.subject(p.subjectId as Parameters<typeof links.subject>[0]) };
    })
    .sort((a, b) => (order.indexOf(a.subjectId) + 1 || 99) - (order.indexOf(b.subjectId) + 1 || 99));

  return (
    <div className="dh-page-bg bg-surface-container-low min-h-[calc(100vh-4rem)]">
    <div className="max-w-[1100px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-lg">
      <header className="flex flex-col gap-sm">
        <p className={kicker}>Your grades</p>
        <h1 className={pageTitle}>Progress</h1>
        <p className="text-body-lg text-on-surface-variant">Log your tests, mocks and predicted grades, see your practice scores, and watch each subject move.</p>
      </header>
      <MarksWonBackCard data={wonBack} />
      <ProgressBoard initial={results} subjects={subjects.map((s) => ({ id: s.subject.id, name: s.subject.shortName, level: s.levelSet ? s.level : null }))} testsToLog={testsToLog} practice={practice} overrides={overrides} />
    </div>
    </div>
  );
}
