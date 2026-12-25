"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { ArrowUpRight, Eye, EyeOff, LayoutGrid, Plus, X } from "lucide-react";
import { addDeskNote, deleteDeskNote, placeDeskNotes, updateDeskNote } from "@/app/lib/actions/desk-notes";
import {
  NOTE_COLOURS,
  NOTE_MAX_CHARS,
  NOTE_MAX_COUNT,
  NOTE_PAPER,
  DESK_FULL_MESSAGE,
  DESK_NOTE_ADDED,
  DESK_NOTE_REMOVED,
  clamp01,
  cleanNoteLink,
  cleanPin,
  deskRows,
  freeSpot,
  lineUp,
  noteTilt,
  type DeskNote,
  type DeskPage,
  type DeskPin,
  type NoteColour,
} from "@/lib/desk-notes";
import { useFollowServer } from "@/lib/use-follow-server";
import { kicker, pressQuiet, sm } from "@/components/design/kit";
import "./desk-notes.css";

type Drag = {
  id: string;
  /** Where the press started, and where the pointer is now (viewport). */
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  /** Where in the note it was grabbed, and the note's size (without the tilt). */
  gx: number;
  gy: number;
  w: number;
  h: number;
  moved: boolean;
};

/**
 * Desk notes: the student's sticky notes. The box is the same on Home, Hub
 * and Practice. Drag a note out of the box to pin it anywhere on this page
 * (it then shows only here); drag it back in to take it everywhere again.
 * Tap to write, pick a colour, peel one off (with Undo). New notes come off
 * the pad. "Tidy up" puts this page's pinned notes back in the box (and lines
 * them all up when none are out or there's more than one row), "Hide
 * notes" clears them off the page for a while (this browser). Bro sticks
 * his notes in the box (leave_note), signed "Bro". The box is one row high and
 * grows another whenever the notes no longer fit side by side. On
 * phones every note of this page sits in a row you scroll sideways, two rows
 * once there are more than four.
 *
 * `persist={false}` (the /dev preview) keeps everything in the page.
 */
