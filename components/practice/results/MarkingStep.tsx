"use client";

import { AskBroButton } from "@/components/shared/bro/AskBroButton";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { AttemptAnswer, AttemptResult } from "@/lib/data/types";
import type { PhotoAllowance } from "@/lib/data/supabase/photo-marks";
import { hasTyped, withPhotoTicks, leftToCheck, marksFor as marksOf, type PhotoMarks } from "@/lib/practice/photo-marks";
import { essayMarks, tickedMarks } from "@/lib/practice/marking";
import { confirmMarksAction, saveAnswerAction } from "@/app/practice/actions";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { QuestionFigures } from "@/components/shared/QuestionFigures";
import { MarkPointList } from "../MarkPointList";
import { partHeading } from "../player/question-format";
import { EssayMarking } from "./EssayMarking";
import { BroComment } from "./BroComment";
import { PhotoMarking } from "./PhotoMarking";
import { TypedMarking, useTypedMarking } from "./TypedMarking";
import { McqReview } from "./McqReview";
import { Spinner } from "@/components/spinner";
import { pageTitle } from "@/components/design/kit";

/**
 * After finishing: every written answer that wasn't marked during the set
 * (all of them in timed mode) gets marked here, against the markscheme. With
 * Pro, Bro does it: typed answers straight away, the ones on paper from photos.
 * Students mark their own without Pro, once Bro's markings run out, or if they ask to.
 */
