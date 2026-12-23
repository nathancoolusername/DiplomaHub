import { getCurrentUserId } from "@/app/lib/get-current-user";
import { claimOral, giveOralConsent, OralsNotReadyError } from "@/lib/data/supabase/orals";
import { sameOriginJson } from "@/lib/forty-five/request";
import { refuse } from "@/lib/oral/request";

const NO = {
  used: "You've used the ones you have for now.",
  busy: "That's a lot of orals for one day. Come back tomorrow.",
  banned: "Your account can't do this at the moment.",
};

/** Starts a sitting, if there's one left. `consent`: they've just agreed to the microphone. */
export async function POST(req: Request) {
  if (!sameOriginJson(req)) return refuse(400);
  if (!(await getCurrentUserId())) return refuse(401, "Sign in again.");
  const b = (await req.json().catch(() => null)) as { oral?: unknown; kind?: unknown; consent?: unknown } | null;
  if (typeof b?.oral !== "string" || !/^[0-9a-f-]{36}$/i.test(b.oral)) return refuse(400);
  try {
    if (b.consent === true) await giveOralConsent();
    const claim = await claimOral(b.oral, b.kind === "warmup" ? "warmup" : "full");
    return claim.allowed ? Response.json({ session: claim.session }) : refuse(429, NO[claim.reason]);
  } catch (e) {
    if (e instanceof OralsNotReadyError) return refuse(503, "Mock orals aren't switched on yet.");
    console.error("oral start:", e instanceof Error ? e.message : e);
    return refuse(500, "Couldn't start. Try again in a moment.");
  }
}
