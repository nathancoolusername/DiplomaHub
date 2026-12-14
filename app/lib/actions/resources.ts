"use server";

import { createClient } from "../supabase/server";
import { createAdminClient } from "../supabase/admin";
import { createPublicClient } from "../supabase/public";
import { getCurrentUserId } from "../get-current-user";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { isAdmin } from "../admin";
import { createNotification } from "./notifications";
import {
  requireField,
  optionalField,
  requireOneOf,
  splitKeywords,
} from "../validation";
import { checkRateLimit } from "../ratelimit";
import { ResourceTypeTag, YEAR_OPTIONS } from "@/components/pills";
import { ALL_SUBJECT_TAGS, LEVEL_TAGS, tagHasLevels } from "@/lib/subjectTags";
import { LOGIN_REQUIRED_TO_DOWNLOAD } from "../authMessages";
import type { ActionResult, Resource } from "../types";

// Notify the resource owner once total downloads first cross one of these
// thresholds, rather than on every single download.
const DOWNLOAD_MILESTONES = [
  10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000,
];

const SUBJECT_OPTIONS = ALL_SUBJECT_TAGS;
const RESOURCE_TEXT_MAX_LENGTH = 20_000;
const RESOURCE_TYPE_OPTIONS = Object.keys(ResourceTypeTag);

// "Exemplar" isn't a real type_tag value (Exemplar - IA/EE/TOK are, so a
// resource can be both "an exemplar" and "specifically about the EE/TOK,
// not one subject") — the browse-page filter still offers a broad
// "Exemplar" option that matches all three underlying values.
const EXEMPLAR_TYPE_VALUES = RESOURCE_TYPE_OPTIONS.filter((t) =>
  t.startsWith("Exemplar"),
);

function validateResourceFields(formData: FormData) {
  const title = requireField(formData.get("title"), "Title", 200);
  if ("error" in title) return title;

  // Long enough to hold the whole resource when it's just text.
  const description = optionalField(
    formData.get("description"),
    "Description",
    RESOURCE_TEXT_MAX_LENGTH,
  );
  if ("error" in description) return description;

  const subject_tag = requireOneOf(
    formData.get("subject_tag"),
    "Subject",
    SUBJECT_OPTIONS,
  );
  if ("error" in subject_tag) return subject_tag;

  const type_tag = requireOneOf(
    formData.get("type_tag"),
    "Type",
    RESOURCE_TYPE_OPTIONS,
  );
  if ("error" in type_tag) return type_tag;

  const year_tag = requireOneOf(formData.get("year_tag"), "Year", YEAR_OPTIONS);
  if ("error" in year_tag) return year_tag;

  // HL / SL / both; none for TOK, EE, CAS and General.
  const rawLevel = formData.get("level_tag");
  let level_tag: string | null = null;
  if (tagHasLevels(subject_tag.value) && typeof rawLevel === "string" && rawLevel.trim()) {
    const level = requireOneOf(rawLevel, "Level", LEVEL_TAGS);
    if ("error" in level) return level;
    level_tag = level.value;
  }

  const file_url = optionalField(formData.get("file_url"), "File", 2000);
  if ("error" in file_url) return file_url;

  const link_url = optionalField(formData.get("link_url"), "Link", 2000);
  if ("error" in link_url) return link_url;

  // A resource is a file, a link, or just text (the description is then the resource).
  if (!file_url.value && !link_url.value && (description.value?.trim().length ?? 0) < 20) {
    return { error: "Attach a file or a link, or write the resource as text (at least 20 characters)" };
  }

  return {
    value: {
      title: title.value,
      description: description.value,
      subject_tag: subject_tag.value,
      type_tag: type_tag.value,
      year_tag: year_tag.value,
      level_tag,
      file_url: file_url.value,
      link_url: link_url.value,
    },
  };
}

/** Before migration 20270120120000 there's no level_tag column: save without it rather than fail. */
function missingLevelColumn(error: { code?: string; message?: string }) {
  return (error.code === "PGRST204" || error.code === "42703") && /level_tag/.test(error.message ?? "");
}
function withoutLevel<T extends { level_tag?: unknown }>(row: T): Omit<T, "level_tag"> {
  const { level_tag: _drop, ...rest } = row;
  void _drop;
  return rest;
}

