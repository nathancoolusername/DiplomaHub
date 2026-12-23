import { Paper } from "./Paper";
import { hand } from "@/components/home/marked/pen";
import { COMMENT_COUNT, CRITERIA, MAX, TOTAL } from "@/components/pro/sample-review-data";

/** The real Maths IA review's marks, written on the page in red pen (the /pro and /review heroes). */
export function ReviewExcerpt() {
  return (
    <div className="relative w-full max-w-[28rem] mx-auto lg:mx-0 lg:ml-auto">
      <span className={`${hand} absolute -top-lg right-md text-pen text-[2.6rem] leading-none rotate-[-6deg] z-10`} data-score aria-hidden="true">
        {TOTAL}/{MAX}
      </span>
      <Paper raised className="pr-lg py-lg flex flex-col gap-md" as="figure">
        <figcaption className="flex flex-col gap-0.5">
          <span className="text-label-sm font-semibold text-on-surface-variant">An excerpt from a real review</span>
          <span className="font-semibold text-on-surface">Maths AA HL IA · Draft 1, shared by its author</span>
        </figcaption>
        <ul className="flex flex-col">
          {CRITERIA.map((c) => (
            <li key={c.id} className="flex items-baseline gap-sm py-2 border-b border-outline-variant last:border-0">
              <span className="text-label-md font-semibold text-on-surface-variant w-4">{c.id}</span>
              <span className="flex-1 text-body-md text-on-surface">{c.name}</span>
              <span className={`${hand} text-pen text-[1.35rem] leading-none tabular-nums`}>
                {c.mark}/{c.max}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-label-md text-on-surface-variant">
          Plus {COMMENT_COUNT} comments on the exact lines, a reason for every mark, and the three changes worth the most.
        </p>
      </Paper>
    </div>
  );
}
