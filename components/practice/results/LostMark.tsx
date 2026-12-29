"use client";

import { useState } from "react";
import type { AttemptResult } from "@/lib/data/types";
import { AskBroButton } from "@/components/shared/bro/AskBroButton";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { QuestionFigures } from "@/components/shared/QuestionFigures";
import { pressQuiet, sm } from "@/components/design/kit";
import { hand, PenMark } from "@/components/home/marked/pen";
import { partHeading } from "../player/question-format";
import { McqReview } from "./McqReview";

type Item = AttemptResult["items"][number];

/**
 * The lost marks, one question at a time and already open: what they put, what
 * was wanted, and why. Essays are left to the list below (criteria, not points).
 */
export function LostMarks({ result, isPro }: { result: AttemptResult; isPro: boolean }) {
  const lost = result.items
    .map((item, i) => ({ item, n: i + 1 }))
    .filter(({ item }) => item.question.type !== "extended" && (item.answer.marksAwarded ?? 0) < item.question.totalMarks);
  const [at, setAt] = useState(0);
  if (!lost.length) return null;
  const { item, n } = lost[Math.min(at, lost.length - 1)];
  const { question, answer } = item;

  return (
    <div className="border-t border-outline-variant pt-md flex flex-col gap-md">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <h3 className="flex items-center gap-xs text-body-lg font-semibold text-on-surface">
          <PenMark right={false} size={22} /> Question {n}
          <span className={`${hand} text-[1.4rem] leading-none text-pen tabular-nums ml-xs`}>
            {answer.marksAwarded ?? 0}/{question.totalMarks}
          </span>
        </h3>
        <AskBroButton attemptId={result.attempt.id} questionId={question.id} label={`Question ${n}`} isPro={isPro} />
      </div>
      {/* key: the working folds shut again on the next question. */}
      <Why key={question.id} item={item} />
      {lost.length > 1 && (
        <div className="flex items-center gap-sm">
          <button type="button" onClick={() => setAt((at + 1) % lost.length)} className={`${pressQuiet} ${sm} cursor-pointer`}>
            {at + 1 < lost.length ? "Next lost mark" : "Back to the first"}
          </button>
          <span className="text-label-md text-on-surface-variant tabular-nums" aria-live="polite">
            {at + 1} of {lost.length}
          </span>
        </div>
      )}
    </div>
  );
}

function Why({ item }: { item: Item }) {
  const { question, answer, markscheme } = item;
  const mcq = question.type === "mcq";
  return (
    <div className="flex flex-col gap-md text-body-md text-on-surface min-w-0">
      {question.stemMd && <MathMarkdown>{question.stemMd}</MathMarkdown>}
      <QuestionFigures figures={question.figures} />
      {mcq ? (
        <>
          {question.parts[0]?.textMd && <MathMarkdown>{question.parts[0].textMd}</MathMarkdown>}
          {question.options && <McqReview options={question.options} selected={answer.selectedOption} correct={markscheme.correctOption} />}
          {markscheme.workedSolutionMd && (
            <div className="flex flex-col gap-xs">
              <p className="text-label-md font-semibold">Why it&apos;s {markscheme.correctOption}</p>
              <MathMarkdown>{markscheme.workedSolutionMd}</MathMarkdown>
            </div>
          )}
        </>
      ) : (
        <>
          {markscheme.parts.map((ms) => {
            const ticked = new Set(answer.tickedPoints[ms.label] ?? []);
            const missed = ms.markPoints.filter((_, i) => !ticked.has(i));
            if (!missed.length) return null;
            const part = question.parts.find((p) => p.label === ms.label);
            const wrote = answer.partAnswers[ms.label]?.trim();
            return (
              <div key={ms.label} className="flex flex-col gap-sm">
                {part?.textMd && (
                  <div className="flex items-start gap-sm">
                    {ms.label !== "whole" && <span className="font-semibold">{partHeading(ms.label)}</span>}
                    <div className="flex-1 min-w-0">
                      <MathMarkdown>{part.textMd}</MathMarkdown>
                    </div>
                  </div>
                )}
                {wrote && (
                  <div className="rounded-lg bg-surface-container-low px-md py-sm">
                    <p className="text-label-sm text-on-surface-variant">You wrote</p>
                    <p className="whitespace-pre-wrap">{wrote}</p>
                  </div>
                )}
                <div className="flex flex-col gap-xs">
                  <p className="text-label-md font-semibold">{missed.length === 1 ? "The mark you missed" : "The marks you missed"}</p>
                  <ul className="flex flex-col gap-xs">
                    {missed.map((p, i) => (
                      <li key={i} className="flex items-start gap-sm">
                        <span className="w-10 shrink-0 font-mono text-label-md font-bold text-pen">{p.code}</span>
                        <span className="flex-1 min-w-0">
                          <MathMarkdown inline>{p.text}</MathMarkdown>
                          {p.note && (
                            <MathMarkdown inline className="block text-label-md text-on-surface-variant">
                              {p.note}
                            </MathMarkdown>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            );
          })}
          {markscheme.workedSolutionMd && (
            <details>
              <summary className="text-label-lg font-semibold text-primary cursor-pointer">See the full working</summary>
              <div className="pt-sm">
                <MathMarkdown>{markscheme.workedSolutionMd}</MathMarkdown>
              </div>
            </details>
          )}
        </>
      )}
    </div>
  );
}
