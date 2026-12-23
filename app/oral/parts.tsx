import Link from "next/link";
import { hand } from "@/components/home/marked/pen";
import { Paper } from "@/components/design/Paper";
import { h1, h2, h3, md, pageLede, press } from "@/components/design/kit";
import { SetPicker } from "@/components/oral/SetPicker";
import { MarkSheet } from "@/components/oral/MarkSheet";
import { OralPage, sittingName, sittingState } from "@/components/oral/pages";
import { RoomScene } from "@/components/oral/RoomScene";
import type { Oral } from "@/lib/data/supabase/orals";
import { EXAMPLE_MARKS } from "@/lib/oral/example";
import { courseName } from "@/lib/oral/langs";
import type { OralLang } from "@/lib/oral/types";

// The pieces of /oral, apart from the page so /dev/oral can show them.

export function ReadyMade({ canUse, lang = "en" }: { canUse: boolean; lang?: OralLang }) {
  return (
    <section className="flex flex-col gap-md" aria-labelledby="ready">
      <div className="flex flex-col gap-xs">
        <h2 id="ready" className={h2}>
          Nothing to hand? Borrow ours
        </h2>
        <p className="text-body-md text-on-surface-variant max-w-[42rem]">Texts and pictures you haven&apos;t prepared are good training for the questions.</p>
      </div>
      <SetPicker start={lang} canUse={canUse} />
    </section>
  );
}

export function SignedOut() {
  const cta = (
    <Link href="/signup?next=/oral" className={`${press} ${md} self-start`}>
      Try a free 2-minute warm-up
    </Link>
  );
  return (
    <OralPage>
      <header className="grid lg:grid-cols-[1.1fr_1fr] gap-xl items-center pb-xl">
        <div className="flex flex-col gap-lg">
          <h1 className={`${h1} text-balance`}>Sit your oral before it counts.</h1>
          <p className={pageLede}>
            Bring your own texts, or a picture for Language B. Talk, then answer an examiner who was listening. A full oral comes back marked on every criterion. In English, French, Spanish and German, Language A and B.
          </p>
          {cta}
          <p className="text-label-md text-on-surface-variant">Free account, no card. Full orals, with the marks, come with DiplomaPro.</p>
        </div>
        <RoomScene />
      </header>

      <section className="grid gap-lg md:grid-cols-3 pb-xl" aria-label="How it works">
        {[
          { t: "Photograph your texts", d: "A photo, a screenshot or a PDF of each page. For Language B at SL, the picture you'll present. Nobody types out an extract." },
          { t: "Talk, like on the day", d: "No buttons to hold. The examiner stays quiet while you present, then asks about what you actually said, in the language of your oral." },
          { t: "Get it back marked", d: "A mark for each criterion, and red pen on your own sentences. In Language B, better ways to say them too. Then talk it through with Bro." },
        ].map((x, i) => (
          <div key={x.t} className="flex flex-col gap-xs">
            <span className={`${hand} text-pen text-[2.2rem] leading-none`} aria-hidden="true">
              {i + 1}
            </span>
            <h2 className={h3}>{x.t}</h2>
            <p className="text-body-md text-on-surface-variant">{x.d}</p>
          </div>
        ))}
      </section>

      <section className="oral-table p-md md:p-xl grid lg:grid-cols-[1fr_1.7fr] gap-lg items-center" aria-labelledby="sheet">
        <div className="flex flex-col gap-sm p-sm">
          <h2 id="sheet" className="text-headline-lg font-semibold tracking-[-0.02em]">
            The mark, criterion by criterion
          </h2>
          <p className="text-body-md text-[#c3c7d3]">Marked against the official criteria from what you said. This one is an example.</p>
        </div>
        <MarkSheet marks={EXAMPLE_MARKS} />
      </section>
      <div className="pt-xl">
        <ReadyMade canUse={false} />
      </div>
    </OralPage>
  );
}

/** Every oral they've set up, as a pile of papers with the mark in red. */
export function OralList({ orals }: { orals: Oral[] }) {
  return (
      <section className="flex flex-col gap-md pt-md" aria-labelledby="yours">
        <h2 id="yours" className={h2}>
          Your orals
        </h2>
        <ul className="grid gap-md sm:grid-cols-2">
          {orals.map((o) => {
            const last = o.sittings[0];
            const marked = o.sittings.find((s) => s.report);
            return (
              <li key={o.id}>
                <Link href={`/oral/${o.id}`} className="group block h-full">
                  <Paper className="h-full py-lg pr-lg flex flex-col gap-xs group-hover:border-on-surface-variant transition-colors">
                    <span className="flex items-start justify-between gap-md">
                      <span className="flex flex-col gap-0.5">
                        <span className="text-label-md text-on-surface-variant">{courseName(o.lang, o.course)}</span>
                        <span className={h3}>{o.issue}</span>
                      </span>
                      {marked && <span className={`${hand} text-pen text-[2.1rem] leading-none tabular-nums shrink-0 -rotate-3`}>{sittingState(marked)}</span>}
                    </span>
                    <span className="text-body-md text-on-surface-variant">{o.extracts.map((e) => e.title).filter((t) => t !== o.issue).join(" and ")}</span>
                    <span className="mt-auto pt-sm text-label-md text-on-surface-variant">
                      {last ? `${sittingName(last)}${last.report ? "" : `: ${sittingState(last).toLowerCase()}`}` : "Not sat yet"}
                    </span>
                  </Paper>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
  );
}