export async function createResource(
  formData: FormData,
): Promise<ActionResult<Resource>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Not logged in" };

  const fields = validateResourceFields(formData);
  if ("error" in fields) return { success: false, error: fields.error };

  const insert = (row: Record<string, unknown>) =>
    supabase
      .from("resources")
      // Asks to go public; the DB keeps it hidden and pending until the admin
      // approves it (content_review_gate, migration 20270108120000).
      .insert({ ...row, author_id: user.id, published: true })
      .select()
      .single();
  let { data, error } = await insert(fields.value);
  if (error && missingLevelColumn(error)) ({ data, error } = await insert(withoutLevel(fields.value)));

  if (error) return { success: false, error: error.message };
  revalidatePath("/resources");
  revalidateTag("resources", "max");
  return { success: true, data };
}

export async function getResourceForEdit(
  resourceId: string,
): Promise<ActionResult<Resource>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Not logged in" };

  const { data, error } = await supabase
    .from("resources")
    .select("*, author:public_profiles(display_name, is_pro, ib_year, avatar_url)")
    .eq("id", resourceId)
    .single();

  if (error || !data) return { success: false, error: "Resource not found" };
  if (data.author_id !== user.id && !isAdmin(user.id)) {
    return { success: false, error: "You can only edit your own resources" };
  }

  return {
    success: true,
    data: {
      ...data,
      author: Array.isArray(data.author) ? data.author[0] : data.author,
    },
  };
}

export async function updateResource(
  resourceId: string,
  formData: FormData,
): Promise<ActionResult<Resource>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Not logged in" };

  const fields = validateResourceFields(formData);
  if ("error" in fields) return { success: false, error: fields.error };

  const update = (row: Record<string, unknown>) => {
    let query = supabase
      .from("resources")
      // An edit to a live resource goes back to review (content_review_gate).
      .update({ ...row, published: true })
      .eq("id", resourceId);
    if (!isAdmin(user.id)) query = query.eq("author_id", user.id);
    return query.select().maybeSingle();
  };
  let { data, error } = await update(fields.value);
  if (error && missingLevelColumn(error)) ({ data, error } = await update(withoutLevel(fields.value)));

  if (error) return { success: false, error: error.message };
  if (!data)
    return { success: false, error: "You can only edit your own resources" };

  revalidatePath("/resources");
  revalidatePath(`/resources/${resourceId}`);
  revalidateTag("resources", "max");
  return { success: true, data };
}

export async function getResources(filters?: {
  subject?: string;
  type?: string;
}): Promise<ActionResult<Resource[]>> {
  const supabase = await createClient();

  let query = supabase
    .from("resources")
    .select("*, author:public_profiles(display_name, is_pro, avatar_url)")
    .eq("published", true)
    .order("created_at", { ascending: false });

  if (filters?.subject) query = query.eq("subject_tag", filters.subject);
  if (filters?.type) query = query.eq("type_tag", filters.type);

  const { data, error } = await query;
  if (error) return { success: false, error: error.message };
  return { success: true, data };
}

export async function deleteResource(
  resourceId: string,
): Promise<ActionResult<null>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false, error: "Not logged in" };

  let query = supabase.from("resources").delete().eq("id", resourceId);
  if (!isAdmin(user.id)) {
    query = query.eq("author_id", user.id);
  }
  const { data, error } = await query.select("id, file_url");

  if (error) return { success: false, error: error.message };
  if (!data || data.length === 0)
    return { success: false, error: "You can only delete your own resources" };
  revalidatePath(`/resources/${resourceId}`);

  const fileUrl = data[0].file_url;
  const bucketMarker = "/object/public/resources/";
  const markerIndex = fileUrl?.indexOf(bucketMarker) ?? -1;
  if (markerIndex > -1) {
    const storagePath = fileUrl!.slice(markerIndex + bucketMarker.length);
    // Best effort — the resource row is already gone either way.
    await supabase.storage.from("resources").remove([storagePath]);
  }

  revalidatePath("/resources");
  revalidateTag("resources", "max");
  return { success: true, data: null };
}

