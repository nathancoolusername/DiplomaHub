"use client";

import { useState, useTransition, type CSSProperties } from "react";
import { Flag, StickyNote, X } from "lucide-react";
import { removeFriendNoteAction, reportFriendNoteAction, sendFriendNoteAction } from "@/app/squads/actions";
import { field, press, pressQuiet, sm } from "@/components/design/kit";
import type { FriendNote } from "@/lib/data";
import { NOTE_COLOURS, NOTE_PAPER, noteTilt, type NoteColour } from "@/lib/desk-notes";

/** Notes friends left on your desk. They stay until you take them down, and nobody sees that you did. */
export function FriendNotes({ notes }: { notes: FriendNote[] }) {
  const [gone, setGone] = useState<string[]>([]);
  const [, start] = useTransition();
  const left = notes.filter((n) => !gone.includes(n.id));
  if (!left.length) return null;
  const away = (n: FriendNote, act: (id: string) => Promise<string | null>) => { setGone((g) => [...g, n.id]); start(async () => { if (await act(n.id)) setGone((g) => g.filter((x) => x !== n.id)); }); };
  return (
    <section aria-label="Notes from friends" className="flex flex-col gap-sm">
      <h2 className="text-label-lg font-semibold text-on-surface">{left.length === 1 ? "Someone left you a note" : `${left.length} notes from friends`}</h2>
      <ul className="flex flex-wrap gap-md">
        {left.map((n) => (
          <li key={n.id} className="relative flex min-h-28 w-44 flex-col justify-between gap-sm p-md pb-sm text-[#1b1b1f] shadow-[0_10px_18px_-12px_rgb(12_18_34/0.6)]" style={{ background: NOTE_PAPER[n.colour].paper, rotate: `${noteTilt(n.id)}deg` } as CSSProperties}>
            <button type="button" onClick={() => away(n, removeFriendNoteAction)} aria-label={`Take ${n.from}'s note down`} title="Take it down" className="absolute right-1 top-1 p-1 opacity-60 hover:opacity-100 cursor-pointer"><X size={14} /></button>
            <p className="whitespace-pre-wrap break-words pr-sm text-body-md leading-snug">{n.body}</p>
            <p className="flex items-center justify-between gap-xs text-label-md font-semibold">
              <span className="truncate">{n.from}</span>
              <button type="button" onClick={() => confirm(`Report this note? It comes down, and ${n.from} can't leave you another.`) && away(n, reportFriendNoteAction)} aria-label="Report this note" title="Report" className="p-1 opacity-50 hover:opacity-100 cursor-pointer"><Flag size={12} /></button>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** On the board, next to a friend: one note at a time. */
export function LeaveNote({ squadId, to, name, waiting }: { squadId: string; to: string; name: string; waiting: boolean }) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [colour, setColour] = useState<NoteColour>("yellow");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const quiet = "inline-flex items-center gap-xs text-label-sm text-on-surface-variant";
  if (waiting || sent) return <span className={quiet}><StickyNote size={12} aria-hidden="true" />Your note is on their desk</span>;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={`${quiet} hover:text-primary cursor-pointer`}><StickyNote size={12} aria-hidden="true" />Leave a note</button>;
  return (
    <form className="flex w-full flex-col gap-xs py-xs" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await sendFriendNoteAction(squadId, to, body, colour); setError(r); if (!r) setSent(true); }); }}>
      <input autoFocus value={body} maxLength={120} onChange={(e) => { setBody(e.target.value); setError(null); }} placeholder={`A note for ${name}'s desk`} aria-label={`A note for ${name}`} className={field} />
      <span className="flex flex-wrap items-center gap-sm">
        <span className="flex gap-1" role="radiogroup" aria-label="Colour">
          {NOTE_COLOURS.map((c) => <button key={c} type="button" role="radio" aria-checked={c === colour} aria-label={NOTE_PAPER[c].label} onClick={() => setColour(c)} style={{ background: NOTE_PAPER[c].paper }} className={`h-6 w-6 rounded-sm border cursor-pointer ${c === colour ? "border-on-surface" : "border-outline-variant"}`} />)}
        </span>
        <button type="submit" disabled={busy || !body.trim()} className={`${press} ${sm} cursor-pointer`}>{busy ? "Sticking…" : "Stick it on"}</button>
        <button type="button" onClick={() => setOpen(false)} className={`${pressQuiet} ${sm} cursor-pointer`}>Cancel</button>
      </span>
      {error && <span className="text-label-md text-error" role="alert">{error}</span>}
    </form>
  );
}
