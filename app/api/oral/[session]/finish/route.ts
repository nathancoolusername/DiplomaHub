import { getCurrentUserId } from "@/app/lib/get-current-user";
import { after } from "next/server";
import { finishSitting, getSitting, saveWords, spendOral, writeFeedback, writeNotes } from "@/lib/data/supabase/orals";
import { getViewer } from "@/lib/data";
import { LISTEN_USD_PER_MINUTE } from "@/lib/oral/deepgram";
import { marksOf } from "@/lib/oral/report";
import { cleanWords, oralRequest, refuse, type OralCtx } from "@/lib/oral/request";

export const maxDuration = 300;

/**
 * Saves what was said. With `soFar`, only that (every half minute, in case the
 * tab dies). Otherwise the sitting is over and the feedback is written after
 * the response. No words: use the ones already saved (one that was cut off, or
 * feedback that failed).
 */
export async function POST(req: Request, ctx: OralCtx) {
  const r = await oralRequest(req, ctx);
  if (r instanceof Response) return r;
  const { uid, session, body } = r;
  try {
    const words = typeof body.talk === "string" ? cleanWords(body) : null;
    if (words) await saveWords(uid, session, words);
    if (body.soFar === true) return Response.json({ saved: true });
    if (words?.talkMs) {
      const answers = words.turns.length * 12_000;
      await spendOral(uid, session, ((words.talkMs + answers) / 60_000) * LISTEN_USD_PER_MINUTE, null, false);
    }
    const next = await finishSitting(uid, session);
    if (next) {
      const [s, viewer] = await Promise.all([getSitting(session), getViewer()]);
      if (s) after(() => (next === "feedback" ? writeFeedback : writeNotes)(uid, s, viewer.firstName || "there"));
    }
    return Response.json({ marking: next === "feedback", noting: next === "notes" });
  } catch (e) {
    console.error("oral finish:", e instanceof Error ? e.message : e);
    return refuse(500);
  }
}

/** Whether the marking is done, and the marks (or a warm-up's notes): for the sheet at the end of the oral. */
export async function GET(_: Request, ctx: OralCtx) {
  if (!(await getCurrentUserId())) return refuse(401, "Sign in again.");
  const s = await getSitting((await ctx.params).session).catch(() => null);
  if (!s) return refuse(404);
  return Response.json({ status: s.status, marks: s.report ? marksOf(s.report) : null, notes: s.notes }, { headers: { "Cache-Control": "no-store" } });
}
