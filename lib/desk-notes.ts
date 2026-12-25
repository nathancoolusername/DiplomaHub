// Desk notes: sticky notes on the student's desk (migration 20270118120000).
// Shared by the board (client), the server actions and Bro's leave_note tool.

export const NOTE_COLOURS = ["yellow", "pink", "blue", "green", "orange", "lilac"] as const;
export type NoteColour = (typeof NOTE_COLOURS)[number];

/** Short on purpose: a sticky note, not an essay (the database allows 200). */
export const NOTE_MAX_CHARS = 120;
/** Not a limit students should ever meet: it only stops a script filling the table (the database checks the same). */
export const NOTE_MAX_COUNT = 200;
/** Window events: Bro stuck a note on (detail: DeskNote), or it was undone (detail: { id }). The desk on the page follows. */
export const DESK_NOTE_ADDED = "dh:desk-note-added";
export const DESK_NOTE_REMOVED = "dh:desk-note-removed";

export const DESK_FULL_MESSAGE = `Your desk is full: ${NOTE_MAX_COUNT} notes. Peel one off first.`;

/** The pages with a desk. A note pinned on one shows only there. */
export const DESK_PAGES = ["home", "hub", "practice"] as const;
/** The public question pages have a desk too, for visitors without an account: those pins only ever live in the browser (the database knows DESK_PAGES). */
export type DeskPage = (typeof DESK_PAGES)[number] | `questions/${string}`;
export const isDeskPage = (p: unknown): p is DeskPage => typeof p === "string" && (DESK_PAGES as readonly string[]).includes(p);

/** Where a note pinned on a page sits: its left edge in pixels from the middle of the page, its top in pixels from the top. */
export type DeskPin = { page: DeskPage; x: number; y: number };

