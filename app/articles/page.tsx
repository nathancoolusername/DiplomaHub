import { Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import Button from "../../components/button";
import ArticleGrid from "../../components/articles/article-grid";
import { getArticlesPage, getArticleTopicCounts } from "@/app/lib/actions/articles";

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
    <div className="flex flex-col bg-surface-bright px-margin py-lg gap-margin">
      <div className="flex flex-col md:flex-row justify-between gap-md py-margin">
        <div>
          <h1 className="text-display-lg font-serif font-bold">
            Article Archive
          </h1>
          <p className="text-on-surface-variant text-body-lg w-full max-w-170">
            A curated collection of articles, guides, and student experiences
            from across the IB community.
          </p>
        </div>
        <Link href={"/articles/write"} className="shrink-0 self-start md:self-center">
          <Button className="h-12 self-center text-body-lg">
            <div className="flex flex-row items-center gap-sm whitespace-nowrap text-label-md font-sans">
              <Pencil />
              Write Article
            </div>
          </Button>
        </Link>
      </div>

      <ArticleGrid
        initialItems={result.data.items}
        initialTotalCount={result.data.totalCount}
        topicCounts={topics.success ? topics.data : null}
      />
    </div>
  );
}
