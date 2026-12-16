import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { isAdmin } from "@/app/lib/admin";
import { sourceName } from "@/lib/signup-source";

// Admin → Sources: where new students came from, and whether they stayed
// (migration 20270128120000, service role only: the admin is checked here).

export type SourceRow = { key: string; label: string; signups: number; setUp: number; finishedSet: number; oldEnough: number; cameBack: number };

type Row = { kind: string; name: string | null; signups: number; set_up: number; finished_set: number; old_enough: number; came_back: number };

const LABELS: Record<string, string> = {
  ambassador: "Ambassadors",
  invite: "Friends' invite links",
  direct: "Direct (typed it in, or an app that hides where)",
  unknown: "Not recorded",
};

export async function getSignupSources(days: number): Promise<{ ok: true; data: SourceRow[] } | { ok: false; error: string }> {
  if (!isAdmin(await getCurrentUserId())) return { ok: false, error: "Not authorized" };
  const { data, error } = await createAdminClient().rpc("admin_signup_sources", { p_days: days });
  if (error) return { ok: false, error: error.message };
  return { ok: true, data: mergeSources((data ?? []) as Row[]) };
}

/** google.com and google.be, or a tagged and an untagged Instagram link, are one source. */
export function mergeSources(rows: Row[]): SourceRow[] {
  const by = new Map<string, SourceRow>();
  for (const r of rows) {
    const label = LABELS[r.kind] ?? sourceName(r.name ?? "?");
    const s = by.get(label) ?? { key: label, label, signups: 0, setUp: 0, finishedSet: 0, oldEnough: 0, cameBack: 0 };
    s.signups += r.signups;
    s.setUp += r.set_up;
    s.finishedSet += r.finished_set;
    s.oldEnough += r.old_enough;
    s.cameBack += r.came_back;
    by.set(label, s);
  }
  return [...by.values()].sort((a, b) => b.signups - a.signups);
}
