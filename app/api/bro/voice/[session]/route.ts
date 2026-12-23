import { onBroVoice } from "@/lib/data/supabase/bro-voice";
import { LISTEN_USD_PER_MINUTE } from "@/lib/oral/deepgram";
import { oralRequest, refuse, type OralCtx } from "@/lib/oral/request";

/** Every ten seconds while a call is on, and once at the end: keeps its clock, and counts the listening. */
export async function POST(req: Request, ctx: OralCtx) {
  const r = await oralRequest(req, ctx);
  if (r instanceof Response) return r;
  const left = await onBroVoice(r.uid, r.session, { end: r.body.end === true, usd: LISTEN_USD_PER_MINUTE / 6 });
  return left === null ? refuse(410, "over") : Response.json({ left: left < 0 ? null : left });
}
