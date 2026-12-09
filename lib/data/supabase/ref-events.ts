import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { cleanRef } from "@/lib/ref";

// pro_ref_events (migration 20270109120000): service role only. Logging never
// throws: a missing table or a hiccup must not break a visit or a sign-up.

export async function logRefEvent(input: { ref: unknown; kind: "visit" | "signup"; path?: string | null; userId?: string | null }): Promise<void> {
  const ref = cleanRef(input.ref);
  if (!ref) return;
  try {
    const { error } = await createAdminClient()
      .from("pro_ref_events")
      .insert({ ref, kind: input.kind, path: input.path?.slice(0, 200) ?? null, user_id: input.userId ?? null });
    if (error) console.error("ref event", error.message);
  } catch (e) {
    console.error("ref event", e);
  }
}

export type RefStat = { ref: string; visits: number; signups: number };

/** Visits and sign-ups per ref, most sign-ups first. Null when the table isn't there yet. */
export async function getRefStats(): Promise<RefStat[] | null> {
  const { data, error } = await createAdminClient().from("pro_ref_events").select("ref, kind").limit(50_000);
  if (error) return null;
  const by = new Map<string, RefStat>();
  for (const r of data ?? []) {
    const s = by.get(r.ref) ?? { ref: r.ref, visits: 0, signups: 0 };
    if (r.kind === "signup") s.signups++;
    else s.visits++;
    by.set(r.ref, s);
  }
  return [...by.values()].sort((a, b) => b.signups - a.signups || b.visits - a.visits);
}
