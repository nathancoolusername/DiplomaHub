"use server";

import { createClient } from "../supabase/server";
import { createAdminClient } from "../supabase/admin";
import { revalidatePath, revalidateTag } from "next/cache";
import { isAdmin } from "../admin";
import { createNotification } from "./notifications";
import { ROADMAP_TAG_ICON_NAMES } from "../roadmapTagIcons";
import type { ActionResult, RoadmapStatus, RoadmapItem, RoadmapTag } from "../types";

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!isAdmin(user?.id)) return null;
  // public.users is owner-only since migration 28, so anything that reads
  // other students' rows uses the service-role client, after the admin check.
  return { supabase, admin: createAdminClient(), user: user! };
}

export type AdminStats = {
  totalUsers: number;
  totalResources: number;
  totalArticles: number;
  totalDiscussions: number;
  unpublishedArticles: number;
  unpublishedResources: number;
};

export async function getAdminStats(): Promise<ActionResult<AdminStats>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };
  const { supabase } = ctx;

  const [
    { count: totalUsers },
    { count: totalResources },
    { count: totalArticles },
    { count: totalDiscussions },
    { count: unpublishedArticles },
    { count: unpublishedResources },
  ] = await Promise.all([
    ctx.admin.from("dp_members").select("*", { count: "exact", head: true }),
    supabase.from("resources").select("*", { count: "exact", head: true }),
    supabase.from("articles").select("*", { count: "exact", head: true }),
    supabase.from("discussions").select("*", { count: "exact", head: true }),
    supabase
      .from("articles")
      .select("*", { count: "exact", head: true })
      .eq("published", false),
    supabase
      .from("resources")
      .select("*", { count: "exact", head: true })
      .eq("published", false),
  ]);

  return {
    success: true,
    data: {
      totalUsers: totalUsers ?? 0,
      totalResources: totalResources ?? 0,
      totalArticles: totalArticles ?? 0,
      totalDiscussions: totalDiscussions ?? 0,
      unpublishedArticles: unpublishedArticles ?? 0,
      unpublishedResources: unpublishedResources ?? 0,
    },
  };
}

export type DailyCount = { date: string; count: number };
export type CountBreakdown = { label: string; count: number };

export type AdminAnalytics = {
  newUsers: DailyCount[];
  newResources: DailyCount[];
  newArticles: DailyCount[];
  newDiscussions: DailyCount[];
  topResources: { id: string; title: string; download_count: number }[];
  resourcesBySubject: CountBreakdown[];
  resourcesByType: CountBreakdown[];
  totalDownloads: number;
  totalLikes: number;
  activeUsers7d: number;
  activeUsers30d: number;
};

const ANALYTICS_WINDOW_DAYS = 30;

// Zero-fills every day in the window so a quiet day shows as 0, not a gap —
// there's no historical event log for this (created_at is the only
// timestamp these tables have), so this reflects rows *created* in the
// window, not e.g. a rolling total.
function bucketByDay(
  timestamps: string[],
  days: number,
): DailyCount[] {
  const counts = new Map<string, number>();
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - (days - 1));

  for (let i = 0; i < days; i++) {
    const d = new Date(start);
    d.setUTCDate(d.getUTCDate() + i);
    counts.set(d.toISOString().slice(0, 10), 0);
  }

  for (const ts of timestamps) {
    const day = ts.slice(0, 10);
    if (counts.has(day)) counts.set(day, (counts.get(day) ?? 0) + 1);
  }

  return Array.from(counts.entries()).map(([date, count]) => ({
    date,
    count,
  }));
}

function countByLabel(rows: { label: string | null }[]): CountBreakdown[] {
  const counts = new Map<string, number>();
  for (const row of rows) {
    const label = row.label ?? "(none)";
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count);
}

