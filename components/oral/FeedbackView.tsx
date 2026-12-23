import { Paper } from "@/components/design/Paper";
import { card, h2, h3 } from "@/components/design/kit";
import { hand, PenScore } from "@/components/home/marked/pen";
import { criteriaFor, oralTotal, range, type OralReport } from "@/lib/oral/report";
import { clock, delivery } from "@/lib/oral/speech";
import { isB, type OralCourse, type OralLang, type OralWords } from "@/lib/oral/types";
import { BandLine } from "./Bands";
import { MarkedTalk } from "./MarkedTalk";

function Points({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-0.5">
      <p className="text-label-md font-semibold text-on-surface">{title}</p>
      <ul className="list-disc pl-lg text-body-md text-on-surface-variant flex flex-col gap-0.5">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}

/** The written feedback, as a marked paper: the mark, what to do next, each criterion's band ringed, and their own words with the notes beside them. */
export function FeedbackView({ report, words, course, lang }: { report: OralReport; words: OralWords; course: OralCourse; lang: OralLang }) {
  const total = oralTotal(report);
  const d = delivery(words.talk, words.talkMs, lang);
  const facts = words.talkMs > 0 ? [
    { label: "spoken", value: clock(words.talkMs) },
    ...(d.perMinute ? [{ label: "words a minute", value: String(d.perMinute) }] : []),
    { label: `filler word${d.fillers === 1 ? "" : "s"}`, value: String(d.fillers) },
    { label: "longest pause", value: `${Math.round(words.longestPauseMs / 1000)} s` },
  ] : [];
  return (
    <>
      <Paper as="section" raised className="py-lg pr-lg md:py-xl md:pr-xl flex flex-col gap-lg">
        <div className="flex flex-col-reverse md:flex-row md:items-start justify-between gap-x-xl gap-y-md">
          <p className="text-body-lg text-on-surface max-w-[38rem]">{report.summary}</p>
          <p className="shrink-0 flex flex-col md:items-end gap-xs">
            <PenScore delay={150} className="text-[4rem] md:text-[4.75rem] tabular-nums md:-rotate-3">
              {range(total.low, total.high)}/{total.max}
            </PenScore>
            <span className="text-label-md text-on-surface-variant">Estimated mark</span>
          </p>
        </div>
        {facts.length > 0 && (
          <dl className="flex flex-wrap gap-x-xl gap-y-sm border-t border-outline-variant pt-md">
            {facts.map((f) => (
              <div key={f.label} className="flex items-baseline gap-xs">
                <dd className="text-body-lg font-semibold tabular-nums text-on-surface">{f.value}</dd>
                <dt className="text-label-md text-on-surface-variant">{f.label}</dt>
              </div>
            ))}
          </dl>
        )}
      </Paper>

      {report.priorities.length > 0 && (
        <section className="flex flex-col gap-md" aria-labelledby="next">
          <h2 id="next" className={h2}>
            Do these before your next one
          </h2>
          <ol className="grid gap-md md:grid-cols-3">
            {report.priorities.map((p, i) => (
              <li key={i} className={`${card} p-lg flex flex-col gap-sm`}>
                <h3 className={h3}>{p.title}</h3>
                <p className="text-body-md text-on-surface-variant">{p.detail}</p>
                <p className="mt-auto pt-sm border-t border-outline-variant text-body-md text-on-surface">
                  <span className="block text-label-md font-semibold text-primary">Try it out loud</span>
                  {p.practise}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section aria-labelledby="criteria" className="flex flex-col gap-md">
        <h2 id="criteria" className={h2}>
          Mark by mark
        </h2>
        <div className="grid gap-md md:grid-cols-2">
          {criteriaFor(course).map((info, i) => {
            const c = report.criteria.find((x) => x.id === info.id);
            if (!c) return null;
            return (
              <article key={info.id} className={`${card} p-lg flex flex-col gap-sm`}>
                <div className="flex items-baseline justify-between gap-sm">
                  <h3 className={h3}>
                    {info.id}. {info.name}
                  </h3>
                  <span className={`${hand} text-[2rem] leading-none text-pen tabular-nums shrink-0`}>
                    {range(c.mark_low, c.mark_high)}/{info.max}
                  </span>
                </div>
                <BandLine low={c.mark_low} high={c.mark_high} delay={300 + i * 200} max={info.max} />
                <p className="text-label-md text-on-surface-variant">{info.about}</p>
                <p className="text-body-md text-on-surface">{c.why}</p>
                <Points title="What works" items={c.strengths} />
                <Points title="To raise it" items={c.to_raise} />
              </article>
            );
          })}
        </div>
      </section>

      {report.fixes && report.fixes.length > 0 && (
        <Paper as="section" className="py-lg pr-lg md:py-xl md:pr-xl flex flex-col gap-md" aria-labelledby="fixes">
          <h2 id="fixes" className={h2}>
            Say it like this
          </h2>
          <ul className="flex flex-col divide-y divide-outline-variant" lang={lang}>
            {report.fixes.map((f, i) => (
              <li key={i} className="py-md first:pt-0 last:pb-0 grid gap-x-xl gap-y-xs md:grid-cols-[1fr_1fr]">
                <span className="text-body-md text-on-surface-variant line-through decoration-pen decoration-2">{f.said}</span>
                <span className={`${hand} text-pen text-[1.45rem] leading-[1.2]`}>{f.better}</span>
                <span className="md:col-span-2 text-label-md text-on-surface-variant" lang="en">
                  {f.why}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-label-md text-on-surface-variant">Didn&apos;t say it that way? The microphone may have misheard you. Leave that one.</p>
        </Paper>
      )}

      {(words.talk || words.turns.length > 0) && <MarkedTalk talk={words.talk} turns={words.turns} moments={report.moments} />}
      {report.questions && words.turns.length > 0 && (
        <section className={`${card} p-lg flex flex-col gap-xs`}>
          <h2 className={h3}>{isB(course) ? "The conversation" : "How you handled the questions"}</h2>
          <p className="text-body-md text-on-surface">{report.questions}</p>
        </section>
      )}
      <p className="text-label-md text-on-surface-variant max-w-[42rem]">
        An estimate to help you improve, not a final mark: your teacher and the IB moderators decide. It&apos;s marked from the text of what you said, so {isB(course) ? "your pronunciation isn't part of it, and it counts on the day. A teacher can tell you about that." : "tone and pronunciation aren't part of it."}
      </p>
    </>
  );
}