export function DeskNotes({
  initial,
  page,
  persist = true,
  guest = false,
  title = "Desk notes",
}: {
  initial: DeskNote[];
  page: DeskPage;
  persist?: boolean;
  /** Signed out (the Hub): the notes live in this browser and move to the account at sign-in. */
  guest?: boolean;
  title?: string;
}) {
  const [notes, setNotes] = useState<DeskNote[]>(initial);
  // Nothing goes to the server: the /dev preview, or a guest (whose notes are kept in this browser).
  const offline = !persist || guest;
  // The page was re-read (Bro stuck one on or took one off while this desk was loading or away).
  useFollowServer(initial, notes, setNotes, !offline);
  const [editing, setEditing] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [pressing, setPressing] = useState<string | null>(null);
  const [dragPos, setDragPos] = useState<{ id: string; left: number; top: number } | null>(null);
  // Just dropped in the box: how far from its new place it was let go, so it settles from there.
  const [landing, setLanding] = useState<{ id: string; dx: number; dy: number } | null>(null);
  const [fresh, setFresh] = useState<string[]>([]);
  const [leaving, setLeaving] = useState<string[]>([]);
  const [undo, setUndo] = useState<DeskNote | null>(null);
  const [error, setError] = useState<string | null>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const keyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tmp = useRef(0);
  const narrow = useNarrow();
  const pageWidth = usePageWidth(); // 0 on the server: pinned notes draw after hydration
  const hidden = useHidden();
  // Pinned notes rise in when the page first draws them; after that the layer
  // also appears for drags, and a held note must not move.
  const [layerSettled, setLayerSettled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLayerSettled(true), 1000);
    return () => clearTimeout(t);
  }, []);

  // ── Bro sticks a note on from the bar (or it's undone there): the box follows straight away ──
  useEffect(() => {
    const added = (e: Event) => {
      const note = (e as CustomEvent<DeskNote>).detail;
      if (!note?.id) return;
      setNotes((all) => (all.some((n) => n.id === note.id) ? all : [...all, note]));
      setFresh((f) => [...f, note.id]);
      setTimeout(() => setFresh((f) => f.filter((x) => x !== note.id)), 450);
    };
    const removed = (e: Event) => {
      const id = (e as CustomEvent<{ id: string }>).detail?.id;
      if (id) setNotes((all) => all.filter((n) => n.id !== id));
    };
    window.addEventListener(DESK_NOTE_ADDED, added);
    window.addEventListener(DESK_NOTE_REMOVED, removed);
    return () => {
      window.removeEventListener(DESK_NOTE_ADDED, added);
      window.removeEventListener(DESK_NOTE_REMOVED, removed);
    };
  }, []);

  // ── Guests: the notes are kept in this browser (read after hydration, saved on every change) ──
  const [guestLoaded, setGuestLoaded] = useState(false);
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!guest) return;
    setNotes(readGuestNotes());
    setGuestLoaded(true);
  }, [guest]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!guest || !guestLoaded) return;
    writeGuestNotes(notes.filter((n) => !n.id.startsWith("tmp-") && n.body));
  }, [guest, guestLoaded, notes]);

  // ── Signed in with notes left from a guest visit: they move to the account, once ──
  useEffect(() => {
    if (!persist || guest) return;
    const left = readGuestNotes();
    if (left.length === 0) return;
    writeGuestNotes([]); // first, so a second tab doesn't add them twice
    let cancelled = false;
    void (async () => {
      const kept: DeskNote[] = [];
      const failed: DeskNote[] = [];
      for (const n of left) {
        const r = await addDeskNote({ body: n.body, colour: n.colour, x: n.x, y: n.y, z: n.z, link: n.link, pin: n.pin });
        if (r.success) kept.push(r.data);
        else failed.push(n);
      }
      if (failed.length > 0) writeGuestNotes(failed); // tried again next visit (writes are limited per minute)
      if (!cancelled && kept.length > 0) setNotes((all) => [...all, ...kept.filter((k) => !all.some((n) => n.id === k.id))]);
    })();
    return () => {
      cancelled = true;
    };
  }, [persist, guest]);

  // The undo offer fades after a few seconds.
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(t);
  }, [undo]);

  const topZ = (list = notes) => Math.max(0, ...list.map((n) => n.z)) + 1;
  const patch = (id: string, p: Partial<DeskNote>) => setNotes((all) => all.map((n) => (n.id === id ? { ...n, ...p } : n)));
  const fail = (message: string) => {
    setError(message);
    setTimeout(() => setError((e) => (e === message ? null : e)), 5000);
  };
  const save = async (id: string, p: Parameters<typeof updateDeskNote>[1]) => {
    if (offline || id.startsWith("tmp-")) return;
    const r = await updateDeskNote(id, p);
    if (!r.success) fail(r.error);
  };
  const markFresh = (id: string) => {
    setFresh((f) => [...f, id]);
    setTimeout(() => setFresh((f) => f.filter((x) => x !== id)), 450);
  };

  const inBox = notes.filter((n) => !n.pin);
  const pinnedHere = notes.filter((n) => n.pin?.page === page);
  /** A note's left edge on the page, kept on screen whatever the width. */
  const noteW = pageWidth < 768 ? 160 : 184;
  const pinLeft = (pin: DeskPin) => Math.min(Math.max(4, pageWidth / 2 + pin.x), Math.max(4, pageWidth - noteW - 4));

  /** How many notes fit side by side in the box right now (set by its width, in desk-notes.css). */
  const perRow = () => Number(boardRef.current && getComputedStyle(boardRef.current).getPropertyValue("--per")) || 6;

  // ── New note: off the pad, into a free spot in the box, straight into writing ──
  const newNote = () => {
    if (notes.length >= NOTE_MAX_COUNT) return fail(DESK_FULL_MESSAGE);
    const spot = freeSpot(inBox, perRow());
    const id = `tmp-${++tmp.current}`;
    const note: DeskNote = { id, body: "", colour: "yellow", x: spot.x, y: spot.y, z: topZ(), author: "me", link: null, pin: null, createdAt: new Date().toISOString() };
    setNotes((all) => [...all, note]);
    markFresh(id);
    setEditing(id);
    setSelected(id);
  };

  // ── Writing ──
  const finishEdit = async (id: string, body: string) => {
    setEditing(null);
    const note = notes.find((n) => n.id === id);
    if (!note) return;
    const text = body.trim();
    if (id.startsWith("tmp-")) {
      // A new note left empty just goes; otherwise it's saved now.
      if (!text) return setNotes((all) => all.filter((n) => n.id !== id));
      patch(id, { body: text });
      if (offline) return patch(id, { id: guest ? `guest-${crypto.randomUUID()}` : `demo-${id}` });
      const r = await addDeskNote({ body: text, colour: note.colour, x: note.x, y: note.y, z: note.z, link: note.link });
      if (r.success) {
        // Keep whatever happened to it while it saved (moved, recoloured, pinned), and save that too.
        const now = latest.current.find((n) => n.id === id);
        setNotes((all) => all.filter((n) => n.id !== r.data.id).map((n) => (n.id === id ? { ...r.data, x: n.x, y: n.y, colour: n.colour, z: n.z, pin: n.pin } : n)));
        if (now && (now.x !== r.data.x || now.y !== r.data.y || now.colour !== r.data.colour || now.pin))
          save(r.data.id, { x: now.x, y: now.y, z: now.z, colour: now.colour, pin: now.pin });
      } else {
        setNotes((all) => all.filter((n) => n.id !== id));
        fail(r.error);
      }
      return;
    }
    if (!text) return peel(note); // Clearing a note's text peels it off (with Undo).
    if (text === note.body) return;
    patch(id, { body: text });
    save(id, { body: text });
  };

  // ── Colour ──
  const recolour = (note: DeskNote, colour: NoteColour) => {
    patch(note.id, { colour });
    save(note.id, { colour });
  };

  // ── Peel off, with Undo ──
  const peel = async (note: DeskNote) => {
    setLeaving((l) => [...l, note.id]);
    setEditing(null);
    setTimeout(() => {
      setNotes((all) => all.filter((n) => n.id !== note.id));
      setLeaving((l) => l.filter((x) => x !== note.id));
    }, 220);
    if (note.id.startsWith("tmp-")) return;
    setUndo(note);
    if (offline) return;
    const r = await deleteDeskNote(note.id);
    if (!r.success) {
      fail(r.error);
      setUndo(null);
      setNotes((all) => (all.some((n) => n.id === note.id) ? all : [...all, note]));
    }
  };
  const restore = async () => {
    const note = undo;
    if (!note) return;
    setUndo(null);
    const back = { ...note, z: topZ() };
    if (offline) {
      setNotes((all) => [...all, back]);
      return markFresh(back.id);
    }
    const r = await addDeskNote({ body: note.body, colour: note.colour, x: note.x, y: note.y, z: back.z, link: note.link, pin: note.pin });
    if (!r.success) return fail(r.error);
    // Bro's note comes back as theirs (only the server can sign for Bro); it reads the same.
    setNotes((all) => [...all.filter((n) => n.id !== r.data.id), r.data]);
    markFresh(r.data.id);
  };

  // ── Tidy up: this page's pinned notes back into the box. With none out, or more than one row, every note is lined up ──
  const tidy = () => {
    const per = perRow();
    const all = [...inBox, ...pinnedHere];
    let z = topZ();
    let moves: { id: string; x: number; y: number; z: number }[];
    if (pinnedHere.length === 0 || deskRows(all.length, per) > 1) {
      // The pinned ones go last, after the notes already in the box.
      moves = lineUp([...inBox, ...pinnedHere.map((n) => ({ ...n, x: 1, y: 1 }))], per).map(({ note, x, y }) => ({ id: note.id, x, y, z: z++ }));
    } else {
      let box = inBox;
      moves = pinnedHere.map((n) => {
        const spot = freeSpot(box, per, all.length);
        box = [...box, { ...n, ...spot }];
        return { id: n.id, x: spot.x, y: spot.y, z: z++ };
      });
    }
    setLanding(null);
    setNotes((list) => list.map((n) => {
      const m = moves.find((x) => x.id === n.id);
      return m ? { ...n, x: m.x, y: m.y, z: m.z, pin: null } : n;
    }));
    const saved = moves.filter((m) => !m.id.startsWith("tmp-"));
    if (!offline && saved.length > 0) void placeDeskNotes(saved).then((r) => !r.success && fail(r.error));
    if (pinnedHere.length > 0) boardRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  // ── Dragging ─────────────────────────────────────────────────────────
  // A press that moves more than a few pixels drags, a tap writes. While it
  // drags, the note is drawn on the page layer (wherever it came from) and the
  // page scrolls when it nears the top or bottom. Dropped inside the box it
  // goes back in the box; anywhere else it's pinned on this page.
  // The listeners read the latest state through `live`, so they're set up once per press.
  const live = useRef({ notes, page, pageWidth, hidden, save, patch, topZ });
  const latest = useRef(notes);
  useLayoutEffect(() => {
    live.current = { notes, page, pageWidth, hidden, save, patch, topZ };
    latest.current = notes;
  });

  const onPointerDown = (e: PointerEvent<HTMLDivElement>, note: DeskNote) => {
    if (narrow || e.button !== 0 || editing === note.id) return;
    if ((e.target as HTMLElement).closest("[data-no-drag]")) return;
    // Measured without the tilt: offsetWidth, and the middle of the rotated box.
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const left = r.left + r.width / 2 - w / 2;
    const top = r.top + r.height / 2 - h / 2;
    drag.current = { id: note.id, sx: e.clientX, sy: e.clientY, cx: e.clientX, cy: e.clientY, gx: e.clientX - left, gy: e.clientY - top, w, h, moved: false };
    // No text selection or focus jump while dragging; a tap still opens the note for writing.
    e.preventDefault();
    // Touch (iPad): hold the page still from the first move, or Safari starts scrolling
    // and cancels the drag. Added here, not in the effect, so no early touchmove slips by.
    if (e.pointerType !== "mouse") window.addEventListener("touchmove", holdPage, { passive: false });
    setPressing(note.id);
  };

  useEffect(() => {
    if (!pressing) return;
    let raf = 0;
    let last = "";
    const place = () => {
      const d = drag.current;
      if (!d?.moved) return;
      const docW = document.documentElement.clientWidth;
      const left = Math.min(Math.max(0, d.cx - d.gx + window.scrollX), docW - d.w);
      const top = Math.max(0, d.cy - d.gy + window.scrollY);
      const key = `${left},${top}`;
      if (key === last) return;
      last = key;
      setDragPos({ id: d.id, left, top });
    };
    const move = (e: globalThis.PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      d.cx = e.clientX;
      d.cy = e.clientY;
      if (!d.moved) {
        if (Math.hypot(d.cx - d.sx, d.cy - d.sy) < 5) return;
        d.moved = true;
        document.body.style.userSelect = "none";
        setSelected(d.id);
        setEditing(null);
        setLanding(null);
        live.current.patch(d.id, { z: live.current.topZ() });
        place();
        raf = requestAnimationFrame(tick);
      }
      // After that the note follows once a frame (tick), not on every move: iPads send 120 a second.
    };
    // Near the top or bottom of the window, the page scrolls (faster the closer it gets).
    const tick = () => {
      const d = drag.current;
      if (!d) return;
      const edge = 70;
      const speed = d.cy < edge ? -(edge - d.cy) / 3 : d.cy > window.innerHeight - edge ? (d.cy - (window.innerHeight - edge)) / 3 : 0;
      if (speed) window.scrollBy(0, speed);
      place();
      raf = requestAnimationFrame(tick);
    };
    const up = (e: globalThis.PointerEvent) => {
      const d = drag.current;
      drag.current = null;
      setPressing(null);
      setDragPos(null);
      if (!d) return;
      const { notes: all, page: here, save: saveNote, patch: patchNote } = live.current;
      const note = all.find((n) => n.id === d.id);
      if (!note) return;
      if (!d.moved) {
        setSelected(d.id);
        setEditing(d.id);
        return;
      }
      const left = d.cx - d.gx; // viewport
      const top = d.cy - d.gy;
      const board = boardRef.current;
      const box = board?.getBoundingClientRect();
      const overBox = box && e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom;
      if (overBox && board) {
        // Inside the box's border, which is what the note's place is measured from (desk-notes.css).
        const inLeft = left - box.left - board.clientLeft;
        const inTop = top - box.top - board.clientTop;
        const freeW = board.clientWidth - d.w;
        const freeH = board.clientHeight - d.h;
        const x = clamp01(inLeft / Math.max(1, freeW));
        const y = clamp01(inTop / Math.max(1, freeH));
        setLanding({ id: d.id, dx: inLeft - x * freeW, dy: inTop - y * freeH });
        patchNote(d.id, { x, y, pin: null });
        saveNote(d.id, { x, y, z: note.z, pin: null });
      } else {
        const docW = document.documentElement.clientWidth;
        const pin: DeskPin = {
          page: here,
          x: Math.round(Math.min(Math.max(0, left + window.scrollX), docW - d.w) - docW / 2),
          y: Math.round(Math.max(0, top + window.scrollY)),
        };
        patchNote(d.id, { pin });
        saveNote(d.id, { z: note.z, pin });
        if (live.current.hidden) setHiddenStored(false);
      }
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("scroll", place, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      document.body.style.userSelect = "";
      window.removeEventListener("touchmove", holdPage);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("scroll", place);
    };
  }, [pressing]);

  // ── Keyboard: Enter writes, arrows move (Shift: further), Delete peels off ──
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>, note: DeskNote) => {
    if (editing === note.id || e.target !== e.currentTarget) return;
    if (e.key === "Enter") {
      e.preventDefault();
      setEditing(note.id);
      return;
    }
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      peel(note);
      return;
    }
    const dir = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
    if (!dir || narrow) return;
    e.preventDefault();
    let p: Parameters<typeof updateDeskNote>[1];
    if (note.pin) {
      const step = e.shiftKey ? 64 : 16;
      const pin = { ...note.pin, x: note.pin.x + dir[0] * step, y: Math.max(0, note.pin.y + dir[1] * step) };
      patch(note.id, { pin });
      p = { pin };
    } else {
      const step = e.shiftKey ? 0.1 : 0.025;
      const x = clamp01(note.x + dir[0] * step);
      const y = clamp01(note.y + dir[1] * step * 2);
      patch(note.id, { x, y });
      p = { x, y };
    }
    if (keyTimer.current) clearTimeout(keyTimer.current);
    keyTimer.current = setTimeout(() => save(note.id, p), 500);
  };

  const byZ = (a: DeskNote, b: DeskNote) => a.z - b.z || a.createdAt.localeCompare(b.createdAt);
  const dragId = dragPos?.id ?? null;
  // Phones: the box's notes and this page's pinned ones, newest first, in one row.
  const rowNotes = [...inBox, ...pinnedHere].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  // A note dragged out of the box stays there, invisible, while its copy follows the finger:
  // removing the element a touch started on makes iPad Safari drop the drag and scroll instead.
  const boxNotes = [...inBox].sort(byZ);
  // The page layer: this page's pinned notes (unless hidden), and whichever note is being dragged.
  const layerNotes = pageWidth > 0 && !narrow ? [...(hidden ? [] : pinnedHere), ...notes.filter((n) => n.id === dragId && !(n.pin?.page === page && !hidden))].sort(byZ) : [];
  const full = notes.length >= NOTE_MAX_COUNT;

  const noteProps = (note: DeskNote, layer: number) => ({
    note,
    layer: dragId === note.id ? 60 : layer,
    editing: editing === note.id,
    selected: selected === note.id,
    dragging: dragId === note.id,
    landing: landing?.id === note.id ? landing : null,
    isNew: fresh.includes(note.id),
    isLeaving: leaving.includes(note.id),
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => onPointerDown(e, note),
    onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => onKeyDown(e, note),
    onTap: () => {
      if (!narrow) return;
      setSelected(note.id);
      setEditing(note.id);
    },
    onFinish: (body: string) => finishEdit(note.id, body),
    onCancel: () => {
      if (note.id.startsWith("tmp-") && !note.body) setNotes((all) => all.filter((n) => n.id !== note.id));
      setEditing(null);
    },
    onColour: (c: NoteColour) => recolour(note, c),
    onPeel: () => peel(note),
    // Settled in the box: arrow keys glide the note again.
    onLanded: () => setLanding(null),
  });

  return (
    <section data-tour="desk-notes" className="flex flex-col gap-sm" aria-labelledby="desk-notes-title">
      <div className="flex flex-wrap items-end justify-between gap-md">
        <div className="flex flex-col gap-0.5">
          <h2 id="desk-notes-title" className={kicker}>
            {title}
          </h2>
          <p className="text-label-md text-on-surface-variant">
            {notes.length === 0
              ? "Reminders, a formula, a pep talk. Only you see them."
              : narrow
                ? "Tap a note to write on it."
                : "Tap a note to write. Drag one out of the box to pin it anywhere on this page."}
            {notes.length >= NOTE_MAX_COUNT - 3 && <span className="tabular-nums"> {notes.length} of {NOTE_MAX_COUNT}.</span>}
            {guest && (
              <>
                {" "}They stay in this browser.{" "}
                <Link href="/login?next=/hub" className="font-semibold text-primary hover:underline">
                  Sign in
                </Link>{" "}
                to keep them everywhere.
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-sm">
          {!narrow && (pinnedHere.length > 0 || inBox.length > 3) && (
            <button
              type="button"
              onClick={tidy}
              className={`${pressQuiet} ${sm} cursor-pointer`}
              title={pinnedHere.length > 0 ? "Put this page's notes back in the box" : "Line the notes up in rows"}
            >
              <LayoutGrid size={15} aria-hidden="true" />
              Tidy up
            </button>
          )}
          {!narrow && pinnedHere.length > 0 && (
            <button
              type="button"
              onClick={() => setHiddenStored(!hidden)}
              aria-pressed={hidden}
              className={`${pressQuiet} ${sm} cursor-pointer`}
              title={hidden ? "Show the notes pinned on the page" : "Hide the notes pinned on the page (on every page, until you show them)"}
            >
              {hidden ? <Eye size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />}
              {hidden ? `Show notes (${pinnedHere.length})` : "Hide notes"}
            </button>
          )}
          <button
            type="button"
            onClick={newNote}
            disabled={full}
            className="desk-pad-button group shrink-0 whitespace-nowrap inline-flex items-center gap-sm rounded-lg px-xs py-xs text-label-lg font-semibold text-on-surface hover:text-primary cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            title={full ? DESK_FULL_MESSAGE : "Stick a new note in the box"}
          >
            <span className="desk-pad" aria-hidden="true">
              <span />
              <span />
              <span>
                <Plus size={18} strokeWidth={2.5} />
              </span>
            </span>
            New note
          </button>
        </div>
      </div>

      <div className="desk-fit">
        <div
          ref={boardRef}
          // As many rows high as the notes need at this width (the CSS picks one of these); a slim strip while the box is empty (an unused box takes almost no room).
          className={narrow ? "desk-row" : `desk-board${inBox.length === 0 ? " desk-board-empty" : ""}`}
          style={narrow ? undefined : (Object.fromEntries([2, 3, 4, 5, 6].map((per) => [`--rows-${per}`, deskRows(inBox.length, per)])) as CSSProperties)}
          data-two-rows={narrow && rowNotes.length > 4 ? "" : undefined}
          data-drop={dragId && !narrow ? "" : undefined}
          onPointerDown={(e) => {
            // A tap on the empty box puts the tools away.
            if (e.target === e.currentTarget) setSelected(null);
          }}
        >
          {!narrow && boxNotes.length === 0 && (
            <button
              type="button"
              onClick={newNote}
              className="absolute inset-0 m-auto h-fit w-fit max-w-[90%] truncate text-center font-[family-name:var(--font-hand)] text-[1.35rem] leading-tight text-on-surface-variant/70 hover:text-primary cursor-pointer"
            >
              {pinnedHere.length > 0 ? "Your notes are out on the page. Tap for a new one." : "Nothing stuck here yet. Tap for your first note."}
            </button>
          )}
          {narrow && rowNotes.length === 0 && (
            <button type="button" onClick={newNote} className="font-[family-name:var(--font-hand)] text-[1.4rem] text-on-surface-variant/70 px-sm py-lg cursor-pointer">
              Nothing stuck here yet. Tap for your first note.
            </button>
          )}
          {(narrow ? rowNotes : boxNotes).map((note, i) =>
            !narrow && note.id === dragId ? (
              <Note key={note.id} {...noteProps(note, i + 1)} dragging={false} ghost />
            ) : (
              <Note key={note.id} {...noteProps(note, i + 1)} />
            ),
          )}
        </div>
      </div>

      <div className="min-h-5 text-label-md" aria-live="polite">
        {error ? (
          <span className="text-error">{error}</span>
        ) : undo ? (
          <span className="text-on-surface-variant">
            Note peeled off.{" "}
            <button type="button" onClick={restore} className="font-semibold text-primary hover:underline cursor-pointer">
              Undo
            </button>
          </span>
        ) : null}
      </div>

      {/* The page layer: pinned notes scroll with the page, above its content and under the header. */}
      {layerNotes.length > 0 &&
        createPortal(
          // Drawn only once the browser knows the page width: rises in rather than popping.
          <div className={layerSettled ? "desk-layer" : "desk-layer rise"}>
            {layerNotes.map((note, i) => (
              <Note
                key={note.id}
                {...noteProps(note, i + 1)}
                pos={dragPos?.id === note.id ? { left: dragPos.left, top: dragPos.top } : note.pin ? { left: pinLeft(note.pin), top: note.pin.y } : undefined}
              />
            ))}
          </div>,
          document.body,
        )}
    </section>
  );
}

function Note({
  note,
  layer,
  editing,
  selected,
  dragging,
  landing,
  isNew,
  isLeaving,
  onPointerDown,
  onKeyDown,
  onTap,
  onFinish,
  onCancel,
  onColour,
  onPeel,
  onLanded,
  pos,
  ghost = false,
}: {
  note: DeskNote;
  layer: number;
  editing: boolean;
  selected: boolean;
  dragging: boolean;
  /** Just dropped in the box: where it was let go, in pixels from its new place. */
  landing: { dx: number; dy: number } | null;
  isNew: boolean;
  isLeaving: boolean;
  onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
  onTap: () => void;
  onFinish: (body: string) => void;
  onCancel: () => void;
  onColour: (c: NoteColour) => void;
  onPeel: () => void;
  onLanded: () => void;
  /** On the page layer: where it sits on the page, in pixels. */
  pos?: { left: number; top: number };
  /** Left behind in the box while its copy is dragged: invisible, but still under the finger. */
  ghost?: boolean;
}) {
  const paper = NOTE_PAPER[note.colour];

  return (
    <div
      role="group"
      aria-label={note.body ? `Note${note.author === "bro" ? " from Bro" : ""}: ${note.body}` : "New note"}
      tabIndex={editing ? -1 : 0}
      className="desk-note"
      data-editing={editing || undefined}
      data-selected={selected || undefined}
      data-dragging={dragging || undefined}
      data-landing={landing ? "" : undefined}
      data-new={isNew || undefined}
      data-leaving={isLeaving || undefined}
      data-ghost={ghost || undefined}
      aria-hidden={ghost || undefined}
      style={
        {
          "--x": note.x,
          "--y": note.y,
          "--tilt": `${noteTilt(note.id)}deg`,
          "--paper": paper.paper,
          "--fold": paper.fold,
          zIndex: layer,
          ...(landing ? { "--dx": `${landing.dx}px`, "--dy": `${landing.dy}px` } : null),
          ...(pos ? { left: pos.left, top: pos.top } : null),
        } as CSSProperties
      }
      onPointerDown={onPointerDown}
      onClick={(e) => {
        if (!(e.target as HTMLElement).closest("[data-no-drag]") && !editing) onTap();
      }}
      onKeyDown={onKeyDown}
      onAnimationEnd={(e) => {
        if (e.animationName === "desk-note-land") onLanded();
      }}
    >
      {/* Tools: the six colours and peel off. */}
      <div className="desk-note-tools absolute -top-3 right-1.5 flex items-center gap-1 rounded-full bg-white/90 px-1.5 py-1 shadow-sm" data-no-drag>
        {NOTE_COLOURS.map((c) => (
          <button
            key={c}
            type="button"
            className="desk-swatch"
            style={{ background: NOTE_PAPER[c].paper, ["--paper" as string]: NOTE_PAPER[c].paper }}
            aria-label={`${NOTE_PAPER[c].label} note`}
            aria-pressed={note.colour === c}
            // Keeps the text box open while picking a colour.
            onPointerDown={(e) => e.preventDefault()}
            onClick={() => onColour(c)}
          />
        ))}
        <button
          type="button"
          onPointerDown={(e) => e.preventDefault()}
          onClick={onPeel}
          aria-label="Peel this note off"
          title="Peel off"
          className="ml-0.5 grid place-items-center size-4 rounded-full text-[#26232e]/70 hover:text-[#ba1a1a] cursor-pointer"
        >
          <X size={13} strokeWidth={2.75} />
        </button>
      </div>

      {editing ? (
        <NoteEditor initial={note.body} onFinish={onFinish} onCancel={onCancel} />
      ) : (
        <p className="desk-note-text" style={{ fontSize: textSize(note.body) }}>
          {note.body}
        </p>
      )}

      <div className="flex items-end justify-between gap-xs pt-1 min-h-5">
        {note.link ? (
          <Link
            href={note.link.href}
            data-no-drag
            className="inline-flex items-center gap-0.5 rounded px-1 -mx-1 text-label-sm font-semibold text-[#26232e]/75 hover:text-[#26232e] hover:bg-black/5 truncate max-w-[75%]"
          >
            {note.link.label}
            <ArrowUpRight size={12} aria-hidden="true" />
          </Link>
        ) : (
          <span />
        )}
        {editing ? null : note.author === "bro" ? (
          <span className="font-[family-name:var(--font-hand)] text-[1.05rem] text-[#26232e]/70 pr-3">— Bro</span>
        ) : null}
      </div>
    </div>
  );
}

/** Short notes write big; longer ones get smaller to fit. */
const textSize = (t: string) => (t.length <= 40 ? "1.55rem" : t.length <= 80 ? "1.3rem" : "1.12rem");

/** The text box while writing: mounted when writing starts, so it opens with the note's text. Saves on blur or Cmd/Ctrl+Enter; Escape cancels. */
function NoteEditor({ initial, onFinish, onCancel }: { initial: string; onFinish: (body: string) => void; onCancel: () => void }) {
  const [draft, setDraft] = useState(initial);
  const done = useRef(false);
  const area = useRef<HTMLTextAreaElement>(null);
  // Focus once when writing starts, with the caret at the end.
  useEffect(() => {
    const t = area.current;
    if (!t) return;
    t.focus();
    t.setSelectionRange(t.value.length, t.value.length);
  }, []);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    onFinish(draft);
  };
  return (
    <>
      <textarea
        ref={area}
        value={draft}
        maxLength={NOTE_MAX_CHARS}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={finish}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            done.current = true;
            onCancel();
          } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            finish();
          }
        }}
        placeholder="Write something…"
        aria-label="Note text"
        className="desk-note-text"
        style={{ fontSize: textSize(draft) }}
        data-no-drag
      />
      {draft.length > NOTE_MAX_CHARS - 30 && (
        <span className="absolute bottom-1.5 right-4 text-label-sm tabular-nums text-[#26232e]/55">{NOTE_MAX_CHARS - draft.length}</span>
      )}
    </>
  );
}

