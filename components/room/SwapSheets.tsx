"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Flag, PencilLine } from "lucide-react";
import { MarkPointList } from "@/components/practice/MarkPointList";
import { partHeading } from "@/components/practice/player/question-format";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { QuestionFigures } from "@/components/shared/QuestionFigures";
import { PenScore } from "@/components/home/marked/pen";
import { field, press, pressQuiet, sm } from "@/components/design/kit";
import { subjectById } from "@/lib/catalog";
import { partMarks } from "@/lib/practice/marking";
import { toParts, type RoomActions, type RoomState, type Ticks } from "@/lib/room/types";
import { Countdown } from "./Countdown";
import { useFigures } from "./QuestionSheet";

type Props = { state: RoomState; offset: number; actions: Pick<RoomActions, "write" | "markPaper" | "take" | "reportSwap"> };

function Head({ state, offset, step }: { state: RoomState; offset: number; step: string }) {
  const act = state.activity!;
  const at = act.phase_at, ends = act.phase_ends;
  return (
    <header className="flex items-center justify-between gap-md">
      <p className="min-w-0 text-label-lg text-on-surface-variant">
        <span className="font-semibold text-on-surface">{step}</span>
        {act.total > 1 && <span className="tabular-nums"> · question {act.position + 1} of {act.total}</span>}
        <span className="max-sm:hidden"> · {subjectById(act.subject_id ?? "")?.shortName}</span>
      </p>
      {at && ends && state.room.phase !== "review" && <Countdown key={ends} openedAt={at} seconds={Math.round((Date.parse(ends) - Date.parse(at)) / 1000)} offset={offset} />}
    </header>
  );
}

function Stem({ state }: { state: RoomState }) {
  const q = state.question;
  const figures = useFigures(q?.id, q?.figures);
  return (
    <>
      {q?.stem_md && <div className="text-body-lg text-on-surface"><MathMarkdown>{q.stem_md}</MathMarkdown></div>}
      <QuestionFigures figures={figures} />
    </>
  );
}

function PartText({ label, text, marks, single }: { label: string; text: string; marks: number; single: boolean }) {
  return (
    <div className="flex items-start gap-sm text-body-lg text-on-surface">
      {!single && <span className="shrink-0 font-semibold">{partHeading(label)}</span>}
      <div className="min-w-0 flex-1"><MathMarkdown>{text}</MathMarkdown></div>
      <span className="shrink-0 font-semibold tabular-nums">[{marks}]</span>
    </div>
  );
}

/** What someone typed, as they typed it (never as Markdown). */
function Written({ text }: { text: string | undefined }) {
  return text?.trim()
    ? <p className="whitespace-pre-wrap break-words rounded-md border border-outline-variant bg-surface-container-low px-md py-sm text-body-md text-on-surface">{text}</p>
    : <p className="text-body-md text-on-surface-variant">Nothing written for this part.</p>;
}

const doneCount = (state: RoomState) => `${state.players.filter((p) => p.answered).length} of ${state.players.filter((p) => p.here || p.answered).length}`;