export async function downloadResource(
  resourceId: string,
  kind: "file" | "link" = "file",
): Promise<ActionResult<{ fileUrl: string }>> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return {
      success: false,
      error: LOGIN_REQUIRED_TO_DOWNLOAD,
    };

  const rateLimit = await checkRateLimit("download", user.id);
  if (!rateLimit.allowed) return { success: false, error: rateLimit.error };

  const admin = createAdminClient();

  const { data: resource, error: fetchError } = await admin
    .from("resources")
    .select("file_url, link_url, title, author_id, download_count")
    .eq("id", resourceId)
    .single();

  if (fetchError || !resource)
    return { success: false, error: "Resource not found" };

  const url = kind === "link" ? resource.link_url : resource.file_url;
  if (!url) {
    return {
      success: false,
      error:
        kind === "link"
          ? "No link attached to this resource"
          : "No file attached to this resource",
    };
  }

  const { error: rpcError } = await admin.rpc("increment_download_count", {
    target_resource_id: resourceId,
  });
  if (rpcError) return { success: false, error: rpcError.message };

  const previousCount = resource.download_count;
  const newCount = previousCount + 1;
  const crossedMilestone = DOWNLOAD_MILESTONES.find(
    (m) => previousCount < m && newCount >= m,
  );
  if (crossedMilestone) {
    await createNotification({
      userId: resource.author_id,
      type: "download_milestone",
      message: `Your resource "${resource.title}" just passed ${crossedMilestone} downloads!`,
      link: `/resources/${resourceId}`,
    });
  }

  revalidatePath("/resources");
  return { success: true, data: { fileUrl: url } };
}

export type ResourceSort =
  | "newest"
  | "oldest"
  | "most_downloaded"
  | "most_liked";

// Filters/sorts/paginates in the query itself (via .range()) instead of
// fetching every published resource and slicing client-side — used by the
// /resources grid, which needs real pagination as the table grows.
export async function getResourcesPage(filters: {
  subject?: string;
  type?: string;
  year?: string;
  search?: string;
  sort?: ResourceSort;
  page?: number;
  pageSize?: number;
  // Several subjects at once (e.g. the dashboard's "New in your subjects")
  // as one query, instead of one call per subject.
  subjects?: string[];
}): Promise<ActionResult<{ items: Resource[]; totalCount: number }>> {
  // proxy.ts already verified the session for this request — reuse its
  // result instead of an Auth-server round trip via getUser() on every
  // listing fetch. It's only used to look up the viewer's own likes/saves.
  const [supabase, userId] = await Promise.all([createClient(), getCurrentUserId()]);
  const user = userId ? { id: userId } : null;

  const page = filters.page && filters.page > 0 ? filters.page : 1;
  const pageSize =
    filters.pageSize && filters.pageSize > 0 ? filters.pageSize : 6;
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from("resources")
    .select(
      `
      *,
      author:public_profiles(display_name, is_pro, ib_year, avatar_url)
    `,
      { count: "exact" },
    )
    .eq("published", true);

  if (filters.subject) query = query.eq("subject_tag", filters.subject);
  if (filters.subjects?.length) query = query.in("subject_tag", filters.subjects);
  if (filters.type === "Exemplar") {
    query = query.in("type_tag", EXEMPLAR_TYPE_VALUES);
  } else if (filters.type) {
    query = query.eq("type_tag", filters.type);
  }
  if (filters.year) query = query.eq("year_tag", filters.year);
  for (const word of splitKeywords(filters.search)) {
    query = query.ilike("title", `%${word}%`);
  }

  switch (filters.sort) {
    case "oldest":
      query = query.order("created_at", { ascending: true });
      break;
    case "most_downloaded":
      query = query.order("download_count", { ascending: false });
      break;
    case "most_liked":
      query = query.order("like_count", { ascending: false });
      break;
    default:
      query = query.order("created_at", { ascending: false });
  }

  const { data: resources, error, count } = await query.range(from, to);
  if (error) return { success: false, error: error.message };

  if (!user) {
    return {
      success: true,
      data: {
        items: resources.map((r) => ({ ...r, isLiked: false, isSaved: false })),
        totalCount: count ?? 0,
      },
    };
  }

  const resourceIds = resources.map((r) => r.id);

  const [{ data: likes }, { data: saves }] = await Promise.all([
    supabase
      .from("likes")
      .select("resource_id")
      .eq("user_id", user.id)
      .in("resource_id", resourceIds),
    supabase
      .from("saved_items")
      .select("resource_id")
      .eq("user_id", user.id)
      .in("resource_id", resourceIds),
  ]);

  const likedIds = new Set(likes?.map((l) => l.resource_id));
  const savedIds = new Set(saves?.map((s) => s.resource_id));

  return {
    success: true,
    data: {
      items: resources.map((r) => ({
        ...r,
        isLiked: likedIds.has(r.id),
        isSaved: savedIds.has(r.id),
      })),
      totalCount: count ?? 0,
    },
  };
}

