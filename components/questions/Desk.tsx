import { DeskNotes } from "@/components/desk-notes/DeskNotes";
import type { CheckSubject } from "@/components/home/system/QuickCheck";
import { hintsFor } from "@/lib/marketing/question-hints";
import type { PublicSubjectInfo } from "@/lib/marketing/public-questions";
import { demoFor } from "@/lib/marketing/question-demos";
import { Disclaimer } from "./parts";
import { Tour } from "./Tour";

/** The demo and the questions, with the visitor's own desk notes underneath (kept in their browser, moved to their account if they make one). */
export function Desk({ sheets, subject, path }: { sheets: CheckSubject[]; subject: PublicSubjectInfo; path: `questions/${string}` }) {
  return (
    <div className="flex flex-col gap-xl">
      <div className="w-full max-w-[860px] mx-auto flex flex-col gap-md">
        <Tour demo={demoFor(sheets)} sheets={sheets} hints={hintsFor(sheets)} subject={{ id: subject.id, name: subject.name }} path={`/${path}`} />
        <Disclaimer />
      </div>
      <DeskNotes initial={[]} page={path} guest title="Your desk" />
    </div>
  );
}
