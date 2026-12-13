// Desk notes: sticky notes on the student's desk (migration 20270118120000).
// Shared by the board (client), the server actions and Bro's leave_note tool.

export const NOTE_COLOURS = ["yellow", "pink", "blue", "green", "orange", "lilac"] as const;
export type NoteColour = (typeof NOTE_COLOURS)[number];

/** Short on purpose: a sticky note, not an essay (the database allows 200). */
export const NOTE_MAX_CHARS = 120;
export const NOTE_MAX_COUNT = 12;
/** Window events: Bro stuck a note on (detail: DeskNote), or it was undone (detail: { id }). The desk on the page follows. */
export const DESK_NOTE_ADDED = "dh:desk-note-added";
export const DESK_NOTE_REMOVED = "dh:desk-note-removed";

export const DESK_FULL_MESSAGE = "Your desk is full: 12 notes. Peel one off first.";

/** The pages with a desk. A note pinned on one shows only there. */
export const DESK_PAGES = ["home", "hub", "practice"] as const;
export type DeskPage = (typeof DESK_PAGES)[number];
export const isDeskPage = (p: unknown): p is DeskPage => typeof p === "string" && (DESK_PAGES as readonly string[]).includes(p);

/** Where a note pinned on a page sits: its left edge in pixels from the middle of the page, its top in pixels from the top. */
export type DeskPin = { page: DeskPage; x: number; y: number };

/** A pin's numbers kept in range (the database checks the same). Null when it isn't a pin. */
export function cleanPin(pin: unknown): DeskPin | null {
  if (!pin || typeof pin !== "object") return null;
  const p = pin as Record<string, unknown>;
  if (!isDeskPage(p.page) || typeof p.x !== "number" || typeof p.y !== "number" || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
  return { page: p.page, x: Math.round(Math.min(5000, Math.max(-5000, p.x))), y: Math.round(Math.min(100000, Math.max(0, p.y))) };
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

/**
 * A free spot for a new note: the place on a loose grid furthest from the
 * notes already there, so a new note doesn't land on top of another.
 */
export function freeSpot(notes: Pick<DeskNote, "x" | "y">[]): { x: number; y: number } {
  const candidates: { x: number; y: number }[] = [];
  for (let gx = 0; gx <= 6; gx++) for (let gy = 0; gy <= 2; gy++) candidates.push({ x: gx / 6, y: gy / 2 });
  if (notes.length === 0) return { x: 0, y: 0.15 };
  let best = candidates[0];
  let bestD = -1;
  for (const c of candidates) {
    // Wider than tall: horizontal distance counts for more.
    const d = Math.min(...notes.map((n) => Math.hypot((n.x - c.x) * 2.2, n.y - c.y)));
    if (d > bestD + 1e-6) {
      best = c;
      bestD = d;
    }
  }
  return best;
}
