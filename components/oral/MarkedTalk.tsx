"use client";

import { useState } from "react";
import { Paper } from "@/components/design/Paper";
import { h2 } from "@/components/design/kit";
import { hand, PenMark } from "@/components/home/marked/pen";
import { markedOral, type Moment, type Stretch } from "@/lib/oral/marked";
import type { OralTurn } from "@/lib/oral/types";

const SHORT = 26;

/** An unmarked stretch, cut to its edges until they ask for everything. */
function clip(text: string, all: boolean): string {
  const w = text.trim().split(/\s+/);
  return all || w.length <= SHORT * 2 ? text : `${w.slice(0, SHORT).join(" ")} … ${w.slice(-SHORT / 2).join(" ")}`;
}

const Sign = ({ m }: { m: Moment }) =>
  m.kind === "strength" ? (
    <span className="shrink-0" title="Worked well">
      <PenMark right size={22} />
    </span>
  ) : (
    <span className={`${hand} text-pen text-[1.5rem] leading-none w-[22px] text-center shrink-0`} title="Go back to this">
      ?
    </span>
  );

function Comment({ m }: { m: Moment }) {
  return (
    <p className={`flex gap-xs ${hand} text-pen text-[1.2rem] leading-[1.25]`}>
      <Sign m={m} />
      <span>
        <span className="sr-only">{m.kind === "strength" ? "Worked well: " : "Go back to this: "}</span>
        {m.comment}
      </span>
    </p>
  );
}

function Row({ r, all }: { r: Stretch; all: boolean }) {
  if (!r.marks.length) return <p className="text-body-md leading-[1.75] text-on-surface-variant whitespace-pre-line">{clip(r.text, all)}</p>;
  const bits: React.ReactNode[] = [];
  let at = 0;
  r.marks.forEach((m, i) => {
    bits.push(r.text.slice(at, m.from));
    if (m.to > m.from)
      bits.push(
        <mark key={i} className="bg-transparent text-on-surface underline decoration-pen decoration-2 underline-offset-[5px]">
          {r.text.slice(m.from, m.to)}
        </mark>,
      );
    at = m.to;
  });
  bits.push(r.text.slice(at));
  return (
    <div className="grid gap-x-xl gap-y-sm md:grid-cols-[1fr_17rem] items-start">
      <p className="text-body-md leading-[1.75] text-on-surface whitespace-pre-line">{bits}</p>
      <div className="flex flex-col gap-sm max-md:pb-sm">
        {r.marks.map((m, i) => (
          <Comment key={i} m={m.moment} />
        ))}
      </div>
    </div>
  );
}

/** What they said, marked like a script: underlined in red, with the examiner's notes beside it. */
export function MarkedTalk({ talk, turns, moments }: { talk: string; turns: OralTurn[]; moments: Moment[] }) {
  const [all, setAll] = useState(false);
  const m = markedOral(talk, turns, moments);
  const long = [...m.talk, ...m.answers.flatMap((a) => a.rows)].some((r) => !r.marks.length && clip(r.text, false) !== r.text);
  return (
    <Paper as="section" className="py-lg pr-lg md:py-xl md:pr-xl flex flex-col gap-md" aria-labelledby="marked">
      <div className="flex flex-wrap items-baseline justify-between gap-sm">
        <h2 id="marked" className={h2}>
          What you said, marked
        </h2>
        {long && (
          <button type="button" className="text-label-lg font-semibold text-primary hover:underline cursor-pointer" onClick={() => setAll(!all)}>
            {all ? "Just the marked parts" : "Show all of it"}
          </button>
        )}
      </div>
      {m.talk.map((r, i) => (
        <Row key={i} r={r} all={all} />
      ))}
      {m.answers.length > 0 && <h3 className="pt-md border-t border-outline-variant font-semibold text-body-lg text-on-surface">The questions</h3>}
      {m.answers.map((a, i) =>
        a.who === "examiner" ? (
          <p key={i} className="text-body-md font-semibold text-on-surface">
            {a.rows[0].text}
          </p>
        ) : (
          <div key={i} className="flex flex-col gap-sm">
            {a.rows.map((r, k) => (
              <Row key={k} r={r} all={all} />
            ))}
          </div>
        ),
      )}
    </Paper>
  );
}
