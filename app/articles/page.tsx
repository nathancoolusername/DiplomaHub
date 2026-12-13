import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import ArticleGrid from "../../components/articles/article-grid";
import { getArticlesPage, getArticleTopicCounts } from "@/app/lib/actions/articles";
import { kicker, md, pageLede, pageTitle, press, wrapWide } from "@/components/design/kit";

export const metadata: Metadata = {
  title: "Articles",
  description:
    "A curated collection of articles, guides, and student experiences from across the IB community.",
  alternates: { canonical: "/articles" },
};

export default async function Articles() {
  const [result, topics] = await Promise.all([getArticlesPage({}), getArticleTopicCounts()]);

  if (!result.success) {
    return (
      <p className="text-error">Failed to load articles: {result.error}</p>
    );
  }

  return (
    <div className={`${wrapWide} w-full flex flex-col px-md md:px-xl py-14 md:py-16 gap-xl`}>
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-lg">
        <div className="flex flex-col gap-sm">
          <p className={kicker}>Written by IB students</p>
          <h1 className={pageTitle}>Articles</h1>
          <p className={pageLede}>Guides, advice and what it was really like, from students who have been through the IB.</p>
        </div>
        <Link href="/articles/write" className={`${press} ${md} shrink-0 self-start md:self-auto`}>
          <Pencil size={18} aria-hidden="true" /> Write an article
        </Link>
      </header>

      <ArticleGrid
        initialItems={result.data.items}
        initialTotalCount={result.data.totalCount}
        topicCounts={topics.success ? topics.data : null}
      />
    </div>
  );
}
