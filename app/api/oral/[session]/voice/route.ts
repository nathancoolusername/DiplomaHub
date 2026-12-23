import { spendOral } from "@/lib/data/supabase/orals";
import { speech, speechUsd } from "@/lib/oral/deepgram";
import { oralRequest, refuse, type OralCtx } from "@/lib/oral/request";
import { VOICES } from "@/lib/oral/voices";

/** One line, spoken. Raw 24 kHz 16-bit sound, streamed. */
export async function POST(req: Request, ctx: OralCtx) {
  const r = await oralRequest(req, ctx);
  if (r instanceof Response) return r;
  const { text, voice } = r.body;
  if (typeof text !== "string" || !text.trim() || text.length > 600 || !VOICES.some((v) => v.id === voice)) return refuse(400);
  if (!(await spendOral(r.uid, r.session, speechUsd(text, voice as string), "full"))) return refuse(403);
  try {
    return new Response(await speech(text, voice as string, req.signal), { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
  } catch (e) {
    if (!req.signal.aborted) console.error("oral voice:", e instanceof Error ? e.message : e);
    return refuse(502);
  }
}