export function MarkingStep({ result, isPro = false, photos = null, photosUrl }: { result: AttemptResult; isPro?: boolean; /** Marking by Bro; null: not switched on. */ photos?: { allowance: PhotoAllowance; marks: PhotoMarks | null } | null; /** Dev pages only. */ photosUrl?: string }) {
  const router = useRouter();
  const toMark = result.items.filter((i) => i.answer.marksAwarded === null);
  const [ticks, setTicks] = useState<Record<string, AttemptAnswer["tickedPoints"]>>(() =>
    Object.fromEntries(toMark.map((i) => [i.question.id, i.answer.tickedPoints])),
  );
  const [essays, setEssays] = useState<Record<string, AttemptAnswer["criterionMarks"]>>(() =>
    Object.fromEntries(toMark.filter((i) => i.question.type === "extended").map((i) => [i.question.id, i.answer.criterionMarks])),
  );
  const [read, setRead] = useState<PhotoMarks | null>(() => marksOf(photos?.marks, toMark.map((i) => i.question.id))); // not the ones marked during the set
  const putIn = (got: PhotoMarks) => {
    setRead((r) => (r ? { parts: { ...r.parts, ...got.parts }, essays: { ...r.essays, ...got.essays } } : got));
    setTicks((t) => withPhotoTicks(t, got));
    setEssays((e) => ({ ...e, ...Object.fromEntries(Object.entries(got.essays).map(([q, m]) => [q, { ...e[q], ...m }])) }));
  };
  // After photos, only what Bro couldn't read or find is left for them.
  const left = read && leftToCheck(result.items, read);
  const url = photosUrl ?? `/api/practice/${result.attempt.id}/photos`;
  const typedLeft = toMark.filter((i) => !i.answer.onPaper && hasTyped(i.answer) && !read?.parts[i.question.id]);
  const paper = toMark.filter((i) => i.answer.onPaper || !hasTyped(i.answer));
  const onPaper = paper.filter((i) => i.answer.onPaper);
  const byBro = isPro && !!photos;
  const typed = useTypedMarking(url, byBro && typedLeft.length > 0 && (photos.allowance.typed.counted || photos.allowance.typed.left !== 0), (got) => (got ? putIn(got) : undefined), () => router.refresh());
  const [self, setSelf] = useState(false);
  const readPaper = paper.some((i) => read?.parts[i.question.id]);
  const canPhotograph = byBro && (photos.allowance.counted || photos.allowance.left !== 0);
  // Bro is on it, or waiting for their photos: nothing for them to mark.
  const waiting = !self && (typed.state !== "off" || (typedLeft.length === 0 && canPhotograph && !readPaper && onPaper.length > 0));
  const theirs = left ? toMark.filter((i) => [...left.unsure, ...left.missing].some((q) => q.item === i)) : toMark;
  const [saving, start] = useTransition();
  // Ticks save as you go (save_answer keeps them while the set is in marking),
  // so leaving half-way loses nothing: the set waits in "Pick up where you left off".
  const dirty = useRef(new Set<string>());
  const [autosave, setAutosave] = useState<"idle" | "saving" | "saved">("idle");
  useEffect(() => {
    if (dirty.current.size === 0) return;
    const t = setTimeout(() => {
      const ids = [...dirty.current];
      dirty.current.clear();
      setAutosave("saving");
      void Promise.all(
        ids.map((qid) => {
          const a = result.items.find((i) => i.question.id === qid)?.answer;
          if (!a) return null;
          return saveAnswerAction(result.attempt.id, qid, {
            partAnswers: a.partAnswers,
            selectedOption: a.selectedOption,
            onPaper: a.onPaper,
            tickedPoints: ticks[qid] ?? {},
            criterionMarks: essays[qid] ?? {},
            flagged: a.flagged,
            timeSpentS: a.timeSpentS,
          }).catch(() => null);
        }),
      ).then(() => setAutosave("saved"));
    }, 800);
    return () => clearTimeout(t);
  }, [ticks, essays, result]);
  const [openMcq, setOpenMcq] = useState<string | null>(null);
  const marksFor = (item: (typeof toMark)[number]) =>
    item.question.type === "extended"
      ? essayMarks(item.markscheme, essays[item.question.id] ?? {})
      : tickedMarks(item.markscheme, ticks[item.question.id] ?? {});

  const toggle = (qid: string, label: string, i: number) => {
    dirty.current.add(qid);
    setTicks((t) => {
      const current = t[qid]?.[label] ?? [];
      const next = current.includes(i) ? current.filter((x) => x !== i) : [...current, i].sort((a, b) => a - b);
      return { ...t, [qid]: { ...t[qid], [label]: next } };
    });
  };

  const done = result.items.filter((i) => i.answer.marksAwarded !== null);
  const mcqs = done.filter((i) => i.question.type === "mcq");
  const mcqCount = done.filter((i) => i.question.type === "mcq").length;
  const selfMarked = done.length - mcqCount;
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const running = toMark.reduce((s, i) => s + marksFor(i), 0);
  const possible = toMark.reduce((s, i) => s + i.question.totalMarks, 0);

  return (
    <div className="max-w-[900px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-lg pb-32">
      <header className="flex flex-col gap-xs">
        <p className="text-label-md text-on-surface-variant">{result.set.title}</p>
        <h1 className={pageTitle}>{waiting ? "Your answers" : read ? "Nearly done" : "Mark your answers"}</h1>
        {!read && !waiting && <p className="text-body-md text-on-surface-variant">
          Tick each mark your working earns, and for essays pick the band and mark that fit best, like an examiner would.
          {mcqCount > 0 && ` ${plural(mcqCount, "multiple-choice question was", "multiple-choice questions were")} marked automatically.`}
          {selfMarked > 0 && ` ${plural(selfMarked, "question", "questions")} already marked during the set.`}
        </p>}
      </header>

      {typed.state !== "off" && !self && <TypedMarking job={typed} count={typedLeft.length} essay={typedLeft.every((i) => i.question.type === "extended")} />}
      {byBro && typedLeft.length > 0 && typed.state === "off" && !self && (
        <p className="rounded-xl bg-primary-fixed text-on-primary-fixed px-md py-sm text-body-md">Bro has marked all {photos.allowance.typed.cap} of your typed sets this month, so mark this one yourself.</p>
      )}

      {photos && toMark.length > 0 && typed.state === "off" && !self && (!isPro || paper.length > 0) && (
        <PhotoMarking
          url={url}
          typed={typedLeft.length > 0}
          isPro={isPro}
          allowance={photos.allowance}
          found={left && readPaper ? toMark.length - left.unsure.length - left.missing.length : null}
          unsure={left?.unsure.map((q) => q.n) ?? []}
          missing={left?.missing.map((q) => q.n) ?? []}
          onDone={() => router.refresh()}
          onMarks={putIn}
        />
      )}

      {waiting && typed.state !== "marking" && (
        <button type="button" onClick={() => setSelf(true)} className="self-center text-label-md font-semibold text-on-surface-variant hover:text-primary hover:underline cursor-pointer">
          Mark it myself instead
        </button>
      )}

      {mcqs.length > 0 && (
        <section aria-labelledby="mcq-marked" className="rounded-lg bg-surface-container-lowest border border-outline-variant">
          <h2 id="mcq-marked" className="px-lg pt-md pb-xs font-semibold tracking-[-0.02em] text-on-surface">
            Multiple choice{" "}
            <span className="font-sans text-label-md font-normal text-on-surface-variant">
              {mcqs.filter((i) => (i.answer.marksAwarded ?? 0) > 0).length} of {mcqs.length} right
            </span>
          </h2>
          <ol>
            {mcqs.map(({ question, answer, markscheme }) => {
              const n = result.items.findIndex((i) => i.question.id === question.id) + 1;
              const right = (answer.marksAwarded ?? 0) > 0;
              const isOpen = openMcq === question.id;
              return (
                <li key={question.id} className="border-t border-outline-variant">
                  <div className="flex items-center gap-md px-lg py-sm">
                    <span className="w-7 text-label-md text-on-surface-variant tabular-nums">{n}</span>
                    <span className="flex-1 min-w-0 text-body-md text-on-surface">
                      {answer.selectedOption ? `You picked ${answer.selectedOption}` : "No answer"}
                      {!right && markscheme.correctOption && <span className="text-on-surface-variant"> · answer {markscheme.correctOption}</span>}
                    </span>
                    <span
                      className={`rounded-full px-sm py-px text-label-sm font-semibold ${right ? "bg-secondary-container text-on-secondary-container" : "bg-tertiary-container text-on-tertiary-container"}`}
                    >
                      {right ? "Right" : "Wrong"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpenMcq(isOpen ? null : question.id)}
                      aria-expanded={isOpen}
                      className="text-label-md font-semibold text-primary hover:underline cursor-pointer w-14 text-right"
                    >
                      {isOpen ? "Hide" : "Explain"}
                    </button>
                  </div>
                  {isOpen && (
                    <div className="px-lg pb-lg pl-[4.25rem] flex flex-col gap-sm text-body-md text-on-surface">
                      <div className="self-start">
                        <AskBroButton attemptId={result.attempt.id} questionId={question.id} label={`Question ${n}`} isPro={isPro} />
                      </div>
                      {question.stemMd && <MathMarkdown>{question.stemMd}</MathMarkdown>}
                      <QuestionFigures figures={question.figures} />
                      {question.parts[0]?.textMd && <MathMarkdown>{question.parts[0].textMd}</MathMarkdown>}
                      {question.options && <McqReview options={question.options} selected={answer.selectedOption} correct={markscheme.correctOption} />}
                      {markscheme.workedSolutionMd && (
                        <div className="rounded-xl bg-surface-container-low border border-outline-variant p-md">
                          <MathMarkdown>{markscheme.workedSolutionMd}</MathMarkdown>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {!waiting && theirs.map((item) => {
        const { question, answer, markscheme } = item;
        const n = result.items.findIndex((i) => i.question.id === question.id) + 1;
        return (
          <article key={question.id} className="rounded-lg bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold tracking-[-0.02em] text-on-surface">Question {n}</h2>
              <div className="flex items-center gap-sm">
                <AskBroButton attemptId={result.attempt.id} questionId={question.id} label={`Question ${n}`} isPro={isPro} />
                <span className="text-label-md font-semibold tabular-nums text-on-surface">
                  {marksFor(item)} / {question.totalMarks}
                </span>
              </div>
            </div>
            {question.stemMd && (
              <div className="text-body-md text-on-surface">
                <MathMarkdown>{question.stemMd}</MathMarkdown>
              </div>
            )}
            <QuestionFigures figures={question.figures} />
            {question.type === "extended" && markscheme.criteria ? (
              <>
                <div className="text-body-md text-on-surface font-medium">
                  <MathMarkdown>{question.parts[0].textMd}</MathMarkdown>
                </div>
                <EssayMarking
                  criteria={markscheme.criteria}
                  answer={read?.parts[question.id]?.whole && !answer.partAnswers.whole?.trim() ? { ...answer, partAnswers: { ...answer.partAnswers, whole: read.parts[question.id].whole.work } } : answer}
                  chosen={essays[question.id] ?? {}}
                  feedbackPoints={markscheme.feedbackPoints}
                  planMd={markscheme.workedSolutionMd}
                  onChange={(criterion, mark) => {
                    dirty.current.add(question.id);
                    setEssays((e) => ({ ...e, [question.id]: { ...e[question.id], [criterion]: mark } }));
                  }}
                />
                <BroComment part={read?.parts[question.id]?.whole} />
              </>
            ) : question.parts
              // Bro marked this question except what it couldn't read: only that is left.
              .filter((part) => !left?.unsure.some((q) => q.item === item) || read?.parts[question.id][part.label]?.check)
              .map((part) => {
              const ms = markscheme.parts.find((p) => p.label === part.label);
              const written = answer.partAnswers[part.label]?.trim() || read?.parts[question.id]?.[part.label]?.work;
              return (
                <div key={part.label} className="flex flex-col gap-sm border-t border-outline-variant pt-md">
                  <div className="flex items-start gap-md text-body-md text-on-surface">
                    {part.label !== "whole" && <span className="font-semibold">{partHeading(part.label)}</span>}
                    <div className="flex-1 min-w-0">
                      <MathMarkdown>{part.textMd}</MathMarkdown>
                    </div>
                    <span className="font-semibold tabular-nums">[{part.marks}]</span>
                  </div>
                  <div className="rounded-lg bg-surface-container-low px-md py-sm text-body-md">
                    <p className="text-label-sm text-on-surface-variant mb-xs">Your answer</p>
                    {written ? (
                      <p className="whitespace-pre-wrap text-on-surface">{written}</p>
                    ) : (
                      <p className="text-on-surface-variant italic">{answer.onPaper ? "Answered on paper" : "No answer"}</p>
                    )}
                  </div>
                  {ms && (
                    <MarkPointList part={ms} ticked={ticks[question.id]?.[part.label] ?? []} onToggle={(i) => toggle(question.id, part.label, i)} />
                  )}
                  <BroComment part={read?.parts[question.id]?.[part.label]} />
                </div>
              );
            })}
          </article>
        );
      })}

      {!waiting && <div className="fixed bottom-0 inset-x-0 z-30 bg-surface glass border-t border-outline-variant">
        <div className="max-w-[900px] mx-auto px-md h-18 flex items-center justify-between gap-md">
          <span className="flex flex-col">
            <span className="text-body-md text-on-surface tabular-nums">
              {read ? "So far" : "To mark"}: <span className="font-semibold">{running} / {possible}</span>
            </span>
            <span className="text-label-sm text-on-surface-variant" aria-live="polite">
              {autosave === "saving" ? "Saving…" : autosave === "saved" ? "Ticks saved. You can finish later from Practice." : "Ticks save as you go."}
            </span>
          </span>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              start(async () => {
                await confirmMarksAction(result.attempt.id, ticks, essays);
                router.refresh();
              })
            }
            className="inline-flex items-center justify-center gap-xs rounded-lg bg-primary text-on-primary px-lg py-sm text-label-md font-semibold hover:bg-primary/90 disabled:opacity-60 cursor-pointer"
          >
            {saving && <Spinner size={14} />}
                {saving ? "Saving…" : read ? "See my results" : "Confirm marks"}
          </button>
        </div>
      </div>}
    </div>
  );
}
