"use client";

import { useState } from "react";
import { ArrowRight, Camera, CheckCheck, Eye, Lock } from "lucide-react";
import type { AttemptAnswer, Markscheme, Question } from "@/lib/data/types";
import { tickedMarks } from "@/lib/practice/marking";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { ProGate } from "@/components/shared/ProUpsell";
import { Switch } from "@/components/shared/Switch";
import { MarkPointList } from "../MarkPointList";
import type { PhotoPart } from "@/lib/practice/photo-marks";
import { BroComment } from "../results/BroComment";
import { PaperNote } from "./PaperNote";
import { PhotoBox, type PhotoJob } from "./PhotoBox";
import { partHeading } from "./question-format";

/**
 * Structured short answer: an optional box per part (or "on paper"), then
 * the markscheme as tick boxes that tally the marks. Marking here, during
 * the set, is the main path: once there's an answer the student is nudged to
 * mark it now, and the ticks count when the set is finished (no separate
 * marking step for questions marked here).
 */
export function ShortAnswer({
  question,
  answer,
  markscheme,
  timed,
  isPro,
  revealing,
  onChange,
  onReveal,
  onAskBro,
  hasPro,
  photo,
  done,
}: {
  question: Question;
  answer: AttemptAnswer;
  markscheme: Markscheme | null;
  timed: boolean;
  isPro: boolean;
  revealing: boolean;
  onChange: (patch: Partial<AttemptAnswer>) => void;
  onReveal: () => void;
  /** Opens Bro on this question with a request (saves the answer first). Absent in timed sets. */
  onAskBro?: (prompt: string) => void;
  /** Whether Bro marks their photos. */
  hasPro: boolean;
  /** Marking this answer from a photo, here. Absent in timed sets. `read`: what Bro made of an earlier one. */
  photo?: { job?: PhotoJob; left: number | null; /** Typed sets left this month; 0: they mark it themselves. */ typedLeft: number | null; read?: Record<string, PhotoPart>; onMark: (shots: string[]) => void; /** Forget a failed one. */ onClear: () => void };
  /** Shown under the ticks once the markscheme is open: carries on to the next question, or to results. */
  done?: { label: string; onClick: () => void; disabled?: boolean };
}) {
  const [showSolution, setShowSolution] = useState(false);
  // On paper the photo box is out from the start; otherwise the camera button opens it. Null: they haven't said.
  const [boxChoice, setBoxChoice] = useState<boolean | null>(null);
  const read = photo?.read;
  const boxOpen = !!photo && hasPro && (!!photo.job?.shots.length || (boxChoice ?? (answer.onPaper && !markscheme)));
  const single = question.parts.length === 1;
  // Something to mark: typed in a box, or answering on paper.
  const hasWork = answer.onPaper || Object.values(answer.partAnswers).some((t) => t?.trim());

  const typedJob = photo?.job && !photo.job.shots.length ? photo.job : undefined;
  const typedMarking = !!typedJob && !typedJob.error;
  // Pro: Bro marks what they typed. They tick their own only when its markings are used up.
  const byBro = !!photo && hasPro && photo.typedLeft !== 0 && !answer.onPaper;

  const toggleTick = (label: string, i: number) => {
    const current = answer.tickedPoints[label] ?? [];
    const next = current.includes(i) ? current.filter((x) => x !== i) : [...current, i].sort((a, b) => a - b);
    onChange({ tickedPoints: { ...answer.tickedPoints, [label]: next } });
  };

  return (
    <div className="flex flex-col gap-lg">
      <ol className="flex flex-col gap-lg">
        {question.parts.map((part) => (
          <li key={part.label} className="flex flex-col gap-sm">
            <div className="flex items-start gap-md">
              {!single && <span className="font-semibold text-on-surface shrink-0">{partHeading(part.label)}</span>}
              <div className="flex-1 text-body-lg text-on-surface min-w-0">
                <MathMarkdown>{part.textMd}</MathMarkdown>
              </div>
              <span className="shrink-0 font-semibold text-on-surface tabular-nums">[{part.marks}]</span>
            </div>
            {!answer.onPaper && (
              <textarea
                value={answer.partAnswers[part.label] ?? ""}
                onChange={(e) => onChange({ partAnswers: { ...answer.partAnswers, [part.label]: e.target.value } })}
                placeholder="Type your answer, or answer on paper"
                aria-label={`Answer ${single ? "" : partHeading(part.label)}`}
                rows={3}
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-md py-sm text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-2 focus:outline-primary resize-y"
              />
            )}
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-md">
        <Switch checked={answer.onPaper} onChange={(onPaper) => onChange({ onPaper })} label="I'm answering on paper" />

        {photo && !boxOpen && !typedMarking && (
          <ProGate
            isPro={hasPro}
            feature="Photo marking"
            onClick={() => setBoxChoice(true)}
            className="rounded-lg border border-primary text-primary px-md py-xs text-label-md font-semibold hover:bg-primary-fixed"
          >
            <Camera size={16} aria-hidden="true" /> {read ? "Add another photo" : "Mark it from a photo"}
          </ProGate>
        )}

        {timed ? (
          <span className="inline-flex items-center gap-xs text-label-md text-on-surface-variant">
            <Lock size={14} aria-hidden="true" /> Markschemes unlock when you finish the set
          </span>
        ) : (
          !markscheme &&
          (hasWork && byBro ? (
            <button
              type="button"
              onClick={() => photo.onMark([])}
              disabled={typedMarking || revealing}
              className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-xs text-label-md font-semibold hover:bg-primary/90 cursor-pointer disabled:opacity-60"
            >
              <CheckCheck size={14} aria-hidden="true" /> {typedMarking ? "Bro is marking it…" : "Grade with Bro"}
            </button>
          ) : hasWork && !answer.onPaper ? (
            <button
              type="button"
              onClick={onReveal}
              disabled={revealing}
              className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-xs text-label-md font-semibold hover:bg-primary/90 cursor-pointer disabled:opacity-50"
            >
              <CheckCheck size={14} aria-hidden="true" /> {revealing ? "Loading…" : "Mark it now"}
            </button>
          ) : (
            <button
              type="button"
              onClick={onReveal}
              disabled={revealing}
              className="inline-flex items-center gap-xs rounded-lg border border-primary text-primary px-md py-xs text-label-md font-semibold hover:bg-primary-fixed cursor-pointer disabled:opacity-50"
            >
              <Eye size={14} aria-hidden="true" /> {revealing ? "Loading…" : answer.onPaper ? "Mark it myself" : "Show markscheme"}
            </button>
          ))
        )}

        {!timed && !answer.onPaper && onAskBro && (
          <ProGate
            isPro={isPro}
            feature="Answer checking"
            onClick={() =>
              onAskBro(
                Object.values(answer.partAnswers).some((t) => t?.trim())
                  ? byBro
                    ? "Give me a hint about what's missing from my answer. Don't give me the solution or my marks yet."
                    : "Check my answer against the markscheme. Don't give me the full solution: tell me what's right, what's missing, and which marks I'd get."
                  : "I haven't written anything yet. Give me a hint to get started.",
              )
            }
            className="rounded-lg px-md py-xs text-label-md font-semibold text-on-surface-variant hover:text-primary"
          >
            {byBro ? "Get a hint first" : "Have Bro check my answer"}
          </ProGate>
        )}
      </div>
      {typedJob && (
        <p role="status" className="text-label-md text-on-surface-variant">
          {typedJob.error ? (
            <>
              {typedJob.error}{" "}
              <button type="button" onClick={onReveal} className="font-semibold text-primary hover:underline cursor-pointer">
                Mark it yourself
              </button>
            </>
          ) : (
            "Carry on with the next question if you like."
          )}
        </p>
      )}
      {boxOpen && (
        <PhotoBox
          job={photo.job}
          left={photo.left}
          onMark={(shots) => {
            // Once it's marked the box goes; a failed one stays, with its photos.
            setBoxChoice(false);
            photo.onMark(shots);
          }}
          onClose={() => {
            setBoxChoice(false);
            photo.onClear();
          }}
        />
      )}
      {answer.onPaper && !markscheme && !(photo && hasPro) && <PaperNote isPro={hasPro} />}

      {markscheme && (
        <section className="rounded-xl border border-outline-variant bg-surface-container-low p-md flex flex-col gap-md" aria-label="Markscheme">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold tracking-[-0.02em] text-on-surface">Markscheme</h3>
            <span className="text-label-md font-semibold text-on-surface tabular-nums">
              {tickedMarks(markscheme, answer.tickedPoints)} / {question.totalMarks}
            </span>
          </div>
          <p className="text-label-sm text-on-surface-variant -mt-sm">{read ? "Bro marked this. Change any tick you don't agree with." : "Tick each mark your working earns. Marks in brackets are implied by later correct work."}</p>
          {markscheme.parts.map((part) => (
            <div key={part.label} className="flex flex-col gap-xs">
              {!single && <h4 className="text-label-md font-semibold text-on-surface-variant">{partHeading(part.label)}</h4>}
              <MarkPointList part={part} ticked={answer.tickedPoints[part.label] ?? []} onToggle={(i) => toggleTick(part.label, i)} />
              <BroComment part={read?.[part.label]} />
              {read && !read[part.label] && <p className="px-sm text-label-md text-on-surface-variant">{answer.onPaper ? "Not in your photo." : "No answer here."}</p>}
            </div>
          ))}
          <button
            type="button"
            onClick={() => setShowSolution((s) => !s)}
            className="self-start text-label-md font-semibold text-primary hover:underline cursor-pointer"
          >
            {showSolution ? "Hide full solution" : "Show full solution"}
          </button>
          {showSolution && (
            <div className="text-body-md text-on-surface border-t border-outline-variant pt-sm">
              <MathMarkdown>{markscheme.workedSolutionMd}</MathMarkdown>
            </div>
          )}
          {done && (
            <div className="flex flex-wrap items-center justify-end gap-sm border-t border-outline-variant pt-md">
              <span className="text-label-sm text-on-surface-variant mr-auto">Your ticks are saved and count as this question&apos;s marks.</span>
              <button
                type="button"
                onClick={done.onClick}
                disabled={done.disabled}
                className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:bg-primary/90 cursor-pointer disabled:opacity-60"
              >
                {done.label} <ArrowRight size={14} aria-hidden="true" />
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
