import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { isBlockedText } from "@/lib/moderation";
import { cleanNoteBody, freeSpot, isNoteColour, type DeskNote, type DeskPage, type NoteColour } from "@/lib/desk-notes";
import { db, requireUserId } from "./client";

// Desk notes ─ desk_notes (migration 20270118120000). Students read and write
// their own notes through RLS (app/lib/actions/desk-notes.ts). Bro's notes go
// in here with the service role, since students can't set `author`.

export const NOTE_COLUMNS = "id, body, colour, x, y, z, author, link_href, link_label, page, page_x, page_y, created_at";

export type NoteRow = {
  id: string;
  body: string;
  colour: NoteColour;
  x: number;
  y: number;
  z: number;
  author: "me" | "bro";
  link_href: string | null;
  link_label: string | null;
  page: DeskPage | null;
  page_x: number | null;
  page_y: number | null;
  created_at: string;
};

export const toNote = (r: NoteRow): DeskNote => ({
  id: r.id,
  body: r.body,
  colour: r.colour,
  x: r.x,
  y: r.y,
  z: r.z,
  author: r.author,
  link: r.link_href ? { href: r.link_href, label: r.link_label ?? "Open" } : null,
  pin: r.page && r.page_x !== null && r.page_y !== null ? { page: r.page, x: r.page_x, y: r.page_y } : null,
  createdAt: r.created_at,
});

const notReady = (e: { code?: string; message: string }) => e.code === "PGRST205" || e.code === "42P01" || /schema cache|does not exist/.test(e.message);

/** The signed-in student's notes, bottom of the pile first. Null before the migration runs (the board stays hidden). */
export async function getDeskNotes(): Promise<DeskNote[] | null> {
  const uid = await requireUserId();
  const { data, error } = await (await db()).from("desk_notes").select(NOTE_COLUMNS).eq("user_id", uid).order("z").order("created_at");
  if (error) {
    if (!notReady(error)) console.error("desk notes", error.message);
    return null;
  }
  return ((data ?? []) as NoteRow[]).map(toNote);
}

/** Their notes as text, for Bro's context (the newest 20, so a full desk doesn't crowd out the rest). Empty before the migration. */
export async function getDeskNoteLines(userId: string): Promise<{ id: string; body: string; author: "me" | "bro" }[]> {
  const { data, error } = await (await db()).from("desk_notes").select("id, body, author").eq("user_id", userId).order("created_at", { ascending: false }).limit(20);
  if (error) return [];
  return (data ?? []) as { id: string; body: string; author: "me" | "bro" }[];
}

/** Bro's leave_note tool: sticks a note in this student's notes box (on every page), in a free spot, on top. */
export async function addBroNote(userId: string, body: unknown, colour: unknown): Promise<{ ok: true; note: DeskNote } | { ok: false; reason: string }> {
  const text = cleanNoteBody(body);
  if (!text) return { ok: false, reason: "The note is empty." };
  if (isBlockedText(text, "content")) return { ok: false, reason: "That wording isn't allowed on a note." };
  const admin = createAdminClient();
  const { data: existing, error: readError } = await admin.from("desk_notes").select("x, y, z, page").eq("user_id", userId);
  if (readError) return { ok: false, reason: notReady(readError) ? "Desk notes aren't switched on yet." : "Couldn't stick the note." };
  const rows = (existing ?? []) as { x: number; y: number; z: number; page: string | null }[];
  // A free spot in the box (notes pinned on pages aren't in it).
  const spot = freeSpot(rows.filter((r) => !r.page));
  const { data, error } = await admin
    .from("desk_notes")
    .insert({
      user_id: userId,
      body: text,
      colour: isNoteColour(colour) ? colour : "blue",
      x: spot.x,
      y: spot.y,
      z: Math.max(0, ...rows.map((r) => r.z)) + 1,
      author: "bro",
    })
    .select(NOTE_COLUMNS)
    .single();
  if (error) return { ok: false, reason: /desk is full/.test(error.message) ? `${error.message} Tell the student.` : "Couldn't stick the note." };
  return { ok: true, note: toNote(data as NoteRow) };
}
