import Link from "next/link";
import { AskParentButton } from "@/components/pro/AskParentButton";
import { hand, PenMark } from "@/components/home/marked/pen";
import type { OralOffer } from "@/lib/oral/offer";
import type { OralNotes } from "@/lib/oral/report";
import { isB, type OralCourse } from "@/lib/oral/types";
import { quiet, solid } from "./ui";

/** After a warm-up: two notes in red on what they said, and the full oral as the next step. For the dark table. */
export function WarmupNotes({ notes }: { notes: OralNotes }) {
  const rows = [
    { ...notes.strong, mark: <PenMark right size={26} />, label: "This worked" },
    { ...notes.further, mark: <span className={`${hand} text-[1.9rem] leading-none text-[#d93a2f]`}>?</span>, label: "Go further here" },
  ];
  return (
    <section className="oral-sheet oral-in w-full max-w-[44rem] p-lg flex flex-col gap-md text-left" aria-label="Two notes on what you said">
      {rows.map((r) => (
        <div key={r.label} className="flex gap-md">
          <span className="shrink-0 w-7 pt-1 flex justify-center" aria-hidden="true">
            {r.mark}
          </span>
          <p className="min-w-0">
            <span className="sr-only">{r.label}: </span>
            <span className="text-body-lg underline decoration-[#d93a2f] decoration-2 underline-offset-4">“{r.quote}”</span>
            <span className={`block pt-xs ${hand} text-[1.4rem] leading-tight text-[#d93a2f]`}>{r.note}</span>
          </p>
        </div>
      ))}
    </section>
  );
}

export function FullOralOffer({ offer, course }: { offer: OralOffer; course: OralCourse }) {
  const { endDate, price, perMonth, whileFree, payUrl } = offer;
  const orals = (n: number) => (n === 1 ? "One full oral" : `${n} full orals`);
  return (
    <section className="oral-in w-full max-w-[44rem] flex flex-col items-center gap-md text-center" aria-labelledby="full-oral">
      <h2 id="full-oral" className="text-[1.7rem] leading-tight font-semibold tracking-[-0.02em] text-balance">
        That was the warm-up. Now sit the whole thing and get it marked.
      </h2>
      <p className="max-w-[36rem] text-body-lg text-[#c9ccd6] text-pretty">
        {isB(course) ? "The presentation, then both conversations." : "Ten minutes of talking, five of questions."} You get a mark and a reason for every criterion, and red pen all through what you said.{" "}
        {endDate ? `${orals(whileFree)} while DiplomaPro is free, then ${perMonth} a month.` : `${orals(perMonth)} a month with DiplomaPro.`}
      </p>
      <div className="flex flex-wrap justify-center gap-sm">
        <Link href="/pro/join?ref=warmup" className={solid}>
          {endDate ? `Start Pro free until ${endDate}` : "Get DiplomaPro"}
        </Link>
        {payUrl && <AskParentButton payUrl={payUrl} endDate={endDate} price={price} className={quiet} />}
      </div>
      <p className="text-label-md text-[#a7adbd]">
        {endDate ? `Nothing is charged until ${endDate}, then ${price} a month or less as more students join. Cancel before then and you pay nothing.` : `${price} a month. Cancel any time, or pay once until your exams and save 20%.`}
      </p>
    </section>
  );
}