export async function getAdminAnalytics(): Promise<ActionResult<AdminAnalytics>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };
  const { supabase } = ctx;

  const since = new Date();
  since.setUTCDate(since.getUTCDate() - (ANALYTICS_WINDOW_DAYS - 1));
  since.setUTCHours(0, 0, 0, 0);
  const sinceIso = since.toISOString();

  const since7d = new Date();
  since7d.setUTCDate(since7d.getUTCDate() - 7);
  const since30d = new Date();
  since30d.setUTCDate(since30d.getUTCDate() - 30);

  const [
    { data: userRows },
    { data: resourceRows },
    { data: articleRows },
    { data: discussionRows },
    { data: topResources },
    { data: subjectRows },
    { data: typeRows },
    { data: totalsRows },
    { count: activeUsers7d },
    { count: activeUsers30d },
  ] = await Promise.all([
    ctx.admin.from("dp_members").select("created_at").gte("created_at", sinceIso),
    supabase
      .from("resources")
      .select("created_at")
      .gte("created_at", sinceIso),
    supabase.from("articles").select("created_at").gte("created_at", sinceIso),
    supabase
      .from("discussions")
      .select("created_at")
      .gte("created_at", sinceIso),
    supabase
      .from("resources")
      .select("id, title, download_count")
      .order("download_count", { ascending: false })
      .limit(8),
    supabase.from("resources").select("label:subject_tag"),
    supabase.from("resources").select("label:type_tag"),
    supabase.from("resources").select("download_count, like_count"),
    ctx.admin
      .from("dp_members")
      .select("*", { count: "exact", head: true })
      .gte("last_active_at", since7d.toISOString()),
    ctx.admin
      .from("dp_members")
      .select("*", { count: "exact", head: true })
      .gte("last_active_at", since30d.toISOString()),
  ]);

  const totalDownloads = (totalsRows ?? []).reduce(
    (sum, r) => sum + (r.download_count ?? 0),
    0,
  );
  const totalLikes = (totalsRows ?? []).reduce(
    (sum, r) => sum + (r.like_count ?? 0),
    0,
  );

  return {
    success: true,
    data: {
      newUsers: bucketByDay(
        (userRows ?? []).map((r) => r.created_at),
        ANALYTICS_WINDOW_DAYS,
      ),
      newResources: bucketByDay(
        (resourceRows ?? []).map((r) => r.created_at),
        ANALYTICS_WINDOW_DAYS,
      ),
      newArticles: bucketByDay(
        (articleRows ?? []).map((r) => r.created_at),
        ANALYTICS_WINDOW_DAYS,
      ),
      newDiscussions: bucketByDay(
        (discussionRows ?? []).map((r) => r.created_at),
        ANALYTICS_WINDOW_DAYS,
      ),
      topResources: topResources ?? [],
      resourcesBySubject: countByLabel(subjectRows ?? []),
      resourcesByType: countByLabel(typeRows ?? []),
      totalDownloads,
      totalLikes,
      activeUsers7d: activeUsers7d ?? 0,
      activeUsers30d: activeUsers30d ?? 0,
    },
  };
}

export type AdminHubAnalytics = {
  hubOnboardedUsers: number;
  hubOnboardedPercent: number;
  usersWithHubItems: number;
  hubReturningUsers: number;
  totalHubItems: number;
  hubItemsByType: CountBreakdown[];
  newHubOnboards: DailyCount[];
};

const HUB_ITEM_TYPE_LABELS: Record<string, string> = {
  ib_component: "IB Assessment",
  task: "Personal Task",
  study_block: "Study Block",
  university: "University Deadline",
};

export async function getAdminHubAnalytics(): Promise<
  ActionResult<AdminHubAnalytics>
> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  const since = new Date();
  since.setUTCDate(since.getUTCDate() - (ANALYTICS_WINDOW_DAYS - 1));
  since.setUTCHours(0, 0, 0, 0);

  // hub_items/hub_study_log RLS is strictly owner_id = auth.uid() with no
  // admin-bypass policy (unlike resources/articles/discussions, which got
  // one — see PROJECT_CONTEXT.md) — the regular client would only ever see
  // the admin's own rows, so any cross-user Hub aggregate needs the
  // service-role client. users is owner-only too (migration 28).
  const { admin } = ctx;

  const [
    { count: totalUsers },
    { count: hubOnboardedUsers },
    { data: onboardRows },
    { count: totalHubItems },
    { data: itemRows },
    { data: itemTypeRows },
    { data: studyLogRows },
  ] = await Promise.all([
    admin.from("dp_members").select("*", { count: "exact", head: true }),
    admin
      .from("dp_members")
      .select("*", { count: "exact", head: true })
      .not("hub_onboarded_at", "is", null),
    admin
      .from("dp_members")
      .select("hub_onboarded_at")
      .gte("hub_onboarded_at", since.toISOString()),
    admin.from("hub_items").select("*", { count: "exact", head: true }),
    admin.from("hub_items").select("owner_id, created_at"),
    admin.from("hub_items").select("label:type"),
    admin.from("hub_study_log").select("owner_id, log_date"),
  ]);

  const usersWithHubItems = new Set(
    (itemRows ?? []).map((r) => r.owner_id),
  ).size;

  // "Returning" = has Hub activity (an item created, or a study session
  // logged) on 2+ distinct calendar days — the closest signal available
  // without a dedicated per-feature event log (site-wide return visits are
  // tracked via users.last_active_at instead — see PROJECT_CONTEXT.md's
  // retention-tracking section for why that couldn't just be reused here:
  // it says a user came back to *the site*, not specifically to the Hub).
  const activityDaysByOwner = new Map<string, Set<string>>();
  for (const row of itemRows ?? []) {
    const day = (row.created_at as string).slice(0, 10);
    const days = activityDaysByOwner.get(row.owner_id) ?? new Set<string>();
    days.add(day);
    activityDaysByOwner.set(row.owner_id, days);
  }
  for (const row of studyLogRows ?? []) {
    const days = activityDaysByOwner.get(row.owner_id) ?? new Set<string>();
    days.add(row.log_date as string);
    activityDaysByOwner.set(row.owner_id, days);
  }
  const hubReturningUsers = Array.from(activityDaysByOwner.values()).filter(
    (days) => days.size >= 2,
  ).length;

  const hubItemsByType = countByLabel(itemTypeRows ?? []).map((r) => ({
    ...r,
    label: HUB_ITEM_TYPE_LABELS[r.label] ?? r.label,
  }));

  return {
    success: true,
    data: {
      hubOnboardedUsers: hubOnboardedUsers ?? 0,
      hubOnboardedPercent:
        totalUsers && totalUsers > 0
          ? Math.round(((hubOnboardedUsers ?? 0) / totalUsers) * 100)
          : 0,
      usersWithHubItems,
      hubReturningUsers,
      totalHubItems: totalHubItems ?? 0,
      hubItemsByType,
      newHubOnboards: bucketByDay(
        (onboardRows ?? []).map((r) => r.hub_onboarded_at as string),
        ANALYTICS_WINDOW_DAYS,
      ),
    },
  };
}

export type AdminUserRow = {
  id: string;
  display_name: string;
  email: string;
  points: number;
  is_pro: boolean;
  pro_expires_at: string | null;
  author_trust_score: number;
  ib_year: string | null;
  avatar_url: string | null;
  created_at: string;
  is_guest?: boolean;
  /** Set by Admin → Users (migration 20270104120000_moderation.sql); null when unrestricted. */
  restriction: UserRestriction | null;
};

export type UserRestriction = { muted: boolean; leaderboard_banned: boolean; banned: boolean; reason: string | null };

export async function getUsersPage(filters: {
  search?: string;
  page?: number;
  pageSize?: number;
  /** Guests aren't members, but they have names (and chat) too. */
  guests?: boolean;
  /** Only users with a mute or ban. */
  restricted?: boolean;
}): Promise<ActionResult<{ items: AdminUserRow[]; totalCount: number }>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  const page = filters.page && filters.page > 0 ? filters.page : 1;
  const pageSize =
    filters.pageSize && filters.pageSize > 0 ? filters.pageSize : 10;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const search = filters.search?.trim();

  let restrictedIds: string[] | null = null;
  if (filters.restricted) {
    const { data, error } = await ctx.admin.from("user_restrictions").select("user_id").limit(1000);
    if (error) return { success: false, error: error.message };
    restrictedIds = (data ?? []).map((r) => r.user_id as string);
    if (!restrictedIds.length) return { success: true, data: { items: [], totalCount: 0 } };
  }

  let query = ctx.admin
    .from(filters.guests || filters.restricted ? "users" : "dp_members")
    .select(
      "id, display_name, email, points, is_pro, pro_expires_at, author_trust_score, ib_year, avatar_url, created_at, is_guest",
      { count: "exact" },
    )
    .order("created_at", { ascending: false });

  if (filters.guests && !filters.restricted) query = query.eq("is_guest", true);
  if (restrictedIds) query = query.in("id", restrictedIds);
  if (search) {
    const s = search.replace(/[%,()]/g, " ");
    query = query.or(`display_name.ilike.%${s}%,email.ilike.%${s}%`);
  }

  const { data, error, count } = await query.range(from, to);
  if (error) return { success: false, error: error.message };
  const rows = data ?? [];
  const { data: rs } = rows.length
    ? await ctx.admin.from("user_restrictions").select("user_id, muted, leaderboard_banned, banned, reason").in("user_id", rows.map((r) => r.id))
    : { data: [] };
  const byId = new Map((rs ?? []).map((r) => [r.user_id as string, r as UserRestriction]));
  return {
    success: true,
    data: { items: rows.map((r) => ({ ...r, restriction: byId.get(r.id) ?? null })), totalCount: count ?? 0 },
  };
}

