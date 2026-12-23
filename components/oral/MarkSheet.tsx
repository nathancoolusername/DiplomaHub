import { PenScore, hand } from "@/components/home/marked/pen";
import { criteriaFor, maxOf, range, type OralMarks } from "@/lib/oral/report";
import type { OralCourse } from "@/lib/oral/types";
import { BandLine } from "./Bands";

/** The examiner's mark sheet, on white paper. `marks` null: still being marked. */
export function MarkSheet({ marks, course = "langlit" }: { marks: OralMarks | null; course?: OralCourse }) {
  const criteria = criteriaFor(course);
  const low = marks?.reduce((n, m) => n + m.low, 0) ?? 0;
  const high = marks?.reduce((n, m) => n + m.high, 0) ?? 0;
  return (
    <section className="oral-sheet @container w-full p-lg md:p-xl flex flex-col gap-md text-left" aria-label="Your mark" aria-live="polite">
      <div className="flex items-end justify-between gap-x-md @max-2xl:flex-wrap min-h-[3.4rem]">
        <div>
          <h2 className="text-[1.35rem] font-semibold tracking-[-0.02em]">{marks ? "Your mark" : "Your mark sheet"}</h2>
          <p className="text-label-md text-[#596177]">{marks ? "An estimate, to help you improve" : "Being marked now. It takes a minute or two."}</p>
        </div>
        {marks && (
          <PenScore delay={criteria.length * 450 + 300} className="!text-[#d93a2f] text-[2.5rem] @2xl:text-[3.2rem] whitespace-nowrap -rotate-3 tabular-nums">
            {range(low, high)}/{maxOf(criteria)}
          </PenScore>
        )}
      </div>
      <ul className="flex flex-col">
        {criteria.map((c, i) => {
          const m = marks?.find((x) => x.id === c.id);
          return (
            <li key={c.id} className="grid grid-cols-[1.75rem_1fr_auto] @2xl:grid-cols-[1.75rem_15rem_1fr_4rem] items-center gap-x-sm gap-y-0.5 py-2 border-t border-[#dfdccf]">
              <span className="text-label-md font-semibold text-[#596177]">{c.id}</span>
              <span className="text-body-md">{c.name}</span>
              <span className="@max-2xl:order-last @max-2xl:col-span-3">
                <BandLine ink low={m?.low ?? null} high={m?.high ?? null} delay={i * 450} max={c.max} />
              </span>
              <span className={`${hand} text-[1.6rem] leading-none text-right tabular-nums text-[#d93a2f]`}>
                {m && (
                  <PenScore delay={i * 450 + 400} className="!text-[#d93a2f]">
                    {range(m.low, m.high)}
                  </PenScore>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