/** A pin's numbers kept in range (the database checks the same). Null when it isn't a pin. `guest`: notes kept in the browser may be pinned on a public question page. */
export function cleanPin(pin: unknown, guest = false): DeskPin | null {
  if (!pin || typeof pin !== "object") return null;
  const p = pin as Record<string, unknown>;
  const known = isDeskPage(p.page) || (guest && typeof p.page === "string" && /^questions\/[a-z0-9/-]{1,80}$/.test(p.page));
  if (!known || typeof p.x !== "number" || typeof p.y !== "number" || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  return { page: p.page as DeskPage, x: Math.round(Math.min(5000, Math.max(-5000, p.x))), y: Math.round(Math.min(100000, Math.max(0, p.y))) };
}

export type DeskNote = {
  id: string;
  body: string;
  colour: NoteColour;
  /** Where it sits in the box: a fraction (0–1) of the box's free width and height. */
  x: number;
  y: number;
  /** Higher sits on top. */
  z: number;
  author: "me" | "bro";
  /** A page in DiplomaHub it points back to (a practice question), or null. */
  link: { href: string; label: string } | null;
  /** Pinned on a page instead of in the box (null: in the box, on every page). */
  pin: DeskPin | null;
  createdAt: string;
};

/** Paper colour, a darker fold shade and the ink colour, per note colour (fixed: notes look the same in every theme). */
export const NOTE_PAPER: Record<NoteColour, { paper: string; fold: string; label: string }> = {
  yellow: { paper: "#fff1a8", fold: "#f4dc6a", label: "Yellow" },
  pink: { paper: "#ffd3e1", fold: "#f6b0c7", label: "Pink" },
  blue: { paper: "#cfe8ff", fold: "#a8d0f5", label: "Blue" },
  green: { paper: "#d4f5c9", fold: "#b0e3a0", label: "Green" },
  orange: { paper: "#ffdcb5", fold: "#f8c18a", label: "Orange" },
  lilac: { paper: "#e5dcff", fold: "#cbbdf6", label: "Lilac" },
};

export const isNoteColour = (c: unknown): c is NoteColour => typeof c === "string" && (NOTE_COLOURS as readonly string[]).includes(c);

/** The note's text, tidied: trimmed, at most 3 blank-free line breaks in a row, cut to the limit. Null when empty. */
export function cleanNoteBody(body: unknown): string | null {
  if (typeof body !== "string") return null;
  const t = body.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim().slice(0, NOTE_MAX_CHARS);
  return t ? t : null;
}

/** Only links inside DiplomaHub ("/practice/…"), never another site. */
export function cleanNoteLink(href: unknown, label: unknown): { href: string; label: string } | null {
  if (typeof href !== "string" || !href.startsWith("/") || href.startsWith("//") || href.length > 300) return null;
  const l = typeof label === "string" && label.trim() ? label.trim().slice(0, 80) : "Open";
  return { href, label: l };
}

export const clamp01 = (n: unknown, fallback = 0.5) => (typeof n === "number" && Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback);

/** A slight, stable tilt per note (−3° to 3°), from its id. */
export function noteTilt(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return ((Math.abs(h) % 61) - 30) / 10;
}

/** How many rows high the box is for this many notes, with `perRow` side by side: it grows for as long as they need. */
export const deskRows = (count: number, perRow: number) => Math.max(1, Math.ceil(count / perRow));

/** The box's spare height in notes (desk-notes.css: 3rem in one row, 12rem more per row, notes 11rem high). */
const spareHeight = (rows: number) => (3 + 12 * (rows - 1)) / 11;
/** Row `r` (from 0, fractions too) as a place in the box, a little in from the top and bottom edges. */
const rowY = (r: number, rows: number) => {
  const edge = Math.min(0.05, 0.07 / spareHeight(rows));
  return edge + (r / Math.max(1, rows - 1)) * (1 - 2 * edge);
};

/**
 * A free spot for a new note: the place in the box that covers the least of
 * the notes already there. `perRow` is how many fit side by side (the server
 * doesn't know the width, so it assumes a full-width box); `total` is how many
 * notes the box will hold, which sets its height. In a single row the notes
 * alternate high and low, so when a second row opens they spread over both.
 */
export function freeSpot(notes: Pick<DeskNote, "x" | "y">[], perRow = 6, total = notes.length + 1): { x: number; y: number } {
  const rows = deskRows(total, perRow);
  const cols = Math.max(2, perRow);
  const freeW = cols - 1;
  const freeH = spareHeight(rows);
  let best = { x: 0, y: rowY(0, rows) };
  let least = Infinity;
  const tryRow = (r: number, c: number) => {
    const x = c / (cols - 1);
    const y = rowY(r, rows);
    const covered = notes.reduce((sum, n) => sum + Math.max(0, 1 - Math.abs(n.x - x) * freeW) * Math.max(0, 1 - Math.abs(n.y - y) * freeH), 0);
    if (covered < least - 1e-6) {
      best = { x, y };
      least = covered;
    }
  };
  const lines = Array.from({ length: Math.max(2, rows) }, (_, r) => r);
  for (let c = 0; c < cols; c++) for (const r of c % 2 ? [...lines].reverse() : lines) tryRow(r, c);
  // Every proper place taken (the box just grew, so the old rows moved apart): anywhere between the rows will do.
  if (least > 0 && rows > 1) for (let r = 0.25; r < rows - 1; r += 0.25) for (let c = 0; c < cols; c++) tryRow(r, c);
  return best;
}

/** Tidy up: every note in neat rows, keeping roughly the order they're in (top to bottom, left to right). */
export function lineUp<T extends Pick<DeskNote, "x" | "y">>(notes: T[], perRow: number): { note: T; x: number; y: number }[] {
  const rows = deskRows(notes.length, perRow);
  const line = (n: T) => Math.round(n.y * (rows - 1));
  return [...notes]
    .sort((a, b) => line(a) - line(b) || a.x - b.x)
    .map((note, i) => ({ note, x: (i % perRow) / Math.max(1, perRow - 1), y: rowY(Math.floor(i / perRow), rows) }));
}