/** Hide notes: the notes pinned on pages stay off them, in this browser, until shown again. */
const HIDE_KEY = "dh-desk-notes-hidden";
const hideListeners = new Set<() => void>();
function subscribeHidden(cb: () => void) {
  hideListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    hideListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
}
function readHidden() {
  try {
    return localStorage.getItem(HIDE_KEY) === "1";
  } catch {
    return false;
  }
}
const GUEST_NOTES_KEY = "dh-guest-desk-notes";

/** A guest's notes from this browser (anything malformed is dropped). */
function readGuestNotes(): DeskNote[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(GUEST_NOTES_KEY) ?? "[]");
    if (!Array.isArray(v)) return [];
    return v
      .filter((n): n is DeskNote => !!n && typeof n === "object" && typeof n.id === "string" && typeof n.body === "string" && n.body.trim() !== "")
      .slice(0, NOTE_MAX_COUNT)
      .map((n) => ({
        ...n,
        body: n.body.slice(0, NOTE_MAX_CHARS),
        colour: (NOTE_COLOURS as readonly string[]).includes(n.colour) ? n.colour : "yellow",
        x: clamp01(n.x, 0.05),
        y: clamp01(n.y, 0.1),
        z: Number.isFinite(n.z) ? n.z : 0,
        author: "me" as const,
        link: n.link ? cleanNoteLink(n.link.href, n.link.label) : null,
        pin: cleanPin(n.pin, true),
      }));
  } catch {
    return [];
  }
}

