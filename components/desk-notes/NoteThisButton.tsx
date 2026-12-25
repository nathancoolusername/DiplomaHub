"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, StickyNote } from "lucide-react";
import { addDeskNote } from "@/app/lib/actions/desk-notes";
import { DESK_NOTE_ADDED, NOTE_COLOURS, NOTE_MAX_CHARS, NOTE_PAPER, type DeskNote, type NoteColour } from "@/lib/desk-notes";
import { press, sm } from "@/components/design/kit";
import { links } from "@/lib/practice/links";
import "./desk-notes.css";

/**
 * "Note" on a practice question: write a sticky note that lands on the desk
 * (Home, Hub, Practice) with a link back to this question. Give it `key`
 * per question, so each question starts with a fresh note.
 */
export function NoteThisButton({
  link,
  guest = false,
  suggestion = "",
  highlight = false,
  onStuck,
}: {
  link: { href: string; label: string };
  /** No account (the public question pages): the note goes on this page's desk, which keeps it in the browser. */
  guest?: boolean;
  /** Written on the note when it opens, to edit or keep. */
  suggestion?: string;
  /** The guided tour is pointing at it. */
  highlight?: boolean;
  onStuck?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [colour, setColour] = useState<NoteColour>("yellow");
  const [busy, setBusy] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);

  // Closes on Escape or a click outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const stick = async () => {
    if (!body.trim()) return setError("Write something on the note first");
    if (guest) {
      const note: DeskNote = { id: `guest-${crypto.randomUUID()}`, body: body.trim(), colour, x: Math.random() * 0.9, y: 0.1, z: Date.now() % 1_000_000, author: "me", link, pin: null, createdAt: new Date().toISOString() };
      window.dispatchEvent(new CustomEvent(DESK_NOTE_ADDED, { detail: note }));
      setStuck(true);
      setOpen(false);
      onStuck?.();
      return;
    }
    setBusy(true);
    setError(null);
    const r = await addDeskNote({ body, colour, link });
    setBusy(false);
    if (!r.success) return setError(r.error);
    setStuck(true);
    setOpen(false);
    onStuck?.();
  };

  const paper = NOTE_PAPER[colour];

  return (
    // Phones: placed against the question's card instead of this button, which can sit too far left for it to fit.
    <div ref={box} className="relative max-sm:static">
      <button
        type="button"
        onClick={() => {
          if (stuck) return;
          if (!open && !body) setBody(suggestion.slice(0, NOTE_MAX_CHARS));
          setOpen(!open);
        }}
        aria-expanded={open}
        className={`inline-flex items-center gap-xs rounded-lg px-sm py-xs text-label-md font-semibold cursor-pointer ${
          stuck ? "text-on-surface-variant" : "text-on-surface-variant hover:text-primary"
        } ${highlight && !stuck ? "ring-2 ring-primary text-primary" : ""}`}
        title={stuck ? "This note is on your desk" : "Stick a note about this question on your desk"}
      >
        {stuck ? <Check size={14} aria-hidden="true" /> : <StickyNote size={14} aria-hidden="true" />}
        {stuck ? "On your desk" : "Note"}
      </button>

      {open && (
        <div className="absolute right-0 top-full max-sm:right-sm max-sm:top-auto mt-xs z-40 w-[16rem] flex flex-col gap-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-sm shadow-[0_18px_40px_-24px_rgb(12_18_34/0.45)]">
          <div
            className="relative rounded-sm px-sm pt-sm pb-xs"
            style={{ background: `linear-gradient(to bottom, ${paper.fold}80 0, transparent 1.2rem), ${paper.paper}`, color: "#26232e", transform: "rotate(-1.2deg)" }}
          >
            <textarea
              autoFocus
              value={body}
              maxLength={NOTE_MAX_CHARS}
              onChange={(e) => setBody(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  stick();
                }
              }}
              rows={3}
              placeholder="e.g. forgot the minus sign again"
              aria-label="Note text"
              className="desk-note-text block text-[1.3rem]"
            />
            <p className="text-label-sm font-semibold text-[#26232e]/65 truncate">{link.label} ↗</p>
          </div>
          <div className="flex items-center justify-between gap-sm">
            <div className="flex items-center gap-1" role="group" aria-label="Note colour">
              {NOTE_COLOURS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className="desk-swatch"
                  style={{ background: NOTE_PAPER[c].paper, ["--paper" as string]: NOTE_PAPER[c].paper }}
                  aria-label={NOTE_PAPER[c].label}
                  aria-pressed={colour === c}
                  onClick={() => setColour(c)}
                />
              ))}
            </div>
            <button type="button" onClick={stick} disabled={busy} className={`${press} ${sm} cursor-pointer`}>
              Stick it
            </button>
          </div>
          {error ? (
            <p className="text-label-sm text-error">{error}</p>
          ) : guest ? (
            <p className="text-label-sm text-on-surface-variant">It lands on your desk, under the question.</p>
          ) : (
            <p className="text-label-sm text-on-surface-variant">
              It goes on your desk on <Link href={links.practice()} className="underline hover:text-primary">Practice</Link>, Home and the Hub, with a link back here.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