export async function deleteUserAsAdmin(
  targetUserId: string,
): Promise<ActionResult<null>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  // Refuse to delete any hardcoded admin account (including the caller's
  // own) — ADMIN_USER_IDS is a fixed array in source, so deleting that auth
  // user would just brick admin access until a redeploy, not actually
  // remove them from the admin list.
  if (isAdmin(targetUserId)) {
    return { success: false, error: "Cannot delete an admin account" };
  }

  // Cascades to all their resources/articles/discussions/comments/etc at
  // the DB level (ON DELETE CASCADE) — see PROJECT_CONTEXT.md.
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.deleteUser(targetUserId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/admin/users");
  return { success: true, data: null };
}

export async function updateAuthorTrustScore(
  userId: string,
  score: number,
): Promise<ActionResult<null>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  if (!Number.isInteger(score) || score < 0 || score > 100) {
    return { success: false, error: "Score must be an integer between 0 and 100" };
  }

  // author_trust_score is deliberately excluded from the client-writable
  // column grant (only display_name/ib_year/bio/avatar_url are) — the
  // regular session client would get a permission-denied error, so this
  // needs the service-role client, gated by the isAdmin check above.
  const admin = createAdminClient();
  const { error } = await admin
    .from("users")
    .update({ author_trust_score: score })
    .eq("id", userId);

  if (error) return { success: false, error: error.message };

  await createNotification({
    userId,
    actorId: ctx.user.id,
    type: "admin_trust_score",
    message: `Your author trust score was updated to ${score}`,
    link: `/profile/${userId}`,
  });

  revalidatePath("/admin/users");
  return { success: true, data: null };
}

// Pro is given and ended on Admin → Pro (app/lib/actions/admin-pro.ts),
// through public.entitlements; nothing writes users.is_pro directly.

export type AdminContentRow = {
  id: string;
  title: string;
  slug?: string;
  author_id: string;
  author_display_name: string;
  created_at: string;
  published?: boolean;
  pending_review?: boolean;
  community_trust?: number;
  like_count: number;
};

type AdminContentFilters = {
  search?: string;
  /** Only items waiting for approval (resources and articles). */
  pendingOnly?: boolean;
  page?: number;
  pageSize?: number;
};

async function getAdminContentPage(
  table: "resources" | "articles" | "discussions",
  selectCols: string,
  filters: AdminContentFilters,
): Promise<ActionResult<{ items: AdminContentRow[]; totalCount: number }>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  const page = filters.page && filters.page > 0 ? filters.page : 1;
  const pageSize =
    filters.pageSize && filters.pageSize > 0 ? filters.pageSize : 10;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const search = filters.search?.trim();

  // Service role: the queue holds other students' hidden rows, which RLS
  // would not show the admin's own client.
  let query = ctx.admin
    .from(table)
    .select(selectCols, { count: "exact" })
    .order("created_at", { ascending: false });

  if (search) query = query.ilike("title", `%${search}%`);
  if (filters.pendingOnly && table !== "discussions") query = query.eq("pending_review", true);

  const { data, error, count } = await query.range(from, to);
  if (error) return { success: false, error: error.message };

  type RawRow = Omit<AdminContentRow, "author_display_name"> & {
    author: { display_name: string } | { display_name: string }[] | null;
  };

  const items = ((data ?? []) as unknown as RawRow[]).map((r) => ({
    ...r,
    author_display_name:
      (Array.isArray(r.author)
        ? r.author[0]?.display_name
        : r.author?.display_name) ?? "Deleted user",
  }));

  return { success: true, data: { items, totalCount: count ?? 0 } };
}

export async function getAdminResourcesPage(filters: AdminContentFilters) {
  return getAdminContentPage(
    "resources",
    "id, title, author_id, created_at, published, pending_review, community_trust, like_count, author:public_profiles(display_name)",
    filters,
  );
}