function writeGuestNotes(notes: DeskNote[]) {
  try {
    if (notes.length === 0) localStorage.removeItem(GUEST_NOTES_KEY);
    else localStorage.setItem(GUEST_NOTES_KEY, JSON.stringify(notes));
  } catch {
    // storage off: they last until the page closes
  }
}

function setHiddenStored(hide: boolean) {
  try {
    if (hide) localStorage.setItem(HIDE_KEY, "1");
    else localStorage.removeItem(HIDE_KEY);
  } catch {
    // Private mode: it just won't be remembered.
  }
  hideListeners.forEach((f) => f());
}
function useHidden() {
  return useSyncExternalStore(subscribeHidden, readHidden, () => false);
}

/** The page's width without the scrollbar (pinned notes are placed from its middle). 0 on the server. */
function subscribeWidth(cb: () => void) {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
}
function usePageWidth() {
  return useSyncExternalStore(subscribeWidth, () => document.documentElement.clientWidth, () => 0);
}

/** While a note is held on a touch screen, the page doesn't scroll. */
function holdPage(e: TouchEvent) {
  if (e.cancelable) e.preventDefault();
}

const NARROW = "(max-width: 639px)";
function subscribe(cb: () => void) {
  const m = window.matchMedia(NARROW);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
/** Phones: the notes sit in a row instead of on the board. */
function useNarrow() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(NARROW).matches,
    () => false,
  );
}
