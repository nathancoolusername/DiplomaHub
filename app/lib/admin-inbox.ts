import "server-only";

import { cache } from "react";
import { createAdminClient } from "@/app/lib/supabase/admin";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { isAdmin } from "@/app/lib/admin";
import { getDeadlineWaiting } from "@/app/lib/admin-deadline-stats";
import { addDays, utcToday } from "@/lib/forty-five/dates";
import { countUnreadAmbassadorMessages } from "@/lib/ambassador-messages";

// Admin "Needs you": the queues across every tab, counted in one place so the
// Overview can list them and the tab bar can badge them. Each count fails on
// its own (a missing table is 0), so one broken query never hides the rest.

export type InboxItem = {
  key: string;
  /** Tab it belongs to: the tab bar badges it. */
  tab: string;
  href: string;
  count: number;
  /** Shown instead of the count (e.g. "!" when the count is 0 but that's the problem). */
  display?: string;
  label: string;
  hint?: string;
  /** Urgent: students see the problem right now (no puzzle today, stuck marking). */
  urgent?: boolean;
};

const HOUR = 3_600_000;

/** Row count, or 0 when the table or column isn't there yet. */
async function count(q: PromiseLike<{ count: number | null; error: unknown }>): Promise<number> {
  try {
    const { count: n, error } = await q;
    return error ? 0 : (n ?? 0);
  } catch {
    return 0;
  }
}

/** Forty-Five: how many days from today are covered without a gap. */
async function fortyFiveRunway(admin: ReturnType<typeof createAdminClient>, today: string): Promise<number | null> {
  try {
    const { data, error } = await admin
      .from("forty_five_puzzles")
      .select("scheduled_for")
      .eq("mode", "daily")
      .gte("scheduled_for", today)
      .lte("scheduled_for", addDays(today, 60))
      .order("scheduled_for");
    if (error) return null;
    const days = new Set((data ?? []).map((r) => r.scheduled_for as string));
    let n = 0;
    while (days.has(addDays(today, n))) n++;
    return n;
  } catch {
    return null;
  }
}

