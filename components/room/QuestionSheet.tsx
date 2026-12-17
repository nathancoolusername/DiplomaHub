"use client";

import { useEffect, useState } from "react";
import { McqAnswer } from "@/components/practice/player/McqAnswer";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { QuestionFigures } from "@/components/shared/QuestionFigures";
import { findSubtopic, subjectById } from "@/lib/catalog";
import type { QuestionFigure } from "@/lib/data/types";
import { toRoomQuestion, type RoomActions, type RoomState } from "@/lib/room/types";
import { Countdown } from "./Countdown";

/** The question everyone is on; then its answer, how the room voted and why. */
export function QuestionSheet({ state, offset, actions }: { state: RoomState; offset: number; actions: Pick<RoomActions, "answer"> }) {
  const act = state.activity!;
  const raw = state.question;
  const open = state.room.phase === "question";
  const key = `${act.id}:${act.position}`;
  // Your tap shows at once; the server's word replaces it when the question closes.
  const [pick, setPick] = useState<{ key: string; choice: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const figures = useFigures(raw?.id, raw?.figures);
  if (!raw) return <p className="py-xl text-center text-on-surface-variant">Getting the question…</p>;

  const q = toRoomQuestion(raw);
  const mine = open && pick?.key === key ? pick.choice : state.mine?.choice ?? null;
  const answered = state.players.filter((p) => p.answered).length;
  const here = state.players.filter((p) => p.here || p.answered).length;
  const topic = findSubtopic(act.subject_id ?? "", q.subtopicId)?.shortName;

  async function choose(choice: string) {
    if (choice === mine) return;
    setPick({ key, choice });
    setError(null);
    const r = await actions.answer(act.position, choice);
    if (!r.ok) {
      setPick((p) => (p?.key === key && p.choice === choice ? null : p));
      setError(r.reason === "closed" ? "Too late: the question had closed." : "That didn't send. Tap it again.");
    }
  }

  const votes = state.answer?.votes ?? {};
  const total = Object.values(votes).reduce((a, b) => a + b, 0);
  const right = votes[state.answer?.correct_option ?? ""] ?? 0;

  return (
    <div key={key} className="rm-sheet flex flex-col gap-md">
      <header className="flex items-center justify-between gap-md">
        <p className="min-w-0 text-label-lg text-on-surface-variant">
          <span className="font-semibold text-on-surface tabular-nums">Question {act.position + 1} of {act.total}</span>
          <span className="max-sm:hidden"> · {subjectById(act.subject_id ?? "")?.shortName} {act.level}{act.hard && ", hard"}</span>
        </p>
        {open && act.opened_at && act.seconds
          ? <Countdown key={key} openedAt={act.opened_at} seconds={act.seconds} offset={offset} />
          : topic && <p className="truncate text-label-md text-on-surface-variant">{topic}</p>}
      </header>

      {q.stemMd && <div className="text-body-lg text-on-surface"><MathMarkdown>{q.stemMd}</MathMarkdown></div>}
      <QuestionFigures figures={figures} />
      {q.text && <div className="text-body-lg text-on-surface"><MathMarkdown>{q.text}</MathMarkdown></div>}
      <McqAnswer options={q.options} selected={mine} correctOption={open ? null : state.answer?.correct_option ?? null} onSelect={choose} votes={open ? undefined : votes} />

      {error && <p className="text-label-md text-error" role="alert">{error}</p>}
      {open ? (
        <p className="text-label-md text-on-surface-variant" aria-live="polite">
          <span className="tabular-nums">{answered} of {here}</span> answered. {mine ? "You can change yours until it closes." : "Chat opens with the answer."}
        </p>
      ) : (
        <div className="flex flex-col gap-sm border-t border-outline-variant pt-md">
          <p className="text-body-md font-semibold text-on-surface">
            {total === 0 ? "Nobody answered this one." : `${right} of ${total} got it.`}
            {!state.mine && total > 0 && <span className="font-normal text-on-surface-variant"> You didn&apos;t answer, so it won&apos;t count against you.</span>}
          </p>
          {state.answer?.worked_solution_md && <div className="text-body-md text-on-surface"><MathMarkdown>{state.answer.worked_solution_md}</MathMarkdown></div>}
        </div>
      )}
    </div>
  );
}

/** A question's diagrams are SVG text, so they're cleaned before they're drawn. The cleaner only loads when there is one. */
export function useFigures(id: string | undefined, raw: unknown): QuestionFigure[] | undefined {
  const [clean, setClean] = useState<{ id: string; figures: QuestionFigure[] | undefined } | null>(null);
  const has = Array.isArray(raw) && raw.length > 0;
  useEffect(() => {
    if (!has || !id) return;
    let on = true;
    void import("@/lib/data/figures").then((m) => { if (on) setClean({ id, figures: m.sanitizeFigures(raw) }); });
    return () => { on = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one question's diagrams never change
  }, [id, has]);
  return has && clean?.id === id ? clean?.figures : undefined;
}
