import { sittingSetup, spendOral } from "@/lib/data/supabase/orals";
import { examinerWords } from "@/lib/oral/ask";
import { cleanText, cleanTurns, oralRequest, refuse, type OralCtx } from "@/lib/oral/request";

export const maxDuration = 60;

/** What the examiner says next. The texts come from the database, never from the browser. */
export async function POST(req: Request, ctx: OralCtx) {
  const r = await oralRequest(req, ctx);
  if (r instanceof Response) return r;
  const { uid, session, body } = r;
  const found = await sittingSetup(session);
  if (!found) return refuse(404);
  if (!(await spendOral(uid, session, 0, found.kind))) return refuse(429);
  const general = body.general === "opening" || body.general === "going" ? body.general : undefined;
  const mode = body.mode === "debrief" || body.mode === "chat" ? body.mode : "question";
  return examinerWords(
    { mode, setup: found.setup, talk: cleanText(body.talk, 30_000), turns: cleanTurns(body.turns, 40), after: cleanTurns(body.after, 30), secondsLeft: Number(body.secondsLeft) || 0, general },
    req.signal,
    (usd) => spendOral(uid, session, usd, null, false),
  );
}
