"use client";

import { useState } from "react";
import { Info } from "lucide-react";
import { CRITERIA, KIND, MAX, PRIORITIES, TOTAL } from "./sample-review-data";

// A real DiplomaPro review (a Maths AA HL IA, shared by its author), shown on
// the signed-out /pro page. Quotes are short excerpts only: the IA itself is
// never published, so it can't turn up in a similarity check against its author.

export function SampleReview() {
  const [selected, setSelected] = useState("E");
  const c = CRITERIA.find((x) => x.id === selected) ?? CRITERIA[0];

  return (
    <div className="rounded-xl bg-surface-container-lowest border border-outline-variant p-md md:p-lg grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-lg">
      <div className="flex flex-col gap-md min-w-0">
        <div className="flex flex-col gap-xs">
          <p className="text-label-sm font-semibold text-on-surface-variant">Maths AA HL IA · Draft 1 · 17 pages</p>
          <p className="font-semibold tracking-[-0.02em] text-body-lg text-on-surface">Optimising the release angle for maximum range of a projectile on a sloped surface</p>
        </div>
        <div>
          <p className="text-label-md text-on-surface-variant">Estimated mark</p>
          <p className="font-semibold tracking-[-0.02em] text-display-lg text-primary tabular-nums leading-none">
            {TOTAL}
            <span className="text-headline-md text-on-surface-variant"> / {MAX}</span>
          </p>
        </div>
        <ul className="flex flex-col gap-xs" role="radiogroup" aria-label="Criteria">
          {CRITERIA.map((x) => {
            const on = x.id === selected;
            return (
              <li key={x.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setSelected(x.id)}
                  className={`w-full text-left rounded-xl px-sm py-xs flex flex-col gap-1 border transition-colors cursor-pointer ${
                    on ? "border-primary bg-surface-container-low" : "border-transparent hover:bg-surface-container-low"
                  }`}
                >
                  <span className="flex items-baseline justify-between gap-sm">
                    <span className="text-label-md font-semibold text-on-surface">
                      {x.id}. {x.name}
                    </span>
                    <span className="text-label-md font-bold text-primary tabular-nums shrink-0">
                      {x.mark}
                      <span className="font-normal text-on-surface-variant">/{x.max}</span>
                    </span>
                  </span>
                  <span className="h-1.5 rounded-full bg-surface-container overflow-hidden" aria-hidden="true">
                    <span className="block h-full bg-primary rounded-full" style={{ width: `${(x.mark / x.max) * 100}%` }} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-col gap-xs">
          <p className="text-label-md font-semibold text-on-surface">Your next three changes</p>
          <ol className="flex flex-col gap-xs">
            {PRIORITIES.map((p, i) => (
              <li key={p.title} className="text-body-md text-on-surface-variant">
                <span className="font-semibold text-on-surface">{i + 1}.</span> {p.title} <span className="text-label-sm">({p.criterion})</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="flex flex-col gap-md min-w-0" aria-live="polite">
        <div className="flex flex-col gap-sm">
          <h3 className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">
            {c.id}. {c.name}{" "}
            <span className="text-primary tabular-nums">
              {c.mark}
              <span className="text-body-md text-on-surface-variant">/{c.max}</span>
            </span>
          </h3>
          <p className="text-body-md text-on-surface">{c.why}</p>
          <div className="grid sm:grid-cols-2 gap-sm">
            <Points title="What works" items={c.works} />
            <Points title="To raise it" items={c.raise} />
          </div>
        </div>
        <div className="flex flex-col gap-sm">
          <p className="text-label-md font-semibold text-on-surface">Pinned to the pages</p>
          <ul className="flex flex-col gap-sm">
            {c.comments.map((m) => (
              <li key={m.quote} className="rounded-xl border border-outline-variant p-sm md:p-md flex flex-col gap-xs">
                <div className="flex items-center gap-sm">
                  <span className={`rounded-full px-sm py-0.5 text-label-sm font-semibold ${KIND[m.kind].className}`}>{KIND[m.kind].label}</span>
                  <span className="text-label-sm text-on-surface-variant">Page {m.page}</span>
                </div>
                <blockquote className="border-l-2 border-primary pl-sm text-label-md italic text-on-surface-variant">&ldquo;{m.quote}&rdquo;</blockquote>
                <p className="text-body-md text-on-surface">{m.comment}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-label-sm text-on-surface-variant flex gap-xs">
          <Info size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
          A real review, lightly shortened. 20 comments in all, each highlighted on the PDF itself. Bro asks questions instead of rewriting your work.
        </p>
      </div>
    </div>
  );
}

function Points({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl bg-surface-container-low p-sm flex flex-col gap-0.5">
      <p className="text-label-md font-semibold text-on-surface">{title}</p>
      <ul className="list-disc pl-md text-body-md text-on-surface-variant flex flex-col gap-0.5">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}
