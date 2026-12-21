import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import type { ProEvent } from "@/lib/pro-events";
import { cleanRef } from "@/lib/ref";

// pro_ref_events (migrations 20270109120000 and 20270206120000): service role
// only. Logging never throws: a missing table or a hiccup must not break a
// visit or a sign-up.

export async function logRefEvent(input: { ref: unknown; kind: "visit" | "signup" | ProEvent; path?: string | null; userId?: string | null; detail?: string | null }): Promise<void> {
  const ref = cleanRef(input.ref);
  if (!ref) return;
  try {
    const { error } = await createAdminClient()
      .from("pro_ref_events")
      .insert({
        ref,
        kind: input.kind,
        path: input.path?.slice(0, 200) ?? null,
        user_id: input.userId ?? null,
        // Only when there is one: visits and sign-ups must keep working before the column exists.
        ...(input.detail ? { detail: input.detail.slice(0, 60) } : {}),
      });
    if (error) console.error("ref event", error.message);
  } catch (e) {
    console.error("ref event", e);
  }
}

export type RefStat = { ref: string; visits: number; signups: number };

/** Visits and sign-ups per ref, most sign-ups first. Null when the table isn't there yet. */
export async function getRefStats(): Promise<RefStat[] | null> {
  const { data, error } = await createAdminClient().from("pro_ref_events").select("ref, kind").in("kind", ["visit", "signup"]).limit(50_000);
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

export type ProFunnel = { plansView: number; monthly: number; untilExams: number; parentClick: number; parentOpen: number; signups: number };

/** The way to joining Pro over the last `days`, step by step. Null before migration 20270206120000. */
export async function getProFunnel(days: number): Promise<ProFunnel | null> {
  const admin = createAdminClient();
  const since = new Date(Date.now() - days * 86_400_000).toISOString();
  const events = async (kind: ProEvent, plan?: "monthly" | "until_exams") => {
    // `detail` is read even without a plan, so a missing column says "not migrated" rather than 0.
    let q = admin.from("pro_ref_events").select("id, detail", { count: "exact" }).eq("kind", kind).gte("created_at", since);
    if (plan) q = q.like("detail", `${plan}%`);
    const { count, error } = await q.limit(1);
    if (error) throw new Error(error.message);
    return count ?? 0;
  };
  const joined = async () => {
    const { count, error } = await admin.from("pro_signups").select("user_id", { count: "exact" }).gte("created_at", since).limit(1);
    if (error) throw new Error(error.message);
    return count ?? 0;
  };
  try {
    const [plansView, monthly, untilExams, parentClick, parentOpen, signups] = await Promise.all([
      events("plans_view"),
      events("plan_click", "monthly"),
      events("plan_click", "until_exams"),
      events("parent_click"),
      events("parent_open"),
      joined(),
    ]);
    return { plansView, monthly, untilExams, parentClick, parentOpen, signups };
  } catch (e) {
    console.error("pro funnel", e);
    return null;
  }
}
