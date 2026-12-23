import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { limitTier, voiceMinutes } from "@/lib/plans";
import { requireUserId } from "./client";
import type { ProStatus } from "./pro";

// Voice calls with Bro (migration 20270214120000), written with the service role only.

export class BroVoiceNotReadyError extends Error {}
const checkVoice = (error: { code?: string; message: string } | null) => {
  if (!error) return;
  if (["42P01", "PGRST205", "PGRST202"].includes(error.code ?? "")) throw new BroVoiceNotReadyError("Bro's voice isn't in the database yet");
  throw new Error(error.message);
};

/** `left`: seconds; null = no limit. */
export async function startBroVoice(pro: ProStatus): Promise<{ allowed: true; id: string; left: number | null } | { allowed: false; reason: "used" | "busy" | "banned" }> {
  const uid = await requireUserId();
  const minutes = voiceMinutes(limitTier(pro));
  const { data, error } = await createAdminClient().rpc("dp_start_bro_voice", { p_user: uid, p_cap: minutes === null ? null : minutes * 60 });
  checkVoice(error);
  return data;
}

/** In front of everything a call pays for. Seconds left (-1 = no limit), or null when the call is over. */
export async function onBroVoice(uid: string, call: string, use: { turns?: number; usd?: number; end?: boolean } = {}): Promise<number | null> {
  const { data, error } = await createAdminClient().rpc("dp_bro_voice", { p_user: uid, p_call: call, p_turns: use.turns ?? 0, p_usd: use.usd ?? 0, p_end: use.end ?? false });
  checkVoice(error);
  return (data as number | null) ?? null;
}
