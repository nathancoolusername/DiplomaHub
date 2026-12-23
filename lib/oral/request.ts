import "server-only";

import { getCurrentUserId } from "@/app/lib/get-current-user";
import { sameOriginJson } from "@/lib/forty-five/request";
import type { OralTurn, OralWords } from "./types";

type Ctx = { params: Promise<{ session: string }> };
export type OralCtx = Ctx;

export const refuse = (status: number, message = "No") => Response.json({ error: message }, { status });

/** Signed in, from our own page, about a sitting. The sitting itself is checked by spendOral or RLS. */
export async function oralRequest(req: Request, ctx: Ctx): Promise<{ uid: string; session: string; body: Record<string, unknown> } | Response> {
  if (!sameOriginJson(req)) return refuse(400);
  const uid = await getCurrentUserId();
  if (!uid) return refuse(401, "Sign in again.");
  const { session } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(session)) return refuse(404);
  const body = await req.json().catch(() => null);
  return body && typeof body === "object" ? { uid, session, body: body as Record<string, unknown> } : refuse(400);
}

export const cleanText = (x: unknown, max: number) => (typeof x === "string" ? x.slice(0, max) : "");
export const cleanTurns = (x: unknown, most: number): OralTurn[] =>
  (Array.isArray(x) ? x : [])
    .slice(-most)
    .map((t) => ({ who: t?.who === "examiner" ? ("examiner" as const) : ("student" as const), text: cleanText(t?.text, 4000) }))
    .filter((t) => t.text.trim());
const ms = (x: unknown) => (typeof x === "number" && x > 0 ? Math.min(Math.round(x), 3_600_000) : 0);
export const cleanWords = (b: Record<string, unknown>): OralWords => ({ talk: cleanText(b.talk, 30_000), turns: cleanTurns(b.turns, 40), talkMs: ms(b.talkMs), longestPauseMs: ms(b.longestPauseMs) });
