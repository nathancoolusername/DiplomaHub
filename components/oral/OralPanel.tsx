import "./oral.css";
import Link from "next/link";
import type { Oral, OralAllowance } from "@/lib/data/supabase/orals";
import type { OralOffer } from "@/lib/oral/offer";
import { courseName } from "@/lib/oral/langs";
import { isB } from "@/lib/oral/types";
import { allowanceText } from "./pages";
import { SitOral } from "./SitOral";

/** One oral, ready on the table: what it's about, and the two ways in. */
export function OralPanel({ oral, name, consented, allowance, plans, pictures, heading: H = "h2", open, offer }: { offer: OralOffer | null; oral: Oral; name: string; consented: boolean; allowance: OralAllowance; plans: string; pictures: string[][]; heading?: "h1" | "h2"; /** A link to its own page. */ open?: string }) {
  const { lang, course, issue, extracts, outline } = oral;
  return (
    <section className="oral-table overflow-hidden grid lg:grid-cols-[1.1fr_1fr] gap-x-xl gap-y-lg p-lg md:p-xl !pb-0" aria-label={issue}>
      <div className="flex flex-col items-start gap-md lg:pb-xl">
        <p className="-mb-sm text-label-lg font-semibold text-[#c3c7d3]">{courseName(lang, course)}</p>
        <H className="text-[clamp(1.75rem,3.4vw,2.6rem)] leading-[1.12] font-semibold tracking-[-0.03em] text-balance">{issue}</H>
        <SitOral id={oral.id} setup={{ name, lang, course, issue, extracts, outline }} pictures={pictures} consented={consented} allowance={allowance} plans={plans} offer={offer} />
        <p className="mt-auto text-label-md text-[#a7adbd]">
          {allowanceText(allowance)}
          {(open || outline.length === 0) && " · "}
          <Link href={open ?? `/oral/${oral.id}/edit`} className="font-semibold text-[#f3ead8] underline underline-offset-4 hover:text-white">
            {open ? "Your texts and feedback" : outline.length === 0 ? isB(course) ? "Add notes" : "Add your outline first" : ""}
          </Link>
        </p>
      </div>
      <div className={`grid ${isB(course) ? "grid-cols-1 max-w-[24rem] w-full mx-auto" : "grid-cols-2"} gap-md h-[11rem] lg:h-[19.5rem] lg:pt-sm`} aria-hidden="true">
        {extracts.map((e, i) => (
          <div key={i} className={`oral-sheet overflow-hidden p-md h-[17rem] lg:h-[24rem] ${i ? "rotate-[1.5deg] mt-md" : "rotate-[-2deg]"}`}>
            <p className="text-label-md text-[#596177] truncate">{course === "b_sl" ? "Your picture" : e.by || `Text ${i + 1}`}</p>
            <p className="font-semibold text-[1.02rem] leading-snug line-clamp-2">{e.title}</p>
            {e.visual && pictures[i]?.[0] ? (
              // eslint-disable-next-line @next/next/no-img-element -- the student's own page, from a private address
              <img src={pictures[i][0]} alt="" className="mt-sm w-full rounded-[2px]" />
            ) : (
              <p className="oral-lines pt-sm text-[0.82rem]">{e.text.slice(0, 420)}</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