// Homepage "Featured Resources": ranked like the community page's Hot sort
// (like_count + a time-decayed engagement term) via the get_featured_resources
// RPC, which also caps results to at most one resource per subject_tag via
// DISTINCT ON — entirely in the database, never fetches more than `limit`
// rows regardless of table size. See get_featured_resources.sql handed to
// the user for the SQL (no migration files in this repo).
//
// Cached for an hour and shared by every visitor (cookie-less client, since
// unstable_cache scopes can't read cookies) — it only renders on the
// signed-out homepage, which is static, so there's no viewer to attach
// isLiked/isSaved for. Throws on error so a failure is never cached.
const getCachedFeaturedResources = unstable_cache(
  async (limit: number): Promise<Resource[]> => {
    const supabase = createPublicClient();

    // Raw RPC rows aren't typed (no generated Supabase types in this project).
    const { data: rows, error } = await supabase.rpc("get_featured_resources", {
      p_limit: limit,
    });

    let resources = rows as
      | Omit<Resource, "author" | "isLiked" | "isSaved">[]
      | null;

    // Falls back to a plain newest-first query if the RPC doesn't exist yet
    // (schema changes here go through the Supabase SQL editor by hand, not
    // migrations) — keeps the homepage from breaking mid-rollout.
    if (error) {
      const fallback = await supabase
        .from("resources")
        .select("*")
        .eq("published", true)
        .order("created_at", { ascending: false })
        .limit(limit);
      if (fallback.error) throw new Error(fallback.error.message);
      resources = fallback.data;
    }

    if (!resources || resources.length === 0) return [];

    const authorIds = [...new Set(resources.map((r) => r.author_id))];
    const { data: authors, error: authorsError } = await supabase
      .from("public_profiles")
      .select("id, display_name, is_pro, ib_year, avatar_url")
      .in("id", authorIds);
    if (authorsError) throw new Error(authorsError.message);
    const authorById = new Map(authors.map((a) => [a.id, a]));

    return resources.map((r) => ({
      ...r,
      author: authorById.get(r.author_id)!,
      isLiked: false,
      isSaved: false,
    }));
  },
  ["featured-resources"],
  { revalidate: 3600, tags: ["resources"] },
);

export async function getFeaturedResources(
  limit = 6,
): Promise<ActionResult<Resource[]>> {
  try {
    return { success: true, data: await getCachedFeaturedResources(limit) };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Couldn't load featured resources",
    };
  }
}

// Published-resource count per subject — feeds the homepage's "Resources by
// subject" grid and the hero stat line. It changes rarely, so it's cached
// for an hour across all visitors (cookie-less client, since unstable_cache
// can't read cookies), and refreshed early via the "resources" tag whenever
// a resource is created, edited, deleted or (un)published. Throws on error
// so a failed fetch is never cached.
const getCachedResourceCountsBySubject = unstable_cache(
  async (): Promise<Record<string, number>> => {
    const { data, error } = await createPublicClient()
      .from("resources")
      .select("subject_tag")
      .eq("published", true);
    if (error) throw new Error(error.message);

    const counts: Record<string, number> = {};
    for (const row of data) {
      counts[row.subject_tag] = (counts[row.subject_tag] ?? 0) + 1;
    }
    return counts;
  },
  ["resource-counts-by-subject"],
  { revalidate: 3600, tags: ["resources"] },
);

export async function getResourceCountsBySubject(): Promise<
  ActionResult<Record<string, number>>
> {
  try {
    return { success: true, data: await getCachedResourceCountsBySubject() };
  } catch (e) {
    return {
      success: false,
      error: e instanceof Error ? e.message : "Couldn't load subject counts",
    };
  }
}
