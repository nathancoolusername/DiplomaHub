import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getProStatus, getViewer } from "@/lib/data";
import { BroVoiceNotReadyError, startBroVoice } from "@/lib/data/supabase/bro-voice";
import { giveOralConsent, hasOralConsent } from "@/lib/data/supabase/orals";
import { sameOriginJson } from "@/lib/forty-five/request";
import { refuse } from "@/lib/oral/request";
import { BRO_VOICE_MINUTES } from "@/lib/plans";

const NO = {
  used: `That's all your talking time with Bro for this month. You get ${BRO_VOICE_MINUTES} minutes more on the 1st, and you can still type.`,
  busy: "That's a lot of calls for one day. You can still type to Bro.",
  banned: "Your account can't do this at the moment.",
};

/** Starts a call with Bro. `consent`: they've just agreed to the microphone. */
export async function POST(req: Request) {
  if (!sameOriginJson(req)) return refuse(400);
  if (!(await getCurrentUserId())) return refuse(401, "Sign in again.");
  try {
    // They're waiting to talk: everything that can be asked at once is.
    const [pro, viewer, agreed, b] = await Promise.all([getProStatus(), getViewer(), hasOralConsent(), req.json().catch(() => null) as Promise<{ consent?: unknown } | null>]);
    if (!pro.isPro) return refuse(403, "Talking to Bro is part of DiplomaPro.");
    if (!agreed) {
      // The microphone screen first; nothing is started or counted yet.
      if (b?.consent !== true) return Response.json({ consent: true });
      await giveOralConsent();
    }
    const call = await startBroVoice(pro);
    return call.allowed ? Response.json({ session: call.id, left: call.left, name: viewer.firstName || "" }, { headers: { "Cache-Control": "no-store" } }) : refuse(429, NO[call.reason]);
  } catch (e) {
    if (e instanceof BroVoiceNotReadyError) return refuse(503, "Bro's voice isn't switched on yet.");
    console.error("bro voice:", e instanceof Error ? e.message : e);
    return refuse(500, "Couldn't start. Try again in a moment.");
  }
}
