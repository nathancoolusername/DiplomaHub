import "server-only";

import type { RoomState } from "@/lib/room/types";
import { db, rpc } from "./client";

// Live rooms (migration 20270130120000). Every call is a security-definer
// function that checks the caller itself; the room runs from the browser
// (lib/room/useLiveRoom.ts). These are the server-rendered pieces.

export type JoinLiveRoomResult = { ok: true; id: string; code: string } | { ok: false; reason: "not_found" | "full" | "kicked" | "rate_limited" | "deadline" | "error" };

/** Joins (or rejoins) a room by its code. A Deadline room's code says so ('deadline'). */
export async function joinLiveRoom(code: string): Promise<JoinLiveRoomResult> {
  const { data, error } = await (await db()).rpc("rm_join", { p_code: code });
  // Before the migration has run there are no live rooms, so it can only be Deadline's.
  if (error) return { ok: false, reason: error.code === "PGRST202" ? "deadline" : "error" };
  return data as JoinLiveRoomResult;
}

export async function getLiveRoom(code: string): Promise<RoomState | { ok: false; reason: string }> {
  try {
    return await rpc<RoomState | { ok: false; reason: string }>("rm_state", { p_code: code });
  } catch {
    return { ok: false, reason: "error" };
  }
}

/** A new room (for a squad: shown on its page); the caller is its host. */
export async function createLiveRoom(squadId: string | null): Promise<{ id: string; code: string }> {
  return rpc<{ id: string; code: string }>("rm_create", { p_squad: squadId });
}

export type SquadRoom = { code: string; phase: string; subject_id: string | null; host: string | null; people: number };

/** A squad's open rooms, for its members. Null before the migration has run. */
export async function getSquadRooms(squadId: string): Promise<SquadRoom[] | null> {
  try {
    return (await rpc<SquadRoom[]>("rm_squad_rooms", { p_squad: squadId })) ?? [];
  } catch {
    return null;
  }
}

/** A room open now in one of your squads. */
export type OpenRoom = SquadRoom & { squad: string | null };

/** Rooms open now in any of the signed-in student's squads ([] before migration 20270131120000). */
export async function getMyOpenRooms(): Promise<OpenRoom[]> {
  try {
    return (await rpc<OpenRoom[]>("rm_my_rooms")) ?? [];
  } catch {
    return [];
  }
}
