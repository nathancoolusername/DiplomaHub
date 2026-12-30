"use client";

import { ProNudge } from "@/components/pro/ProNudge";
import { MarksDebrief } from "./MarksDebrief";
import { AskBroButton } from "@/components/shared/bro/AskBroButton";
import { PhotoWork } from "./BroComment";
import { McqReview } from "./McqReview";
import Link from "next/link";
import { useState, useTransition } from "react";
import { ArrowDown, ArrowRight, ArrowUp, Bookmark, CalendarPlus, Check, FileDown, RotateCcw, Shuffle, Trophy, Users } from "lucide-react";
import { Spinner } from "@/components/spinner";
import type { AttemptResult, LeaderboardStanding, StrengthChange } from "@/lib/data/types";
import type { PhotoMarks } from "@/lib/practice/photo-marks";
import { links } from "@/lib/practice/links";
import { formatMinutes } from "@/lib/practice/pace";
import { STRENGTH_LABELS } from "@/lib/practice/strength";
import { redoWrongAction, saveSetAction, scheduleRedoAction, similarSetAction } from "@/app/practice/actions";
import { ScheduleDialog, suggestMinutes } from "@/components/practice/build/ScheduleDialog";
import { ShareButton } from "@/components/codes/ShareButton";
import { ReportQuestion } from "../ReportQuestion";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { QuestionFigures } from "@/components/shared/QuestionFigures";
import { StrengthTile } from "@/components/shared/strength/StrengthTile";
import { Paper } from "@/components/design/Paper";
import { RoomsLink } from "@/components/room/RoomsPromo";
import { kicker } from "@/components/design/kit";
import { hand, PenMark, PenScore } from "@/components/home/marked/pen";

function ChangeTile({ change }: { change: StrengthChange }) {
  const { before, after, subtopic } = change;
  const delta = (after.score ?? 0) - (before.score ?? 0);
  const Arrow = delta > 0.005 ? ArrowUp : delta < -0.005 ? ArrowDown : ArrowRight;
  const tone = delta > 0.005 ? "text-secondary" : delta < -0.005 ? "text-tertiary" : "text-on-surface-variant";
  return (
    <li className="rounded-xl bg-surface-container-low border border-outline-variant p-sm flex flex-col gap-xs min-w-44">
      <p className="text-label-sm text-on-surface truncate" title={`${subtopic.code} ${subtopic.name}`}>
        <span className="font-bold">{subtopic.code}</span> {subtopic.shortName}
      </p>
      <div className="flex items-center gap-xs">
        <StrengthTile code={STRENGTH_LABELS[before.level]} name={subtopic.name} level={before.level} />
        <Arrow size={16} className={tone} aria-label={delta > 0.005 ? "up" : delta < -0.005 ? "down" : "no change"} />
        <StrengthTile code={STRENGTH_LABELS[after.level]} name={subtopic.name} level={after.level} />
      </div>
    </li>
  );
}

