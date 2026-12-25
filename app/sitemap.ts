import type { MetadataRoute } from "next";
import { createPublicClient } from "@/app/lib/supabase/public";
import { LOST_MARKS, PUBLIC_SUBJECTS, publicTopics } from "@/lib/marketing/public-questions";

// www is the canonical domain — apex 308-redirects to it (see
// PROJECT_CONTEXT.md's "Deployment & Google OAuth verification" section).
const BASE_URL = "https://www.diplomahub.org";

// Regenerated at most once a day instead of on every crawler hit. Uses the
// cookie-less client, since the cookie-based one would force a dynamic
// render; only published (anon-readable) rows are listed anyway.
export const revalidate = 86400;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createPublicClient();

  const [{ data: resources }, { data: articles }] = await Promise.all([
    supabase
      .from("resources")
      .select("id, created_at")
      .eq("published", true),
    supabase
      .from("articles")
      .select("slug, created_at")
      .eq("published", true),
  ]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: BASE_URL, changeFrequency: "daily", priority: 1 },
    { url: `${BASE_URL}/resources`, changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE_URL}/articles`, changeFrequency: "daily", priority: 0.9 },
    { url: `${BASE_URL}/hub`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${BASE_URL}/oral`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE_URL}/review`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${BASE_URL}/pro`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${BASE_URL}/forty-five`, changeFrequency: "daily", priority: 0.8 },
    { url: `${BASE_URL}/flags`, changeFrequency: "daily", priority: 0.7 },
    { url: `${BASE_URL}/games`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${BASE_URL}/ambassadors`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${BASE_URL}/roadmap`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${BASE_URL}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${BASE_URL}/myp`, changeFrequency: "weekly", priority: 0.7 },
    {
      url: `${BASE_URL}/legal/privacy-policy`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${BASE_URL}/legal/terms-of-service`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${BASE_URL}/legal/impressum`,
      changeFrequency: "yearly",
      priority: 0.2,
    },
  ];

  const resourceRoutes: MetadataRoute.Sitemap = (resources ?? []).map(
    (r) => ({
      url: `${BASE_URL}/resources/${r.id}`,
      lastModified: r.created_at,
      changeFrequency: "monthly",
      priority: 0.6,
    }),
  );

  const articleRoutes: MetadataRoute.Sitemap = (articles ?? []).map((a) => ({
    url: `${BASE_URL}/articles/${a.slug}`,
    lastModified: a.created_at,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  // Public question pages: every subject, and the topics that have their own page.
  const questionRoutes: MetadataRoute.Sitemap = [
    "/questions",
    ...PUBLIC_SUBJECTS.flatMap((s) => [
      `/questions/${s.slug}`,
      ...publicTopics(s.id).filter((t) => LOST_MARKS[s.id]?.[t.code]).map((t) => `/questions/${s.slug}/${t.slug}`),
    ]),
  ].map((path) => ({ url: `${BASE_URL}${path}`, changeFrequency: "weekly", priority: 0.9 }));

  return [...staticRoutes, ...questionRoutes, ...resourceRoutes, ...articleRoutes];
}