export async function getAdminArticlesPage(filters: AdminContentFilters) {
  return getAdminContentPage(
    "articles",
    "id, title, slug, author_id, created_at, published, pending_review, like_count, author:public_profiles(display_name)",
    filters,
  );
}

export async function getAdminDiscussionsPage(filters: AdminContentFilters) {
  return getAdminContentPage(
    "discussions",
    "id, title, author_id, created_at, like_count, author:public_profiles(display_name)",
    filters,
  );
}

export async function getAdminContentCounts(): Promise<
  ActionResult<{ resources: number; articles: number; discussions: number }>
> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  const [{ count: resources }, { count: articles }, { count: discussions }] =
    await Promise.all([
      ctx.supabase.from("resources").select("*", { count: "exact", head: true }),
      ctx.supabase.from("articles").select("*", { count: "exact", head: true }),
      ctx.supabase
        .from("discussions")
        .select("*", { count: "exact", head: true }),
    ]);

  return {
    success: true,
    data: {
      resources: resources ?? 0,
      articles: articles ?? 0,
      discussions: discussions ?? 0,
    },
  };
}

export async function setResourcePublished(
  resourceId: string,
  published: boolean,
): Promise<ActionResult<null>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  const { error } = await ctx.supabase
    .from("resources")
    .update({ published })
    .eq("id", resourceId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/admin/content");
  revalidatePath("/resources");
  revalidatePath(`/resources/${resourceId}`);
  revalidateTag("resources", "max");
  return { success: true, data: null };
}

export async function setArticlePublished(
  articleId: string,
  published: boolean,
): Promise<ActionResult<null>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  const { error } = await ctx.supabase
    .from("articles")
    .update({ published })
    .eq("id", articleId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/admin/content");
  revalidatePath("/articles");
  revalidatePath("/articles/[slug]", "page");
  return { success: true, data: null };
}

export type AdminFeedbackRow = {
  id: string;
  user_id: string | null;
  content: string;
  created_at: string;
  /** Null until an admin marks it read (unread feedback badges Admin → Feedback). */
  read_at: string | null;
  author_display_name: string | null;
};

export async function getFeedbackPage(filters: {
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<ActionResult<{ items: AdminFeedbackRow[]; totalCount: number; unreadCount: number }>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  const page = filters.page && filters.page > 0 ? filters.page : 1;
  const pageSize =
    filters.pageSize && filters.pageSize > 0 ? filters.pageSize : 10;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const search = filters.search?.trim();

  // `feedback` has no select policy at all (submitters shouldn't be able to
  // read each other's feedback) — the regular session client would just get
  // an empty result under RLS, so this needs the service-role client.
  const admin = createAdminClient();
  let query = admin
    .from("feedback")
    .select("id, user_id, content, created_at, read_at, author:public_profiles(display_name)", {
      count: "exact",
    })
    .order("created_at", { ascending: false });

  if (search) query = query.ilike("content", `%${search}%`);

  const [{ data, error, count }, unread] = await Promise.all([
    query.range(from, to),
    admin.from("feedback").select("id", { count: "exact", head: true }).is("read_at", null),
  ]);
  if (error) return { success: false, error: error.message };

  type RawFeedbackRow = {
    id: string;
    user_id: string | null;
    content: string;
    created_at: string;
    read_at: string | null;
    author: { display_name: string } | { display_name: string }[] | null;
  };

  const items = ((data ?? []) as unknown as RawFeedbackRow[]).map((f) => ({
    id: f.id,
    user_id: f.user_id,
    content: f.content,
    created_at: f.created_at,
    read_at: f.read_at,
    author_display_name: Array.isArray(f.author)
      ? (f.author[0]?.display_name ?? null)
      : (f.author?.display_name ?? null),
  }));

  return { success: true, data: { items, totalCount: count ?? 0, unreadCount: unread.count ?? 0 } };
}

/** Admin → Feedback: "Mark as read" for one (ids) or "Mark all as read" (no ids). Returns when it was marked. */
export async function markFeedbackRead(ids?: string[]): Promise<ActionResult<{ readAt: string }>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };
  if (ids && (ids.length === 0 || ids.length > 100)) return { success: false, error: "Pick between 1 and 100." };
  const readAt = new Date().toISOString();
  let query = createAdminClient().from("feedback").update({ read_at: readAt }).is("read_at", null);
  if (ids) query = query.in("id", ids);
  const { error } = await query;
  if (error) return { success: false, error: error.message };
  revalidatePath("/admin", "layout");
  return { success: true, data: { readAt } };
}

