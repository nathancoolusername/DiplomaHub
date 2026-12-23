import { hasOralConsent, spendOral } from "@/lib/data/supabase/orals";
import { listenPass, listenUrl, LISTEN_USD_PER_MINUTE } from "@/lib/oral/deepgram";
import { isLang } from "@/lib/oral/langs";
import { oralRequest, refuse, type OralCtx } from "@/lib/oral/request";

/** Where the browser should send the microphone. Only with their consent on record. */
export async function POST(req: Request, ctx: OralCtx) {
  const r = await oralRequest(req, ctx);
  if (r instanceof Response) return r;
  if (!(await hasOralConsent())) return refuse(403, "Agree to the microphone first.");
  if (!(await spendOral(r.uid, r.session, LISTEN_USD_PER_MINUTE, "full"))) return refuse(429);
  const terms = (Array.isArray(r.body.terms) ? r.body.terms : []).filter((t): t is string => typeof t === "string" && t.length > 0 && t.length <= 80);
  const url = listenUrl(terms, isLang(r.body.lang) ? r.body.lang : "en");
  try {
    const pass = await listenPass();
    if (pass) return Response.json({ url, protocols: ["bearer", pass] }, { headers: { "Cache-Control": "no-store" } });
    // A key without the Member role: fine on this computer, not on the live site.
    if (process.env.NODE_ENV !== "production") return Response.json({ url: await (await import("@/lib/oral/dev-relay")).relay(url), protocols: [] });
    console.error("oral listen: the Deepgram key needs the Member role");
  } catch (e) {
    console.error("oral listen:", e instanceof Error ? e.message : e);
  }
  return refuse(503);
}
