import { onBroVoice } from "@/lib/data/supabase/bro-voice";
import { speech, speechUsd } from "@/lib/oral/deepgram";
import { oralRequest, refuse, type OralCtx } from "@/lib/oral/request";
import { broPace, isBroVoice } from "@/lib/oral/voices";

/** One sentence of Bro's, spoken. Raw 24 kHz 16-bit sound, streamed. */
export async function POST(req: Request, ctx: OralCtx) {
  const r = await oralRequest(req, ctx);
  if (r instanceof Response) return r;
  const { text, voice } = r.body;
  if (typeof text !== "string" || !text.trim() || text.length > 600 || !isBroVoice(voice)) return refuse(400);
  // Made while the call is checked: they're waiting to hear it. Nothing is sent if the call is over.
  const stop = new AbortController();
  const made = speech(text, voice, AbortSignal.any([req.signal, stop.signal]), broPace(voice));
  made.catch(() => {});
  try {
    if ((await onBroVoice(r.uid, r.session, { usd: speechUsd(text, voice) })) === null) {
      stop.abort();
      return refuse(410);
    }
    return new Response(await made, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
  } catch (e) {
    stop.abort();
    if (!req.signal.aborted) console.error("bro voice:", e instanceof Error ? e.message : e);
    return refuse(502);
  }
}
