import { onBroVoice } from "@/lib/data/supabase/bro-voice";
import { hasOralConsent } from "@/lib/data/supabase/orals";
import { listenPass, listenUrl } from "@/lib/oral/deepgram";
import { listenTerms } from "@/lib/bro/listen-terms";
import { getUserSubjects } from "@/lib/data";
import { spokenLang } from "@/lib/bro/spoken";
import { oralRequest, refuse, type OralCtx } from "@/lib/oral/request";

/** Where the browser should send the microphone. Only with their consent on record. */
export async function POST(req: Request, ctx: OralCtx) {
  const r = await oralRequest(req, ctx);
  if (r instanceof Response) return r;
  const [agreed, left, subjects] = await Promise.all([hasOralConsent(), onBroVoice(r.uid, r.session), getUserSubjects().catch(() => [])]);
  if (!agreed) return refuse(403, "Agree to the microphone first.");
  if (left === null) return refuse(410);
  // Words from their own subjects, so the hard ones are heard right.
  const terms = listenTerms(subjects.map((s) => s.subject.id));
  const url = listenUrl(terms, spokenLang(r.body.lang), true);
  try {
    const pass = await listenPass();
    if (pass) return Response.json({ url, protocols: ["bearer", pass] }, { headers: { "Cache-Control": "no-store" } });
    // A key without the Member role: fine on this computer, not on the live site.
    if (process.env.NODE_ENV !== "production") return Response.json({ url: await (await import("@/lib/oral/dev-relay")).relay(url), protocols: [] });
    console.error("bro listen: the Deepgram key needs the Member role");
  } catch (e) {
    console.error("bro listen:", e instanceof Error ? e.message : e);
  }
  return refuse(503);
}
