import "server-only";

import { createAdminClient } from "./supabase/admin";
import { getCurrentUserId } from "./get-current-user";
import { isAdmin } from "./admin";
import { getMypInterestStats, type MypInterestStats, type Labelled } from "./admin-stats";
import { MYP_SUBJECT_TAGS } from "@/lib/subjectTags";
import { PP_DEADLINE_TITLE } from "@/components/hub/myp-wants";

// Admin → MYP (2026-12-14): who the MYP students are, whether they come back,
// what they asked for, and the MYP resources. Service-role reads after the
// admin check. MYP students are few, so their ids go into .in() lists in
// chunks of 200 (never one huge list).

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export type MypStudent = { id: string; name: string; joinedAt: string; lastActive: string | null; isPro: boolean; viaAmbassador: boolean; ppDeadline: string | null };

export type MypAdminStats = {
  students: number;
  new7: number;
  new30: number;
  active7: number;
  active30: number;
  pro: number;
  viaAmbassador: number;
  ppDeadlines: number;
  preIb: number;
  resources: { total: number; pending: number; downloads: number; likes: number; bySubject: Labelled[] };
  interest: Result<MypInterestStats>;
  list: MypStudent[];
};

const DAY = 86_400_000;
const isoDaysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();
const chunks = <T,>(xs: T[], n = 200) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

export async function getMypAdminStats(): Promise<Result<MypAdminStats>> {
  if (!isAdmin(await getCurrentUserId())) return { ok: false, error: "Not authorized" };
  const sb = createAdminClient();

  const [users, preIb, resources, interest] = await Promise.all([
    sb.from("users").select("id, display_name, created_at, is_pro, pro_expires_at").eq("ib_year", "MYP").order("created_at", { ascending: false }).limit(5000),
    sb.from("users").select("id", { count: "exact", head: true }).eq("ib_year", "Pre-IB"),
    sb.from("resources").select("subject_tag, published, download_count, like_count").like("subject_tag", "MYP %").limit(5000),
    getMypInterestStats(),
  ]);
  if (users.error) return { ok: false, error: users.error.message };
  if (resources.error) return { ok: false, error: resources.error.message };

  const students = (users.data ?? []).filter((u) => !isAdmin(u.id));
  const ids = students.map((u) => u.id as string);

  // Activity (last 30 days), ambassador referrals and PP deadlines, for these students only.
  const lastActive = new Map<string, string>();
  const active7 = new Set<string>();
  const active30 = new Set<string>();
  const referred = new Set<string>();
  const deadlines = new Map<string, string>();
  const since7 = isoDaysAgo(7).slice(0, 10);
  for (const part of chunks(ids)) {
    const [days, refs, pp] = await Promise.all([
      sb.from("user_activity_days").select("user_id, day").in("user_id", part).gte("day", isoDaysAgo(30).slice(0, 10)).limit(10000),
      sb.from("ambassador_referrals").select("user_id").in("user_id", part),
      sb.from("hub_items").select("owner_id, start_at").in("owner_id", part).eq("title", PP_DEADLINE_TITLE),
    ]);
    for (const r of days.data ?? []) {
      const uid = r.user_id as string;
      const day = r.day as string;
      active30.add(uid);
      if (day >= since7) active7.add(uid);
      if (!lastActive.has(uid) || lastActive.get(uid)! < day) lastActive.set(uid, day);
    }
    for (const r of refs.data ?? []) referred.add(r.user_id as string);
    for (const r of pp.data ?? []) deadlines.set(r.owner_id as string, r.start_at as string);
  }

  const now = Date.now();
  const proNow = (u: { is_pro: boolean | null; pro_expires_at: string | null }) =>
    !!u.is_pro && (u.pro_expires_at === "infinity" || (!!u.pro_expires_at && Date.parse(u.pro_expires_at) > now));

  const res = resources.data ?? [];
  const bySubject = MYP_SUBJECT_TAGS.map((tag) => ({ label: tag.replace(/^MYP /, ""), count: res.filter((r) => r.subject_tag === tag && r.published).length })).sort(
    (a, b) => b.count - a.count,
  );

  return {
    ok: true,
    data: {
      students: students.length,
      new7: students.filter((u) => u.created_at >= isoDaysAgo(7)).length,
      new30: students.filter((u) => u.created_at >= isoDaysAgo(30)).length,
      active7: active7.size,
      active30: active30.size,
      pro: students.filter(proNow).length,
      viaAmbassador: referred.size,
      ppDeadlines: deadlines.size,
      preIb: preIb.count ?? 0,
      resources: {
        total: res.filter((r) => r.published).length,
        pending: res.filter((r) => !r.published).length,
        downloads: res.reduce((n, r) => n + ((r.download_count as number) ?? 0), 0),
        likes: res.reduce((n, r) => n + ((r.like_count as number) ?? 0), 0),
        bySubject,
      },
      interest,
      list: students.slice(0, 200).map((u) => ({
        id: u.id as string,
        name: (u.display_name as string | null) ?? "Student",
        joinedAt: u.created_at as string,
        lastActive: lastActive.get(u.id as string) ?? null,
        isPro: proNow(u),
        viaAmbassador: referred.has(u.id as string),
        ppDeadline: deadlines.get(u.id as string) ?? null,
      })),
    },
  };
}
