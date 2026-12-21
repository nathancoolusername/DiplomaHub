"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { hand } from "@/components/home/marked/pen";
import { COMMENT_COUNT, COMMENT_PAGES, CRITERIA, KIND, MAX, PAGES, PRIORITIES, TOTAL, WORDS } from "./sample-review-data";

// A real DiplomaPro review (a Maths AA HL IA, shared by its author), shown on
// /pro and /review. Made to be tapped rather than read: pick a criterion, tap a
// highlighted line, see what Bro said about it. The full reasons are one tap
// further. Quotes are short excerpts only: the IA itself is never published,
// so it can't turn up in a similarity check against its author.

export function SampleReview() {
  const [selected, setSelected] = useState("E");
  const [open, setOpen] = useState<number | null>(0);
  const c = CRITERIA.find((x) => x.id === selected) ?? CRITERIA[0];
  const left = c.max - c.mark;
  const more = COMMENT_PAGES[c.id].length - c.comments.length;

  return (
    <div className="rounded-xl bg-surface-container-lowest border border-outline-variant p-md md:p-xl flex flex-col gap-lg">
      <div className="flex items-start justify-between gap-md">
        <div className="flex flex-col gap-0.5 min-w-0">
          <p className="text-label-sm font-semibold text-on-surface-variant">A real review · Maths AA HL IA</p>
          <p className="font-semibold text-body-lg text-on-surface">The best angle to throw a ball up a slope</p>
        </div>
        <p className={`${hand} shrink-0 text-pen text-[2.6rem] leading-none -rotate-3`} aria-label={`${TOTAL} out of ${MAX}`}>
          {TOTAL}/{MAX}
        </p>
      </div>

      <dl className="grid grid-cols-3 gap-sm border-y border-outline-variant py-md">
        {[
          [String(COMMENT_COUNT), "comments on exact lines"],
          [WORDS, "words of feedback"],
          [`${CRITERIA.length} of ${CRITERIA.length}`, "marks explained"],
        ].map(([n, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end gap-0.5">
            <dt className="text-label-md text-on-surface-variant">{label}</dt>
            <dd className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface tabular-nums">{n}</dd>
          </div>
        ))}
      </dl>

      <PageMap selected={c.id} name={c.name} />

      <div className="grid grid-cols-5 gap-xs md:gap-sm" role="radiogroup" aria-label="Criteria">
        {CRITERIA.map((x) => {
          const on = x.id === selected;
          return (
            <button
              key={x.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`${x.name}: ${x.mark} out of ${x.max}`}
              onClick={() => {
                setSelected(x.id);
                setOpen(0);
              }}
              className={`min-h-16 rounded-lg border flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors ${
                on ? "border-primary bg-primary/10" : "border-outline-variant hover:border-on-surface-variant"
              }`}
            >
              <span className={`text-label-md font-semibold ${on ? "text-primary" : "text-on-surface-variant"}`}>{x.id}</span>
              <span className={`${hand} text-pen text-[1.5rem] leading-none`}>
                {x.mark}/{x.max}
              </span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-md" aria-live="polite">
        <div className="flex flex-wrap items-baseline justify-between gap-x-md gap-y-xs">
          <span className="font-semibold text-headline-sm text-on-surface">{c.name}</span>
          <span className="text-body-md font-semibold text-pen">
            {left} {left === 1 ? "mark" : "marks"} still to win
          </span>
        </div>
        <ul className="flex flex-col gap-sm">
          {c.comments.map((m, i) => {
            const on = open === i;
            return (
              <li key={m.quote} className={`rounded-lg border transition-colors ${on ? "border-primary/50 bg-surface-container-low" : "border-outline-variant"}`}>
                <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : i)} className="w-full text-left px-md py-sm min-h-12 flex items-center gap-sm cursor-pointer">
                  <span className="flex-1 min-w-0 text-body-md text-on-surface">
                    <mark className="bg-tertiary-container text-on-tertiary-container rounded px-xs box-decoration-clone">&ldquo;{m.quote}&rdquo;</mark>
                  </span>
                  <span className="hidden sm:inline text-label-sm text-on-surface-variant whitespace-nowrap">page {m.page}</span>
                  <ChevronDown size={18} className={`shrink-0 text-on-surface-variant transition-transform ${on ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
                {on && (
                  <div className="demo-step px-md pb-md flex items-start gap-sm">
                    <span className={`shrink-0 mt-0.5 rounded-full px-sm py-0.5 text-label-sm font-semibold ${KIND[m.kind].className}`}>{KIND[m.kind].label}</span>
                    <p className="text-body-md text-on-surface">{m.comment}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        {more > 0 && (
          <p className="text-label-md text-on-surface-variant">
            + {more} more {more === 1 ? "comment" : "comments"} on this criterion in the full review
          </p>
        )}
        <details key={c.id} className="group">
          <summary className="self-start inline-flex items-center gap-xs min-h-11 cursor-pointer list-none text-body-md font-semibold text-primary [&::-webkit-details-marker]:hidden">
            Why {c.mark}/{c.max}, and how to raise it
            <ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="flex flex-col gap-sm pt-xs text-body-md text-on-surface-variant">
            <p>{c.why}</p>
            <ul className="list-disc pl-md flex flex-col gap-0.5">
              {c.raise.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        </details>
      </div>

      <div className="border-t border-outline-variant pt-md flex flex-col gap-xs">
        <p className="text-label-md font-semibold text-on-surface-variant">Then, the three changes worth the most</p>
        <ol className="grid gap-x-lg gap-y-xs md:grid-cols-3">
          {PRIORITIES.map((p, i) => (
            <li key={p.title} className="flex gap-sm text-body-md text-on-surface">
              <span className={`${hand} text-pen text-[1.4rem] leading-none`} aria-hidden="true">
                {i + 1}
              </span>
              {p.title}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** Every page of the IA, one line per comment on it; the picked criterion's are in red. */
function PageMap({ selected, name }: { selected: string; name: string }) {
  const pages = Array.from({ length: PAGES }, (_, i) => i + 1);
  return (
    <div className="flex flex-col gap-sm">
      <p className="text-label-md text-on-surface-variant">
        Where Bro commented, page by page. <span className="font-semibold text-pen">In red: {name}.</span>
      </p>
      <div className="grid grid-cols-9 md:grid-cols-17 gap-1.5" role="img" aria-label={`${name}: comments on pages ${COMMENT_PAGES[selected].join(", ")} of ${PAGES}`}>
        {pages.map((p) => {
          const on = Object.keys(COMMENT_PAGES).filter((id) => COMMENT_PAGES[id].includes(p));
          return (
            <span key={p} className="flex flex-col items-center gap-0.5">
              <span className="w-full aspect-[1/1.35] rounded-[3px] border border-outline-variant bg-surface-container-low flex flex-col justify-center gap-[3px] px-[4px]">
                {on.map((id) => (
                  <span key={id} className={`h-[3px] rounded-full transition-colors ${id === selected ? "bg-pen" : "bg-on-surface-variant/45"}`} />
                ))}
              </span>
              <span className="text-[0.6875rem] leading-none text-on-surface-variant tabular-nums">{p}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