// ── Everyone writes ──────────────────────────────────────────────────────
/** The question and a box for each part. Saves as you type, and sends what's there when time runs out. */
export function WriteSheet({ state, offset, actions }: Props) {
  const act = state.activity!;
  const q = state.question;
  const [body, setBody] = useState<Record<string, string>>(() => state.paper?.body ?? {});
  const [done, setDone] = useState(() => state.paper?.done ?? false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = useRef({ body, done, sent: JSON.stringify(state.paper?.body ?? {}) });
  useEffect(() => { latest.current.body = body; latest.current.done = done; }, [body, done]);

  const save = async () => {
    const l = latest.current, now = JSON.stringify(l.body);
    if (l.done || now === l.sent) return;
    l.sent = now;
    const r = await actions.write(act.position, l.body, false);
    if (!r.ok && latest.current.sent === now) latest.current.sent = "";
  };
  // A moment after you stop typing, and once more right at the bell.
  useEffect(() => {
    const t = setTimeout(() => void save(), 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save() reads the ref
  }, [body]);
  const ends = act.phase_ends ? Date.parse(act.phase_ends) : null;
  useEffect(() => {
    if (!ends) return;
    const t = setTimeout(() => void save(), Math.max(0, ends + 300 - (Date.now() + offset)));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per question
  }, [ends, offset]);

  if (!q) return <p className="py-xl text-center text-on-surface-variant">Getting the question…</p>;
  const parts = q.parts ?? [];
  const empty = !parts.some((p) => body[p.label]?.trim());

  async function handIn(on: boolean) {
    setBusy(true);
    setError(null);
    const r = await actions.write(act.position, body, on);
    setBusy(false);
    if (r.ok) setDone(on);
    else setError(r.reason === "closed" ? "Time's up. What you'd typed has gone in." : r.reason === "empty" ? "Write something first." : "That didn't send. Try again.");
  }

  return (
    <div className="rm-sheet flex flex-col gap-md">
      <Head state={state} offset={offset} step="Write your answer" />
      <Stem state={state} />
      {parts.map((p) => (
        <div key={p.label} className="flex flex-col gap-sm">
          <PartText label={p.label} text={p.text_md} marks={p.marks} single={parts.length === 1} />
          {done ? <Written text={body[p.label]} /> : (
            <textarea value={body[p.label] ?? ""} onChange={(e) => setBody({ ...body, [p.label]: e.target.value })} rows={Math.min(7, 2 + p.marks)} maxLength={4000}
              aria-label={`Your answer${parts.length > 1 ? ` to ${partHeading(p.label)}` : ""}`} className={`${field} resize-y`} />
          )}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-sm">
        {done
          ? <button type="button" disabled={busy} onClick={() => void handIn(false)} className={`${pressQuiet} ${sm} cursor-pointer`}><PencilLine size={14} aria-hidden="true" />Change it</button>
          : <button type="button" disabled={busy || empty} onClick={() => void handIn(true)} className={`${press} ${sm} cursor-pointer`}>{busy ? "Handing in…" : "Hand in"}</button>}
        <p className="min-w-0 flex-1 text-label-md text-on-surface-variant" aria-live="polite">
          <span className="tabular-nums">{doneCount(state)}</span> handed in. {done ? "Then you mark someone else's." : "Someone else marks it, without your name on it."}
        </p>
      </div>
      {error && <p className="text-label-md text-error" role="alert">{error}</p>}
    </div>
  );
}

// ── Everyone marks someone else's ────────────────────────────────────────
export function MarkSheet({ state, offset, actions }: Props) {
  const job = state.to_mark;
  const [ticked, setTicked] = useState<Ticks>(() => job?.ticked ?? {});
  const [comment, setComment] = useState(job?.comment ?? "");
  const [done, setDone] = useState(job?.done ?? false);
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Ticks are saved as they're made, so running out of time doesn't lose them.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!job || done) return;
    const t = setTimeout(() => void actions.markPaper(job.id, ticked, "", false), 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new tick saves
  }, [ticked]);

  if (!state.markscheme) return <p className="py-xl text-center text-on-surface-variant">Getting the markscheme…</p>;
  if (!job)
    return (
      <div className="rm-sheet flex flex-col gap-md">
        <Head state={state} offset={offset} step="Marking" />
        <p className="text-body-lg text-on-surface">Yours is being marked. There was nothing left over for you to mark this time.</p>
      </div>
    );
  const parts = toParts(state.markscheme);
  const text = state.question?.parts ?? [];
  const possible = state.question?.marks ?? 0;
  const total = parts.reduce((s, p) => s + partMarks(p, ticked[p.label]), 0);
  const toggle = (label: string, i: number) => {
    const now = ticked[label] ?? [];
    setTicked({ ...ticked, [label]: now.includes(i) ? now.filter((x) => x !== i) : [...now, i].sort((a, b) => a - b) });
  };
  async function send(on: boolean) {
    setBusy(true);
    setError(null);
    const r = await actions.markPaper(job!.id, ticked, comment, on);
    setBusy(false);
    if (r.ok) setDone(on);
    else setError(r.reason === "blocked" ? "That comment has words we don't allow. Change it and send again." : r.reason === "closed" ? "Time's up. Your ticks have gone in." : "That didn't send. Try again.");
  }
  const two = state.players.length === 2;

  return (
    <div className="rm-sheet flex flex-col gap-md">
      <Head state={state} offset={offset} step={job.own ? "Mark your own" : "Mark this answer"} />
      <p className="text-body-md text-on-surface-variant">
        {job.own ? "Nobody else could take this one, so it's yours to mark. Be honest." : two ? "There are only two of you, so you know whose this is. Mark it like you don't." : "Someone in the room wrote this. Tick what's there, not what they probably meant."}
      </p>
      {reported ? <p className="rounded-md border border-outline-variant px-md py-sm text-body-md text-on-surface">Reported. You don&apos;t have to mark it.</p> : parts.map((p) => {
        const part = text.find((x) => x.label === p.label);
        return (
          <div key={p.label} className="flex flex-col gap-sm border-t border-outline-variant pt-md">
            {part && <PartText label={part.label} text={part.text_md} marks={part.marks} single={parts.length === 1} />}
            <Written text={job.body[p.label]} />
            <MarkPointList part={p} ticked={ticked[p.label] ?? []} onToggle={done ? undefined : (i) => toggle(p.label, i)} />
          </div>
        );
      })}
      <div className="flex flex-col gap-sm border-t border-outline-variant pt-md">
        {!job.own && !done && !reported && (
          <input value={comment} maxLength={200} onChange={(e) => setComment(e.target.value)} placeholder="One thing that would get them another mark (optional)" aria-label="Comment for the writer" className={field} />
        )}
        <div className="flex flex-wrap items-center gap-sm">
          {done
            ? <button type="button" disabled={busy} onClick={() => void send(false)} className={`${pressQuiet} ${sm} cursor-pointer`}><PencilLine size={14} aria-hidden="true" />Change it</button>
            : <button type="button" disabled={busy} onClick={() => void send(true)} className={`${press} ${sm} cursor-pointer`}>{busy ? "Sending…" : `Hand back ${total} of ${possible}`}</button>}
          <p className="min-w-0 flex-1 text-label-md text-on-surface-variant" aria-live="polite"><span className="tabular-nums">{doneCount(state)}</span> done marking.</p>
          {!job.own && !reported && (
            <button type="button" onClick={async () => { if (confirm("Report this answer? An admin will see it.") && (await actions.reportSwap(job.id)).ok) { setReported(true); void actions.markPaper(job.id, {}, "", true); } }}
              className="inline-flex items-center gap-1 text-label-md text-on-surface-variant hover:text-error cursor-pointer"><Flag size={13} aria-hidden="true" />Report</button>
          )}
        </div>
        {error && <p className="text-label-md text-error" role="alert">{error}</p>}
      </div>
    </div>
  );
}

// ── You get yours back ───────────────────────────────────────────────────
export function ReviewSheet({ state, offset, actions }: Props) {
  const act = state.activity!;
  const paper = state.paper;
  const marks = paper?.marks ?? [];
  const [ticked, setTicked] = useState<Ticks | null>(null);
  const [taken, setTaken] = useState<Ticks | null>(paper?.taken ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reported, setReported] = useState<string[]>([]);
  if (!state.markscheme) return <p className="py-xl text-center text-on-surface-variant">Getting the markscheme…</p>;
  const parts = toParts(state.markscheme);
  const text = state.question?.parts ?? [];
  const possible = state.question?.marks ?? 0;
  const score = (t: Ticks) => parts.reduce((s, p) => s + partMarks(p, t[p.label]), 0);
  const given = marks[0]?.ticked;
  const now = ticked ?? taken ?? given ?? {};
  const wrote = !!paper && Object.values(paper.body).some((t) => t.trim());
  const changed = JSON.stringify(now) !== JSON.stringify(taken ?? given ?? {});
  const comments = marks.filter((m) => m.comment && !m.own && !reported.includes(m.id));
  const missed = act.missed?.[0];

  async function take() {
    setBusy(true);
    setError(null);
    const r = await actions.take(now);
    setBusy(false);
    if (r.ok) { setTaken(now); setTicked(null); } else setError("That didn't send. Try again.");
  }

  return (
    <div className="rm-sheet flex flex-col gap-md">
      <Head state={state} offset={offset} step={wrote ? "Your answer, marked" : "The markscheme"} />
      {wrote && (
        <div className="flex items-start justify-between gap-md">
          <p className="text-body-md text-on-surface-variant">
            {!marks.length ? "Nobody got to yours in time. Tick what you'd give it." : marks[0].own ? "You marked this one yourself." : "Agree with it, or change the ticks. Only the marks you take count in your practice."}
            {marks.length > 1 && ` Someone else gave it ${score(marks[1].ticked)} of ${possible}.`}
          </p>
          <PenScore className="shrink-0 text-[2.4rem]">{score(now)}/{possible}</PenScore>
        </div>
      )}
      {comments.map((m) => (
        <div key={m.id} className="flex items-start justify-between gap-md border-l-2 border-pen pl-md text-body-md text-on-surface">
          <p className="min-w-0 break-words">{m.comment}</p>
          <button type="button" onClick={async () => { if (confirm("Report this comment? An admin will see it.") && (await actions.reportSwap(m.id)).ok) setReported((r) => [...r, m.id]); }}
            className="inline-flex shrink-0 items-center gap-1 text-label-md text-on-surface-variant hover:text-error cursor-pointer"><Flag size={13} aria-hidden="true" />Report</button>
        </div>
      ))}
      {parts.map((p) => {
        const part = text.find((x) => x.label === p.label);
        return (
          <div key={p.label} className="flex flex-col gap-sm border-t border-outline-variant pt-md">
            {part && <PartText label={part.label} text={part.text_md} marks={part.marks} single={parts.length === 1} />}
            {wrote && <Written text={paper!.body[p.label]} />}
            <MarkPointList part={p} ticked={wrote ? now[p.label] ?? [] : []}
              onToggle={wrote ? (i) => { const t = now[p.label] ?? []; setTicked({ ...now, [p.label]: t.includes(i) ? t.filter((x) => x !== i) : [...t, i].sort((a, b) => a - b) }); } : undefined} />
          </div>
        );
      })}
      {wrote && (
        <div className="flex flex-wrap items-center gap-sm">
          {taken && !changed
            ? <p className="inline-flex items-center gap-xs text-body-md font-semibold text-primary"><Check size={16} aria-hidden="true" />{state.me_guest ? "Taken." : "Taken. It goes into your practice."}</p>
            : <button type="button" disabled={busy} onClick={() => void take()} className={`${press} ${sm} cursor-pointer`}>{busy ? "Saving…" : `Take ${score(now)} of ${possible}`}</button>}
          {error && <p className="text-label-md text-error" role="alert">{error}</p>}
        </div>
      )}
      <div className="flex flex-col gap-xs border-t border-outline-variant pt-md text-body-md text-on-surface">
        {missed && <p><strong className="font-semibold">Most missed ({missed.answers - missed.got} of {missed.answers}):</strong> <MathMarkdown inline>{missed.text}</MathMarkdown></p>}
        <p className="text-on-surface-variant">
          <span className="tabular-nums">{state.players.filter((p) => p.answered).length} of {act.written ?? 0}</span> have taken their marks.
        </p>
      </div>
    </div>
  );
}
