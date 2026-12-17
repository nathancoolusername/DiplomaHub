"use server";

import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { createLiveRoom, createRedoSet } from "@/lib/data";
import { normalizeCode } from "@/lib/codes";
import { links } from "@/lib/practice/links";

// Live rooms: opening and finding them. The room itself runs from the browser
// (lib/room/useLiveRoom.ts).

/** A new room (with a squad: shown on its page), then straight into it. `preset`: what's chosen in it to start with. */
export async function openRoomAction(squadId: string | null, preset?: { subject: string; topic?: string }): Promise<{ error: string }> {
  if (!(await getCurrentUserId())) redirect("/login?next=/room");
  let code: string;
  try {
    code = (await createLiveRoom(squadId)).code;
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    return { error: /lot of rooms|squad/i.test(msg) ? msg : "Couldn't open a room just now. Try again." };
  }
  redirect(`/room/${code}${preset ? `?${new URLSearchParams({ s: preset.subject, ...(preset.topic ? { t: preset.topic } : {}) })}` : ""}`);
}

/** "Join with a code": to the room's page, which joins you. */
export async function joinRoomByCodeAction(raw: string): Promise<{ error: string }> {
  const code = normalizeCode(String(raw ?? ""));
  if (code.length !== 4) return { error: "Room codes have 4 characters." };
  redirect(`/room/${code}`);
}

/** A set of the questions you missed in a round. Returns its address: the room opens it in a new tab, so you keep your seat. */
export async function redoMissedAction(attemptId: string): Promise<{ href: string } | { error: string }> {
  if (!(await getCurrentUserId())) return { error: "Log in to redo these." };
  try {
    return { href: links.play((await createRedoSet(attemptId)).id) };
  } catch {
    return { error: "Couldn't make the set. Try again." };
  }
}