export async function deleteFeedback(
  feedbackId: string,
): Promise<ActionResult<null>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  const admin = createAdminClient();
  const { error } = await admin.from("feedback").delete().eq("id", feedbackId);

  if (error) return { success: false, error: error.message };
  revalidatePath("/admin/feedback");
  return { success: true, data: null };
}

export type RoadmapItemInput = {
  title: string;
  status: RoadmapStatus;
  completion_percentage: number | null;
  release_label: string | null;
  description: string | null;
  tags: RoadmapTag[];
  sort_order: number;
};

const ROADMAP_STATUSES: RoadmapStatus[] = ["completed", "in_progress", "planned"];

function validateRoadmapInput(
  input: RoadmapItemInput,
): { error: string } | { value: RoadmapItemInput } {
  const title = input.title?.trim();
  if (!title) return { error: "Title is required" };
  if (title.length > 200) return { error: "Title must be under 200 characters" };

  if (!ROADMAP_STATUSES.includes(input.status)) {
    return { error: "Invalid status" };
  }

  if (
    input.completion_percentage !== null &&
    (!Number.isInteger(input.completion_percentage) ||
      input.completion_percentage < 0 ||
      input.completion_percentage > 100)
  ) {
    return { error: "Percentage must be an integer between 0 and 100" };
  }

  const releaseLabel = input.release_label?.trim() || null;
  if (releaseLabel && releaseLabel.length > 100) {
    return { error: "Release label must be under 100 characters" };
  }

  const description = input.description?.trim() || null;
  if (description && description.length > 2000) {
    return { error: "Description must be under 2000 characters" };
  }

  if (!Array.isArray(input.tags) || input.tags.length > 10) {
    return { error: "A roadmap item can have at most 10 tags" };
  }
  for (const tag of input.tags) {
    if (!tag.label?.trim() || tag.label.trim().length > 50) {
      return { error: "Each tag label must be 1-50 characters" };
    }
    if (!ROADMAP_TAG_ICON_NAMES.includes(tag.icon as (typeof ROADMAP_TAG_ICON_NAMES)[number])) {
      return { error: `Unknown tag icon: ${tag.icon}` };
    }
  }

  if (!Number.isInteger(input.sort_order)) {
    return { error: "Sort order must be an integer" };
  }

  return {
    value: {
      title,
      status: input.status,
      completion_percentage:
        input.status === "in_progress" ? input.completion_percentage : null,
      release_label: releaseLabel,
      description,
      tags: input.tags.map((t) => ({ label: t.label.trim(), icon: t.icon })),
      sort_order: input.sort_order,
    },
  };
}

// roadmap_items has no client-writable grant at all (it's public-read,
// admin-write with no author to scope RLS to) — same shape as the
// feedback table, so writes go through the service-role client.
export async function createRoadmapItem(
  input: RoadmapItemInput,
): Promise<ActionResult<RoadmapItem>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  const fields = validateRoadmapInput(input);
  if ("error" in fields) return { success: false, error: fields.error };

  const baseSlug = fields.value.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
  // Mirrors the article slug pattern — a short random suffix avoids
  // collisions between items with the same/similar title.
  const id = `${baseSlug}-${crypto.randomUUID().slice(0, 8)}`;

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("roadmap_items")
    .insert({ id, ...fields.value })
    .select()
    .single();

  if (error) return { success: false, error: error.message };
  revalidatePath("/admin/roadmap");
  revalidatePath("/roadmap");
  return { success: true, data };
}

export async function updateRoadmapItem(
  id: string,
  input: RoadmapItemInput,
): Promise<ActionResult<null>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  const fields = validateRoadmapInput(input);
  if ("error" in fields) return { success: false, error: fields.error };

  const admin = createAdminClient();
  const { error } = await admin
    .from("roadmap_items")
    .update(fields.value)
    .eq("id", id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/admin/roadmap");
  revalidatePath("/roadmap");
  return { success: true, data: null };
}

export async function deleteRoadmapItem(id: string): Promise<ActionResult<null>> {
  const ctx = await requireAdmin();
  if (!ctx) return { success: false, error: "Not authorized" };

  const admin = createAdminClient();
  const { error } = await admin.from("roadmap_items").delete().eq("id", id);

  if (error) return { success: false, error: error.message };
  revalidatePath("/admin/roadmap");
  revalidatePath("/roadmap");
  return { success: true, data: null };
}
