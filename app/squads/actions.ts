"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import {
  cancelSquadSession, createSquad, getMySquads, joinSquad, leaveSquad, newSquadCode, planSquadSession, removeFriendNote, removeSquadMember, removeSquadShare, renameSquad, reportFriendNote,
  sendFriendNote, setSquadLeague, setSquadSessionGoing, setSquadShareTests, shareResourceToSquad, shareToSquad, type JoinSquadResult,
} from "@/lib/data";
import { LEAGUE_MESSAGES, NOTE_MESSAGES, SESSION_MESSAGES } from "@/lib/squads";

async function signedIn() {
  if (!(await getCurrentUserId())) throw new Error("Sign in to use squads");
}
const message = (e: unknown, fallback: string) => (e instanceof Error && e.message && !/schema cache|function .* does not exist/i.test(e.message) ? e.message : fallback);

export async function createSquadAction(name: string): Promise<{ id: string; code: string }> {
  await signedIn();
  try {
    const r = await createSquad(name);
    revalidatePath("/squads");
    return r;
  } catch (e) {
    throw new Error(message(e, "Couldn't create the squad just now"));
  }
}

export async function joinSquadAction(code: string): Promise<JoinSquadResult> {
  await signedIn();
  const r = await joinSquad(code);
  if (r.ok) revalidatePath("/squads");
  return r;
}

export async function leaveSquadAction(id: string): Promise<void> {
  await signedIn();
  await leaveSquad(id);
  revalidatePath("/squads");
}

export async function removeSquadMemberAction(id: string, userId: string): Promise<void> {
  await signedIn();
  try {
    await removeSquadMember(id, userId);
  } catch (e) {
    throw new Error(message(e, "Couldn't remove them"));
  }
  revalidatePath(`/squads/${id}`);
}

export async function renameSquadAction(id: string, name: string): Promise<void> {
  await signedIn();
  try {
    await renameSquad(id, name);
  } catch (e) {
    throw new Error(message(e, "Couldn't rename the squad"));
  }
  revalidatePath(`/squads/${id}`);
  revalidatePath("/squads");
}

export async function newSquadCodeAction(id: string): Promise<string> {
  await signedIn();
  try {
    const code = await newSquadCode(id);
    revalidatePath(`/squads/${id}`);
    return code;
  } catch (e) {
    throw new Error(message(e, "Couldn't change the code"));
  }
}

/** The student's squads, for "Send to your squad" in the share dialog ([] when signed out). */
export async function mySquadsAction(): Promise<{ id: string; name: string; members: number }[]> {
  if (!(await getCurrentUserId())) return [];
  return (await getMySquads()).map((s) => ({ id: s.id, name: s.name, members: s.members }));
}

export async function shareToSquadAction(squadId: string, code: string, note?: string): Promise<void> {
  await signedIn();
  try {
    await shareToSquad(squadId, code, note?.slice(0, 140));
  } catch (e) {
    throw new Error(message(e, "Couldn't send it to the squad"));
  }
  revalidatePath(`/squads/${squadId}`);
}

export async function shareResourceToSquadAction(squadId: string, resourceId: string, note?: string): Promise<void> {
  await signedIn();
  if (!/^[0-9a-f-]{36}$/i.test(resourceId)) throw new Error("That resource isn't available");
  try {
    await shareResourceToSquad(squadId, resourceId, note?.slice(0, 140));
  } catch (e) {
    throw new Error(message(e, "Couldn't send it to the squad"));
  }
  revalidatePath(`/squads/${squadId}`);
}

export async function removeSquadShareAction(squadId: string, id: string): Promise<void> {
  await signedIn();
  try {
    await removeSquadShare(id);
  } catch (e) {
    throw new Error(message(e, "Couldn't take it off the shelf"));
  }
  revalidatePath(`/squads/${squadId}`);
}

// ── Sessions, the league, test dates and notes (migration 20270201120000). Each says what went wrong, or null. ──

async function tryIt(run: () => Promise<{ ok: boolean; reason?: string }>, messages: Record<string, string>, path?: string): Promise<string | null> {
  await signedIn();
  try {
    const r = await run();
    if (path) revalidatePath(path);
    return r.ok ? null : messages[r.reason ?? ""] ?? "That didn't work. Try again.";
  } catch {
    return "That didn't work. Try again.";
  }
}
const page = (squad: string) => `/squads/${squad}`;

export async function planSessionAction(squad: string, at: string, minutes: number, subject: string | null, note: string): Promise<string | null> {
  if (Number.isNaN(Date.parse(at))) return "Pick a day and a time.";
  return tryIt(() => planSquadSession(squad, new Date(at).toISOString(), Math.round(minutes) || 45, subject, note.slice(0, 80)), SESSION_MESSAGES, page(squad));
}
export async function sessionGoingAction(squad: string, session: string, going: boolean): Promise<string | null> {
  return tryIt(() => setSquadSessionGoing(session, going), SESSION_MESSAGES, page(squad));
}
export async function cancelSessionAction(squad: string, session: string): Promise<string | null> {
  return tryIt(() => cancelSquadSession(session), SESSION_MESSAGES, page(squad));
}
export async function squadLeagueAction(squad: string, on: boolean): Promise<string | null> {
  return tryIt(() => setSquadLeague(squad, on), LEAGUE_MESSAGES, page(squad));
}
export async function shareTestsAction(squad: string, on: boolean): Promise<string | null> {
  return tryIt(() => setSquadShareTests(squad, on), {}, page(squad));
}
export async function sendFriendNoteAction(squad: string, to: string, body: string, colour: string): Promise<string | null> {
  return tryIt(() => sendFriendNote(to, body.slice(0, 120), colour), NOTE_MESSAGES, page(squad));
}
export async function removeFriendNoteAction(id: string): Promise<string | null> {
  return tryIt(() => removeFriendNote(id), {});
}
export async function reportFriendNoteAction(id: string): Promise<string | null> {
  return tryIt(() => reportFriendNote(id), {});
}