/** Cached per request: the layout (tab badges) and Overview (the list) share one count. */
export const getAdminInbox = cache(async function getAdminInbox(): Promise<InboxItem[]> {
  if (!isAdmin(await getCurrentUserId())) return [];
  const admin = createAdminClient();
  const now = Date.now();
  const hourAgo = new Date(now - HOUR).toISOString();
  const weekAgo = new Date(now - 7 * 24 * HOUR).toISOString();
  const today = utcToday();

  const [pendingResources, pendingArticles, broFlags, deadline, ffDrafts, runway, failedReviews, stuckMarking, stuckReviews, feedback, ambMessages, failedOrals, stuckOrals, stuckPhotos, questionReports] = await Promise.all([
    count(admin.from("resources").select("id", { count: "exact", head: true }).eq("pending_review", true)),
    count(admin.from("articles").select("id", { count: "exact", head: true }).eq("pending_review", true)),
    count(admin.from("bro_flags").select("id", { count: "exact", head: true }).eq("status", "open")),
    getDeadlineWaiting(),
    count(admin.from("forty_five_puzzles").select("id", { count: "exact", head: true }).eq("status", "draft")),
    fortyFiveRunway(admin, today),
    count(admin.from("review_drafts").select("id", { count: "exact", head: true }).eq("status", "failed").gte("created_at", weekAgo)),
    count(admin.from("attempts").select("id", { count: "exact", head: true }).eq("status", "marking").lt("started_at", hourAgo).gte("started_at", weekAgo)),
    count(admin.from("review_drafts").select("id", { count: "exact", head: true }).eq("status", "marking").lt("claimed_at", hourAgo).gte("claimed_at", weekAgo)),
    count(admin.from("feedback").select("id", { count: "exact", head: true }).is("read_at", null)),
    countUnreadAmbassadorMessages().catch(() => 0),
    count(admin.from("oral_sessions").select("id", { count: "exact", head: true }).eq("status", "failed").gte("started_at", weekAgo)),
    count(admin.from("oral_sessions").select("id", { count: "exact", head: true }).eq("status", "marking").lt("marking_at", hourAgo).gte("marking_at", weekAgo)),
    count(admin.from("photo_marks").select("id", { count: "exact", head: true }).is("usd", null).eq("refunded", false).lt("created_at", hourAgo).gte("created_at", weekAgo)),
    count(admin.from("question_reports").select("id", { count: "exact", head: true }).is("resolved_at", null)),
  ]);

  const pending = pendingResources + pendingArticles;
  const items: InboxItem[] = [
    {
      key: "approve",
      tab: "/admin/content",
      href: "/admin/content",
      count: pending,
      label: `${pending === 1 ? "post waits" : "posts wait"} for approval`,
      hint: [pendingResources && `${pendingResources} resource${pendingResources === 1 ? "" : "s"}`, pendingArticles && `${pendingArticles} article${pendingArticles === 1 ? "" : "s"}`]
        .filter(Boolean)
        .join(" · "),
    },
    { key: "bro", tab: "/admin/bro", href: "/admin/bro", count: broFlags, label: `Bro ${broFlags === 1 ? "reply" : "replies"} flagged as wrong` },
    { key: "dl-review", tab: "/admin/deadline", href: "/admin/deadline/review", count: deadline.review, label: `Deadline ${deadline.review === 1 ? "answer" : "answers"} to check`, hint: "Rejected answers players may deserve" },
    { key: "dl-reports", tab: "/admin/deadline", href: "/admin/deadline/reports", count: deadline.reports, label: `reported Deadline chat ${deadline.reports === 1 ? "message" : "messages"}` },
    { key: "ff-drafts", tab: "/admin/forty-five", href: "/admin/forty-five/puzzles", count: ffDrafts, label: `Forty-Five ${ffDrafts === 1 ? "draft" : "drafts"} to review` },
    { key: "question-reports", tab: "/admin/practice", href: "/admin/practice#reports", count: questionReports, label: `question ${questionReports === 1 ? "report" : "reports"} to check`, hint: "Students who hit Report a problem" },
    { key: "stuck-marking", tab: "/admin/practice", href: "/admin/practice", count: stuckMarking, label: `practice ${stuckMarking === 1 ? "set" : "sets"} stuck marking`, hint: "Over an hour in marking, last 7 days", urgent: true },
    { key: "stuck-reviews", tab: "/admin/reviews", href: "/admin/reviews", count: stuckReviews, label: `coursework ${stuckReviews === 1 ? "review" : "reviews"} stuck`, hint: "Over an hour reviewing, last 7 days", urgent: true },
    { key: "failed-reviews", tab: "/admin/reviews", href: "/admin/reviews", count: failedReviews, label: `coursework ${failedReviews === 1 ? "review" : "reviews"} failed`, hint: "Last 7 days" },
    { key: "stuck-orals", tab: "/admin/orals", href: "/admin/orals", count: stuckOrals, label: `mock ${stuckOrals === 1 ? "oral" : "orals"} stuck marking`, hint: "Over an hour, last 7 days. The student can ask again.", urgent: true },
    { key: "failed-orals", tab: "/admin/orals", href: "/admin/orals", count: failedOrals, label: `mock ${failedOrals === 1 ? "oral" : "orals"} without feedback`, hint: "Marking failed, last 7 days. The student can ask again." },
    { key: "stuck-photos", tab: "/admin/orals", href: "/admin/orals", count: stuckPhotos, label: `photo ${stuckPhotos === 1 ? "marking" : "markings"} never finished`, hint: "Last 7 days" },
    { key: "amb-messages", tab: "/admin/ambassadors", href: "/admin/ambassadors#messages", count: ambMessages, label: `unread ambassador ${ambMessages === 1 ? "message" : "messages"}`, hint: "Reply, or mark as read" },
    { key: "feedback", tab: "/admin/feedback", href: "/admin/feedback", count: feedback, label: `unread feedback ${feedback === 1 ? "message" : "messages"}`, hint: "Mark as read once you've seen it" },
  ];

  // Fewer than 7 days of Forty-Five ahead is worth a nudge; none today is urgent.
  if (runway !== null && runway < 7) {
    items.push({
      key: "ff-runway",
      tab: "/admin/forty-five",
      href: "/admin/forty-five/puzzles",
      count: runway,
      display: runway === 0 ? "!" : undefined,
      label: runway === 0 ? "Forty-Five has no puzzle today" : `${runway === 1 ? "day" : "days"} of Forty-Five scheduled ahead`,
      hint: "Approve and schedule more puzzles",
      urgent: runway === 0,
    });
  }

  return items
    .filter((i) => i.count > 0 || i.key === "ff-runway")
    .sort((a, b) => Number(!!b.urgent) - Number(!!a.urgent) || (a.key === "feedback" ? 1 : 0) - (b.key === "feedback" ? 1 : 0));
});

/** Badge counts for the tab bar: the to-dos, unread feedback and ambassador messages included. */
export function badgeCounts(items: InboxItem[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const i of items) {
    if (i.key === "ff-runway") continue;
    out[i.tab] = (out[i.tab] ?? 0) + i.count;
  }
  return out;
}
