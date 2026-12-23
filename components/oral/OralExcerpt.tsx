import { Paper } from "@/components/design/Paper";
import { hand } from "@/components/home/marked/pen";
import { EXAMPLE_MARKS } from "@/lib/oral/example";
import { criteriaFor, maxOf, range } from "@/lib/oral/report";

/** An example oral's marks, written on the page in red pen: the oral next to ReviewExcerpt on /pro. */
export function OralExcerpt() {
  const total = (k: "low" | "high") => EXAMPLE_MARKS.reduce((n, m) => n + m[k], 0);
  return (
    <div className="relative w-full max-w-[28rem] mx-auto lg:mx-0 lg:ml-auto">
      <span className={`${hand} absolute -top-lg right-md text-pen text-[2.6rem] leading-none rotate-[-6deg] z-10`} data-score aria-hidden="true">
        {range(total("low"), total("high"))}/{maxOf(EXAMPLE_MARKS)}
      </span>
      <Paper raised className="pr-lg py-lg flex flex-col gap-md" as="figure">
        <figcaption className="flex flex-col gap-0.5">
          <span className="text-label-sm font-semibold text-on-surface-variant">An example mark sheet</span>
          <span className="font-semibold text-on-surface">English A oral · Owen and a recruitment leaflet</span>
        </figcaption>
        <ul className="flex flex-col">
          {criteriaFor("langlit").map((c) => {
            const m = EXAMPLE_MARKS.find((x) => x.id === c.id)!;
            return (
              <li key={c.id} className="flex items-baseline gap-sm py-2 border-b border-outline-variant last:border-0">
                <span className="text-label-md font-semibold text-on-surface-variant w-4">{c.id}</span>
                <span className="flex-1 text-body-md text-on-surface">{c.name}</span>
                <span className={`${hand} text-pen text-[1.35rem] leading-none tabular-nums`}>
                  {range(m.low, m.high)}/{c.max}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="text-body-md text-on-surface">
          “…he makes them <span className="underline decoration-pen decoration-2 underline-offset-4">old and poor, like nobody wants them</span>.”
          <span className={`block pt-0.5 ${hand} text-pen text-[1.25rem] leading-tight`}>Good: you say what the word does.</span>
        </p>
        <p className="text-label-md text-on-surface-variant">Plus red pen on your own sentences, a reason for every mark, and what to practise out loud next.</p>
      </Paper>
    </div>
  );
}
