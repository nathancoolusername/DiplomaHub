"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Article, Resource } from "@/app/lib/types";
import type { ProfileComment } from "@/app/lib/actions/profile";
import { deleteComment } from "@/app/lib/actions/comments";
import { card, md, press, pressQuiet } from "@/components/design/kit";
import ResourcePanel from "../home/article-section/article-panel";
import ArticlePanel from "../articles/article-panel";
import Comment from "../detailed-articles/comment";
import { LoadMoreList } from "./LoadMoreList";

type Tab = "resources" | "articles" | "comments" | "saved" | "drafts";
const GRID = "grid grid-cols-1 sm:grid-cols-2 gap-md";
const first = <T,>(x: T | T[] | null | undefined): T | null => (Array.isArray(x) ? (x[0] ?? null) : (x ?? null));

/**
 * What they've shared (and, on your own profile, what you saved and drafted).
 * Only shelves with something on them get a tab, so most profiles show no
 * row of empty ones.
 */
export function ProfileShelf({
  resources,
  articles,
  comments,
  saved,
  drafts,
  self,
  author,
  profileUserId,
}: {
  resources: Resource[];
  articles: Article[];
  comments: ProfileComment[];
  saved: { resources: Resource[]; articles: Article[] } | null;
  drafts: Article[];
  self: boolean;
  author: { display_name: string; avatar_url: string | null; is_pro: boolean; ib_year: "MYP" | "Pre-IB" | "DP1" | "DP2" | "Alumni" | "Educator" | null };
  profileUserId: string;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<string | null>(null);
  const savedCount = (saved?.resources.length ?? 0) + (saved?.articles.length ?? 0);
  const tabs = (
    [
      ["resources", "Resources", resources.length],
      ["articles", "Articles", articles.length],
      ["comments", "Comments", comments.length],
      ["saved", "Saved", self ? savedCount : 0],
      ["drafts", "Drafts", self ? drafts.length : 0],
    ] as [Tab, string, number][]
  ).filter(([, , count]) => count > 0);
  const [picked, setPicked] = useState<Tab | null>(null);
  const tab = tabs.some(([id]) => id === picked) ? picked : (tabs[0]?.[0] ?? null);

  async function removeComment(id: string) {
    if (!confirm("Delete this comment?")) return;
    setDeleting(id);
    const result = await deleteComment(id, `/profile/${profileUserId}`);
    if (result.success) router.refresh();
    else setDeleting(null);
  }

  if (!tab)
    return (
      <section className={`${card} p-lg md:p-xl flex flex-col items-start gap-md`}>
        <div className="flex flex-col gap-xs">
          <h2 className="text-headline-md font-semibold tracking-[-0.02em] text-on-surface">Nothing shared yet</h2>
          <p className="text-body-md text-on-surface-variant max-w-[36rem]">
            Notes you upload and articles you write sit here for everyone. Things you save show up here too, only for you.
          </p>
        </div>
        <div className="flex flex-wrap gap-sm">
          <Link href="/resources/upload" className={`${press} ${md}`}>
            Share your notes
          </Link>
          <Link href="/resources" className={`${pressQuiet} ${md}`}>
            Find something to save
          </Link>
        </div>
      </section>
    );

  return (
    <section className="flex flex-col gap-lg min-w-0" aria-label={self ? "Your things" : "Shared"}>
      <div className="flex gap-lg overflow-x-auto border-b border-outline-variant [scrollbar-width:none]">
        {tabs.map(([id, label, count]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setPicked(id)}
            className={`shrink-0 -mb-px border-b-2 pb-sm pt-xs text-body-lg font-semibold tracking-[-0.01em] transition-colors cursor-pointer ${
              tab === id ? "border-primary text-on-surface" : "border-transparent text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {label} <span className="font-normal text-on-surface-variant tabular-nums">{count}</span>
          </button>
        ))}
      </div>

      {/* Keyed, so "Load more" starts over on each shelf. */}
      {tab === "resources" && <LoadMoreList key={tab} items={resources} listClassName={GRID} emptyMessage="" renderItem={(r) => <ResourcePanel key={r.id} resource={r} />} />}
      {tab === "articles" && <LoadMoreList key={tab} items={articles} listClassName={GRID} emptyMessage="" renderItem={(a) => <ArticlePanel key={a.id} article={a} />} />}
      {tab === "drafts" && (
        <LoadMoreList key={tab} items={drafts} listClassName={GRID} emptyMessage="" renderItem={(a) => <ArticlePanel key={a.id} article={a} href={`/articles/${a.slug}/edit`} />} />
      )}
      {tab === "saved" && saved && (
        <div key={tab} className="flex flex-col gap-lg">
          {saved.resources.length > 0 && <LoadMoreList items={saved.resources} listClassName={GRID} emptyMessage="" renderItem={(r) => <ResourcePanel key={r.id} resource={r} />} />}
          {saved.articles.length > 0 && <LoadMoreList items={saved.articles} listClassName={GRID} emptyMessage="" renderItem={(a) => <ArticlePanel key={a.id} article={a} />} />}
        </div>
      )}
      {tab === "comments" && (
        <LoadMoreList
          key={tab}
          items={comments}
          listClassName="flex flex-col gap-lg"
          emptyMessage=""
          renderItem={(c) => {
            const resource = first(c.resource);
            const article = first(c.article);
            const href = resource ? `/resources/${c.resource_id}` : article ? `/articles/${article.slug}` : null;
            const on = resource?.title ?? article?.title;
            return (
              <div key={c.id} className="flex flex-col gap-sm">
                {href && on && (
                  <Link href={href} className="text-label-lg text-on-surface-variant hover:text-primary">
                    On <span className="font-semibold">{on}</span>
                  </Link>
                )}
                <Comment content={c.content} createdAt={c.created_at} author={author} canDelete={self} deleting={deleting === c.id} onDelete={() => removeComment(c.id)} />
              </div>
            );
          }}
        />
      )}
    </section>
  );
}