export function ResultsView({
  result,
  isPro,
  points = null,
  standing = null,
  squad = null,
  photos = null,
  wonBack = 0,
}: {
  result: AttemptResult;
  isPro: boolean;
  /** Practice points this set earned (null if unknown). */
  points?: number | null;
  standing?: LeaderboardStanding | null;
  /** Their rank this week in their first squad with friends in it. */
  squad?: { id: string; name: string; rank: number; members: number } | null;
  /** What Bro read and said, when it marked the set from photos. */
  photos?: PhotoMarks | null;
  /** Marks lost in earlier sets that this one won back. */
  wonBack?: number;
}) {
  const { marksEarned, marksPossible, items, set } = result;
  const pct = marksPossible ? Math.round((marksEarned / marksPossible) * 100) : 0;
  const wrongCount = items.filter((i) => (i.answer.marksAwarded ?? 0) < i.question.totalMarks).length;
  const [open, setOpen] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, start] = useTransition();
  const [doing, setDoing] = useState<"similar" | "redo" | "save" | null>(null);
  // Which button is working; its spinner shows while `busy` (Redo keeps it until the redirect lands).
  const run = (what: "similar" | "redo" | "save", fn: () => Promise<void>) => {
    setDoing(what);
    start(fn);
  };
  // Schedule a redo (Pro): the ones they lost marks on, or the whole set.
  const [scheduling, setScheduling] = useState(false);
  const [redoWhich, setRedoWhich] = useState<"similar" | "wrong" | "all">(wrongCount > 0 ? "similar" : "all");
  const [scheduleBusy, startSchedule] = useTransition();
  const [scheduleError, setScheduleError] = useState<string | null>(null);
  const [scheduled, setScheduled] = useState<string | null>(null);
  const wrongMarks = items.filter((i) => (i.answer.marksAwarded ?? 0) < i.question.totalMarks).reduce((n, i) => n + i.question.totalMarks, 0);
  const scheduleRedo = (slot: { title: string; startAt: string; endAt: string }) =>
    startSchedule(async () => {
      setScheduleError(null);
      try {
        const r = await scheduleRedoAction(result.attempt.id, redoWhich, slot);
        const when = new Date(slot.startAt).toLocaleString("en-GB", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
        setScheduled(`“${r.title}” is on your Hub for ${when}.`);
        setScheduling(false);
      } catch (e) {
        setScheduleError(e instanceof Error ? e.message : "Couldn't schedule it");
      }
    });

  return (
    <div className="max-w-[1000px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-lg">
      {/* Score: the front of a marked paper, the total in the examiner's red pen. */}
      <Paper as="section" raised className="py-lg pr-lg md:py-xl md:pr-xl flex flex-wrap items-end justify-between gap-lg">
        <div className="flex flex-col gap-xs min-w-0">
          <p className={kicker}>Your result</p>
          <h1 className="text-headline-md font-semibold tracking-[-0.02em] text-on-surface">{set.title}</h1>
          <p className="flex items-baseline gap-md tabular-nums">
            <PenScore className="text-[4rem] md:text-[4.75rem]">
              {marksEarned}/{marksPossible}
            </PenScore>
            <PenScore delay={520} className="text-[2rem]">{pct}%</PenScore>
            <span className="sr-only">
              {marksEarned} of {marksPossible} marks, {pct}%
            </span>
          </p>
        </div>
        <div className="text-right">
          <p className="text-body-lg text-on-surface tabular-nums">{formatMinutes(result.timeTakenS)}</p>
          <p className="text-label-md text-on-surface-variant">exam pace {formatMinutes(result.examPaceS)}</p>
        </div>
      </Paper>

      {wonBack > 0 && (
        <p className="-mt-sm self-start inline-flex items-center gap-sm rounded-lg border border-pen/30 bg-surface-container-lowest px-md py-sm text-body-md font-semibold text-on-surface">
          <PenMark right size={24} /> You won back {wonBack} lost {wonBack === 1 ? "mark" : "marks"} in this set.
        </p>
      )}

      {/* What the set was for: where the marks went, why, and 3 more on it. */}
      <MarksDebrief result={result} isPro={isPro} />

      {points !== null && (
        <Link
          href="/leaderboard"
          className="self-start inline-flex flex-wrap items-center gap-sm rounded-full bg-secondary-container text-on-secondary-container px-md py-xs text-label-md font-semibold hover:opacity-90"
        >
          <Trophy size={14} aria-hidden="true" /> +{points} points
          {standing?.rank && !standing.hidden ? ` · #${standing.rank} this week` : ""}
        </Link>
      )}
      {points !== null && squad && (
        <Link
          href={`/squads/${squad.id}`}
          className="self-start inline-flex items-center gap-xs rounded-full border border-outline-variant px-md py-xs text-label-md font-semibold text-on-surface hover:border-primary hover:text-primary"
        >
          <Users size={14} aria-hidden="true" /> #{squad.rank} of {squad.members} in {squad.name}
        </Link>
      )}

      {/* What changed */}
      <section className="rounded-xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md">
        <h2 className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">What changed</h2>
        {result.isFirstResult && (
          <p className="text-body-md text-on-surface-variant">
            Each tile is a topic this set touched: its level before the set, then after. Five answered questions in a topic shows your level.
          </p>
        )}
        <ul className="flex flex-wrap gap-sm">
          {result.strengthChanges.map((c) => (
            <ChangeTile key={c.subtopic.id} change={c} />
          ))}
        </ul>
      </section>

      {!isPro && marksPossible - marksEarned > 0 && (
        <ProNudge
          spot="practice"
          title={`${marksPossible - marksEarned} mark${marksPossible - marksEarned === 1 ? "" : "s"} dropped. Want to go through them?`}
          body="Tap Ask Bro on a question below: it's free to try today. With Pro, Bro takes you through every question you lost marks on, hints first, and plans a redo."
        />
      )}

      {/* Questions */}
      <section className="rounded-xl bg-surface-container-lowest border border-outline-variant overflow-hidden">
        <h2 className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface p-lg pb-sm">Questions</h2>
        {photos && <p className="px-lg pb-sm text-body-md text-on-surface-variant">Bro marked your written answers{Object.keys(photos.essays).length > 0 && ", and essay marks are its estimate"}. Open a question to see what it said.</p>}
        <ol>
          {items.map(({ question, subtopic, partSubtopics, answer, markscheme }, i) => {
            const topics = [...new Map([subtopic, ...Object.values(partSubtopics ?? {})].map((s) => [s.code, s])).values()];
            const earned = answer.marksAwarded ?? 0;
            const full = earned >= question.totalMarks;
            const isOpen = open === question.id;
            return (
              <li key={question.id} className="border-t border-outline-variant">
                <div className="flex items-center gap-md px-lg py-sm">
                  <span className="w-7 text-label-md text-on-surface-variant tabular-nums">{i + 1}</span>
                  <span className="flex-1 min-w-0 text-body-md text-on-surface truncate" title={topics.map((s) => `${s.code} ${s.name}`).join(", ")}>
                    <span className="font-semibold">{topics.map((s) => s.code).join(" + ")}</span> {topics.length > 1 ? "Mixed topics" : subtopic.shortName}
                  </span>
                  {/* The examiner's mark: a tick for full marks, a cross for none, and the score in red pen. */}
                  <span className="flex items-center gap-xs shrink-0">
                    {(full || earned === 0) && <PenMark right={full} size={22} />}
                    <span className={`${hand} text-[1.4rem] leading-none text-pen tabular-nums w-12 text-right`}>
                      {earned}/{question.totalMarks}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : question.id)}
                    aria-expanded={isOpen}
                    className="text-label-md font-semibold text-primary hover:underline cursor-pointer w-14 text-right"
                  >
                    {isOpen ? "Hide" : "Explain"}
                  </button>
                </div>
                {isOpen && (
                  <div className="px-lg pb-lg pl-[4.25rem] flex flex-col gap-sm text-body-md text-on-surface">
                    <div className="self-start">
                      <AskBroButton attemptId={result.attempt.id} questionId={question.id} label={`Question ${i + 1}`} isPro={isPro} />
                    </div>
                    {question.stemMd && <MathMarkdown>{question.stemMd}</MathMarkdown>}
                    <QuestionFigures figures={question.figures} />
                    {question.type === "extended" ? (
                      <>
                        <MathMarkdown>{question.parts[0].textMd}</MathMarkdown>
                        <PhotoWork part={photos?.parts[question.id]?.whole} />
                        {markscheme.criteria && (
                          <ul className="flex flex-col gap-xs">
                            {markscheme.criteria.map((c) => {
                              const m = answer.criterionMarks[c.name] ?? 0;
                              const band = c.bands.find((b) => m >= b.min && m <= b.max);
                              return (
                                <li key={c.name} className="rounded-lg bg-surface-container-low px-md py-sm flex flex-col gap-0.5">
                                  <span className="flex justify-between gap-sm text-label-md">
                                    <span className="font-semibold">{c.name}</span>
                                    <span className="tabular-nums font-semibold">
                                      {m} / {c.maxMarks}
                                    </span>
                                  </span>
                                  {band && <span className="text-label-sm text-on-surface-variant">{band.descriptor}</span>}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                        {markscheme.feedbackPoints && (
                          <div className="rounded-xl bg-surface-container-low border border-outline-variant p-md">
                            <p className="text-label-md font-semibold mb-xs">What a strong answer does</p>
                            <ul className="list-disc pl-lg flex flex-col gap-0.5 text-body-md">
                              {markscheme.feedbackPoints.map((f) => (
                                <li key={f}>{f}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </>
                    ) : question.type === "mcq" ? (
                      <>
                        <MathMarkdown>{question.parts[0].textMd}</MathMarkdown>
                        {question.options ? (
                          <McqReview options={question.options} selected={answer.selectedOption} correct={markscheme.correctOption} />
                        ) : (
                          <p className="text-label-md text-on-surface-variant">
                            Your answer: <span className="font-semibold text-on-surface">{answer.selectedOption ?? "none"}</span> · Correct:{" "}
                            <span className="font-semibold text-on-surface">{markscheme.correctOption}</span>
                          </p>
                        )}
                      </>
                    ) : (
                      markscheme.parts.map((p) => (
                        <div key={p.label} className="flex flex-col gap-xs">
                          <PhotoWork part={photos?.parts[question.id]?.[p.label]} />
                          <p className="text-label-md text-on-surface-variant">
                            {p.label !== "whole" && <span className="font-semibold">({p.label}) </span>}
                            Answer: <MathMarkdown inline className="text-on-surface">{p.answerMd}</MathMarkdown>
                          </p>
                        </div>
                      ))
                    )}
                    {markscheme.workedSolutionMd && (
                      <div className="rounded-xl bg-surface-container-low border border-outline-variant p-md">
                        <MathMarkdown>{markscheme.workedSolutionMd}</MathMarkdown>
                      </div>
                    )}
                    <ReportQuestion questionId={question.id} />
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      {/* Actions */}
      <section className="flex flex-wrap items-center gap-sm">
        {wrongCount > 0 && (
          <>
            {/* New ones first: the same question again mostly tests whether they remember the answer. */}
            <button
              type="button"
              disabled={busy}
              onClick={() => run("similar", () => similarSetAction(result.attempt.id))}
              className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:bg-primary/90 disabled:opacity-60 cursor-pointer"
            >
              {busy && doing === "similar" ? <Spinner size={14} /> : <Shuffle size={14} aria-hidden="true" />} Try {wrongCount === 1 ? "a similar question" : `${wrongCount} similar questions`}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => run("redo", () => redoWrongAction(result.attempt.id))}
              className="inline-flex items-center gap-xs rounded-lg border border-outline-variant px-md py-sm text-label-md font-semibold text-on-surface hover:border-primary disabled:opacity-60 cursor-pointer"
            >
              {busy && doing === "redo" ? <Spinner size={14} /> : <RotateCcw size={14} aria-hidden="true" />} Redo the same {wrongCount === 1 ? "one" : `${wrongCount}`}
            </button>
          </>
        )}
        <button
          type="button"
          disabled={saved || (busy && doing === "save")}
          onClick={() => run("save", async () => { await saveSetAction(set.id); setSaved(true); })}
          className="inline-flex items-center gap-xs rounded-lg border border-outline-variant px-md py-sm text-label-md font-semibold text-on-surface hover:border-primary disabled:opacity-70 cursor-pointer"
        >
          {saved ? <Check size={14} aria-hidden="true" /> : busy && doing === "save" ? <Spinner size={14} /> : <Bookmark size={14} aria-hidden="true" />}{" "}
          {saved ? "Saved to My sets" : busy && doing === "save" ? "Saving…" : "Save"}
        </button>
        {isPro && (
          <button
            type="button"
            onClick={() => {
              setScheduled(null);
              setScheduleError(null);
              setScheduling(true);
            }}
            className="inline-flex items-center gap-xs rounded-lg border border-outline-variant px-md py-sm text-label-md font-semibold text-on-surface hover:border-primary cursor-pointer"
          >
            <CalendarPlus size={14} aria-hidden="true" /> Schedule a redo
          </button>
        )}
        <ShareButton type="practice_set" targetId={set.id} title={set.title} />
        <a
          href={`${links.pdf(set.id)}?print=1`}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-xs rounded-lg border border-outline-variant px-md py-sm text-label-md font-semibold text-on-surface hover:border-primary"
        >
          <FileDown size={14} aria-hidden="true" /> PDF
        </a>
        <Link href={links.subject(set.subjectId)} className="ml-auto text-label-md font-semibold text-primary hover:underline">
          Back to {result.subject.shortName}
        </Link>
        {scheduled && (
          <p className="basis-full rounded-lg bg-secondary-container text-on-secondary-container px-md py-sm text-label-md" role="status">
            {scheduled}{" "}
            <Link href={links.hub()} className="font-semibold underline">
              Open the Hub
            </Link>
          </p>
        )}
        {/* Right after finishing is when a set is most worth passing on. */}
        <p className="basis-full text-label-md text-on-surface-variant">
          Revising this with friends? <span className="font-semibold text-on-surface">Share</span> gives them a code for their own copy of this set.
        </p>
      </section>

      <RoomsLink title="Do the next ones with friends" text="Open a room and everyone gets the same question at the same time." />

      {scheduling && (
        <ScheduleDialog
          heading="Schedule a redo"
          daysAhead={3}
          defaultTitle={`Redo: ${set.title}`.slice(0, 200)}
          suggestedMinutes={suggestMinutes(redoWhich === "all" ? marksPossible : wrongMarks)}
          busy={scheduleBusy}
          error={scheduleError}
          onClose={() => setScheduling(false)}
          onSchedule={scheduleRedo}
        >
          {wrongCount > 0 && (
            <fieldset className="flex flex-col gap-xs">
              <legend className="mb-xs text-label-md font-semibold text-on-surface">Redo</legend>
              {(
                [
                  ["similar", `New questions like the ${wrongCount === 1 ? "one" : wrongCount} I lost marks on`],
                  ["wrong", `The same ${wrongCount === 1 ? "one" : wrongCount} again`],
                  ["all", `The whole set (${items.length} questions)`],
                ] as const
              ).map(([value, label]) => (
                <label key={value} className="flex items-center gap-sm text-body-md text-on-surface cursor-pointer">
                  <input type="radio" name="redo-which" checked={redoWhich === value} onChange={() => setRedoWhich(value)} className="accent-primary" />
                  {label}
                </label>
              ))}
              <p className="text-label-sm text-on-surface-variant">Three days on is a good gap: long enough to test what stuck.</p>
            </fieldset>
          )}
        </ScheduleDialog>
      )}
    </div>
  );
}
