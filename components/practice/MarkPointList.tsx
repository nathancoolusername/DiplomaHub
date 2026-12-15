"use client";

import type { PartMarkscheme } from "@/lib/data/types";
import { partMarks } from "@/lib/practice/marking";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { hand, PenMark } from "@/components/home/marked/pen";

/**
 * A part's markscheme as tick boxes (M1, A1, R1 …). Implied marks show in
 * brackets, as on a real IB markscheme. A ticked point gets the examiner's
 * red tick and its code goes red; the tally is written in red pen.
 */
export function MarkPointList({
  part,
  ticked,
  onToggle,
  showAnswer = true,
}: {
  part: PartMarkscheme;
  ticked: number[];
  /** Omit for a read-only list. */
  onToggle?: (index: number) => void;
  showAnswer?: boolean;
}) {
  const possible = part.markPoints.reduce((s, p) => s + p.marks, 0);
  const earned = partMarks(part, ticked);

  return (
    <div className="flex flex-col gap-xs">
      <ul className="flex flex-col gap-xs">
        {part.markPoints.map((point, i) => {
          const on = ticked.includes(i);
          const code = point.implied ? `(${point.code})` : point.code;
          const row = (
            <>
              <span
                aria-hidden="true"
                className={`-mt-0.5 w-6 h-6 shrink-0 rounded-md flex items-center justify-center ${on ? "" : "border border-dashed border-outline"}`}
              >
                {on && <PenMark right size={24} />}
              </span>
              <span className={`w-12 shrink-0 font-mono text-label-md font-bold tabular-nums ${on ? "text-pen" : "text-primary"}`}>{code}</span>
              <span className="flex-1 text-body-md text-on-surface min-w-0">
                <MathMarkdown inline>{point.text}</MathMarkdown>
                {point.note && (
                  <MathMarkdown inline className="block text-label-sm text-on-surface-variant mt-0.5">
                    {point.note}
                  </MathMarkdown>
                )}
              </span>
            </>
          );
          return (
            <li key={i}>
              {onToggle ? (
                <label className="flex items-start gap-sm rounded-lg px-sm py-xs hover:bg-surface-container cursor-pointer">
                  <input type="checkbox" className="sr-only" checked={on} onChange={() => onToggle(i)} />
                  {row}
                </label>
              ) : (
                <div className="flex items-start gap-sm px-sm py-xs">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex items-center justify-between gap-md px-sm text-label-md">
        {showAnswer && part.answerMd ? (
          <span className="text-on-surface-variant">
            Answer: <MathMarkdown inline className="text-on-surface">{part.answerMd}</MathMarkdown>
          </span>
        ) : (
          <span />
        )}
        <span className={`${hand} text-[1.5rem] leading-none text-pen tabular-nums`} aria-live="polite">
          {earned}/{possible} <span className="sr-only">{possible === 1 ? "mark" : "marks"}</span>
        </span>
      </div>
    </div>
  );
}
