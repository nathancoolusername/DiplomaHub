"use server";

import { createClient } from "../supabase/server";
import { getCurrentUserId } from "../get-current-user";
import { checkRateLimit } from "../ratelimit";
import type { ActionResult } from "../types";
import { NOTE_MAX_COUNT, clamp01, cleanNoteBody, cleanNoteLink, cleanPin, freeSpot, isNoteColour, type DeskNote, type DeskPin, type NoteColour } from "@/lib/desk-notes";
import { NOTE_COLUMNS, toNote, type NoteRow } from "@/lib/data/supabase/desk-notes";

// Desk notes: the student's own sticky notes (owner-only through RLS; the
// database only stops runaway numbers). Notes are private, so the word filter isn't run on
// them; Bro's notes are filtered in lib/data/supabase/desk-notes.ts.

const friendly = (message: string) => (/desk is full/.test(message) ? message : "Couldn't save that. Try again?");

/**
 * Sticks a new note on the desk (from the pad, or from a practice question with
 * a link back). Without a place, it goes in a free spot on top of the pile.
 */
export async function addDeskNote(input: {
  body: string;
  colour?: NoteColour;
  x?: number;
  y?: number;
  z?: number;
  link?: { href: string; label: string } | null;
  /** Pinned on a page (Undo of a pinned note), or in the box. */
  pin?: DeskPin | null;
}): Promise<ActionResult<DeskNote>> {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Log in first" };
  const body = cleanNoteBody(input.body);
  if (!body) return { success: false, error: "Write something on the note first" };
  const rateLimit = await checkRateLimit("write", userId);
  if (!rateLimit.allowed) return { success: false, error: rateLimit.error };
  const link = input.link ? cleanNoteLink(input.link.href, input.link.label) : null;
  const supabase = await createClient();
  let place = { x: clamp01(input.x, 0.05), y: clamp01(input.y, 0.1), z: Math.round(Number(input.z) || 0) };
  if (input.x === undefined || input.y === undefined || input.z === undefined) {
    const { data: others } = await supabase.from("desk_notes").select("x, y, z, page").eq("user_id", userId);
    const rows = (others ?? []) as { x: number; y: number; z: number; page: string | null }[];
    const spot = freeSpot(rows.filter((r) => !r.page));
    place = { x: input.x ?? spot.x, y: input.y ?? spot.y, z: input.z ?? Math.max(0, ...rows.map((r) => r.z)) + 1 };
  }
  const { data, error } = await supabase
    .from("desk_notes")
    .insert({
      user_id: userId,
      body,
      colour: isNoteColour(input.colour) ? input.colour : "yellow",
      x: clamp01(place.x, 0.05),
      y: clamp01(place.y, 0.1),
      z: Math.max(0, Math.min(1_000_000, Math.round(place.z))),
      link_href: link?.href ?? null,
      link_label: link?.label ?? null,
      ...pinColumns(input.pin ?? null),
    })
    .select(NOTE_COLUMNS)
    .single();
  if (error) return { success: false, error: friendly(error.message) };
  return { success: true, data: toNote(data as NoteRow) };
}

function pinColumns(pin: unknown) {
  const p = cleanPin(pin);
  return { page: p?.page ?? null, page_x: p?.x ?? null, page_y: p?.y ?? null };
}

/**
 * Moves, recolours or rewrites one of the student's notes. `pin` moves it out
 * of the box onto a page, `pin: null` back into the box. No rate limit:
 * dragging saves on every drop.
 */
export async function updateDeskNote(
  id: string,
  patch: { body?: string; colour?: NoteColour; x?: number; y?: number; z?: number; pin?: DeskPin | null },
): Promise<ActionResult<null>> {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Log in first" };
  const row: Record<string, unknown> = {};
  if (patch.body !== undefined) {
    const body = cleanNoteBody(patch.body);
    if (!body) return { success: false, error: "A note can't be empty" };
    row.body = body;
    row.updated_at = new Date().toISOString();
  }
  if (patch.colour !== undefined && isNoteColour(patch.colour)) row.colour = patch.colour;
  if (patch.x !== undefined) row.x = clamp01(patch.x);
  if (patch.y !== undefined) row.y = clamp01(patch.y);
  if (patch.z !== undefined) row.z = Math.max(0, Math.min(1_000_000, Math.round(Number(patch.z) || 0)));
  if (patch.pin !== undefined) Object.assign(row, pinColumns(patch.pin));
  if (Object.keys(row).length === 0) return { success: true, data: null };
  const supabase = await createClient();
  const { error } = await supabase.from("desk_notes").update(row).eq("id", id).eq("user_id", userId);
  if (error) return { success: false, error: friendly(error.message) };
  return { success: true, data: null };
}

/** Tidy up: new places in the box for several notes at once (taken off the page if they were pinned). */
export async function placeDeskNotes(places: { id: string; x: number; y: number; z: number }[]): Promise<ActionResult<null>> {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Log in first" };
  if (!Array.isArray(places)) return { success: false, error: "Couldn't save that. Try again?" };
  const supabase = await createClient();
  const results = await Promise.all(
    places.slice(0, NOTE_MAX_COUNT).map((p) =>
      supabase
        .from("desk_notes")
        .update({ x: clamp01(p.x), y: clamp01(p.y), z: Math.max(0, Math.min(1_000_000, Math.round(Number(p.z) || 0))), ...pinColumns(null) })
        .eq("id", p.id)
        .eq("user_id", userId),
    ),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) return { success: false, error: friendly(failed.error.message) };
  return { success: true, data: null };
}

/** Peels a note off the desk (Undo puts a copy back with addDeskNote). */
export async function deleteDeskNote(id: string): Promise<ActionResult<null>> {
  const userId = await getCurrentUserId();
  if (!userId) return { success: false, error: "Log in first" };
  const supabase = await createClient();
  const { error } = await supabase.from("desk_notes").delete().eq("id", id).eq("user_id", userId);
  if (error) return { success: false, error: "Couldn't remove it. Try again?" };
  return { success: true, data: null };
}
