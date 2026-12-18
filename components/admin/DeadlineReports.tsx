"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, EyeOff, Flag, Undo2 } from "lucide-react";
import { liftNoteBlock, resolveReport, setLeagueHidden } from "@/app/lib/actions/admin-deadline";
import type { LeagueSquad, NoteBlock, ReportedMessage } from "@/app/lib/admin-deadline-stats";

const BTN = "inline-flex items-center gap-xs rounded-lg px-sm py-xs text-label-md font-semibold disabled:opacity-50 cursor-pointer";

const WHERE: Record<ReportedMessage["source"], string> = { deadline: "", room: "In a live room, ", note: "On a friend's desk, " };

/** Squad names on the public league, with a way to take one off. */
export function LeagueNames({ squads }: { squads: LeagueSquad[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  if (!squads.length) return null;
  return (
    <section className="mt-lg flex flex-col gap-sm">
      <h2 className="text-headline-sm font-semibold text-on-surface">Squad names on the league</h2>
      <ul className="flex flex-col divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-lowest px-md">
        {squads.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-md py-sm text-body-md text-on-surface">
            <span className={`min-w-0 break-words ${s.hidden ? "line-through opacity-60" : ""}`}>{s.name}</span>
            <button type="button" disabled={pending} onClick={() => start(async () => { await setLeagueHidden(s.id, !s.hidden); router.refresh(); })} className={`${BTN} shrink-0 border border-outline-variant text-on-surface`}>{s.hidden ? "Let it back on" : "Take it off"}</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Note blocks (a report stops that person's notes to the reporter for good), each with a way to lift it. */
export function NoteBlocks({ blocks }: { blocks: NoteBlock[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (!blocks.length) return null;
  const lift = (b: NoteBlock) => {
    if (!confirm(`Let ${b.from} leave ${b.to} notes again?`)) return;
    start(async () => {
      const res = await liftNoteBlock(b.reportId);
      if (!res.success) setError(res.error);
      else router.refresh();
    });
  };
  return (
    <section className="mt-lg flex flex-col gap-sm">
      <h2 className="text-headline-sm font-semibold text-on-surface">Blocked from leaving notes</h2>
      <p className="text-body-md text-on-surface-variant">A report on a note stops that person leaving the reporter another, for good. Lift it if the report was a joke or a mistake.</p>
      <ul className="flex flex-col divide-y divide-outline-variant rounded-lg border border-outline-variant bg-surface-container-lowest px-md">
        {blocks.map((b) => (
          <li key={b.reportId} className="flex flex-wrap items-center justify-between gap-md py-sm">
            <span className="min-w-0 text-body-md text-on-surface">
              <strong>{b.from}</strong> can&apos;t leave <strong>{b.to}</strong> notes
              <span className="block break-words text-label-md text-on-surface-variant">“{b.body}” · {new Date(b.at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</span>
            </span>
            <button type="button" disabled={pending} onClick={() => lift(b)} className={`${BTN} shrink-0 border border-outline-variant text-on-surface`}>
              <Undo2 size={14} aria-hidden="true" />Lift the block
            </button>
          </li>
        ))}
      </ul>
      {error && <p className="text-label-md text-error">{error}</p>}
    </section>
  );
}

/** Reported room chat: the message as it was sent, who wrote it, who reported it. Hide or dismiss. */
export function DeadlineReports({ reports }: { reports: ReportedMessage[] }) {
  if (!reports.length)
    return <p className="rounded-xl border border-dashed border-outline-variant px-md py-lg text-center text-body-md text-on-surface-variant">No reported messages.</p>;
  return (
    <ul className="flex flex-col gap-sm">
      {reports.map((r) => <ReportRow key={r.messageId} r={r} />)}
    </ul>
  );
}

function ReportRow({ r }: { r: ReportedMessage }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const act = (kind: "hide" | "dismiss") => start(async () => {
    const res = await resolveReport(r.messageId, kind, r.source);
    if (!res.success) setError(res.error);
    else router.refresh();
  });
  return (
    <li className="rounded-lg border border-outline-variant bg-surface-container-lowest p-md flex flex-col gap-sm">
      <p className="text-body-lg text-on-surface break-words">“{r.body}”</p>
      <p className="text-label-md text-on-surface-variant">
        {WHERE[r.source]}by <strong className="text-on-surface">{r.author.name}</strong>
        {r.author.reportsTotal > 1 && <span className="text-error font-semibold"> · {r.author.reportsTotal} of their messages reported</span>}
        {" · "}<Flag size={11} className="inline -mt-0.5" aria-hidden="true" /> {r.reporters.length} report{r.reporters.length === 1 ? "" : "s"} ({r.reporters.join(", ")})
        {r.reasons.length > 0 && <> · “{r.reasons.join("”, “")}”</>}
        {" · "}{new Date(r.firstAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
      </p>
      <div className="flex flex-wrap items-center gap-xs">
        {r.hidden === null ? (
          <span className="text-label-md text-on-surface-variant">{r.source === "note" ? "The note is down, and this person can't leave them another." : r.source === "room" ? "Out of sight already: the room has closed (rooms last 24 h), or it was part of a swap and mark." : "The room has closed (rooms last 24 h), so the message is gone."}</span>
        ) : r.hidden ? (
          <span className="text-label-md text-on-surface-variant">Already hidden (3 people reported it).</span>
        ) : (
          <button type="button" disabled={pending} onClick={() => act("hide")} className={`${BTN} bg-error text-on-error`}>
            <EyeOff size={14} aria-hidden="true" />Hide it for everyone
          </button>
        )}
        <button type="button" disabled={pending} onClick={() => act("dismiss")} className={`${BTN} border border-outline-variant text-on-surface`}>
          <Check size={14} aria-hidden="true" />{r.hidden === false ? "It's fine: dismiss" : "Done: clear"}
        </button>
        {r.source === "note" && (
          <button type="button" disabled={pending} onClick={() => confirm(`Let ${r.author.name} leave notes for them again?`) && start(async () => { const res = await liftNoteBlock(r.messageId); if (!res.success) setError(res.error); else router.refresh(); })} className={`${BTN} border border-outline-variant text-on-surface`}>
            <Undo2 size={14} aria-hidden="true" />Undo: let them send notes again
          </button>
        )}
      </div>
      {error && <p className="text-label-md text-error">{error}</p>}
    </li>
  );
}
