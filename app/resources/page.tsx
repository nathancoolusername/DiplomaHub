import { Upload } from "lucide-react";
import type { Metadata } from "next";
import Button from "../../components/button";
import ResourceGrid from "@/components/resources/resources-grid";
import { getResourceCountsBySubject, getResourcesPage } from "../lib/actions/resources";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Resources",
  description:
    "Practical IB materials, exemplars, notes and revision guides curated by the IB community.",
  alternates: { canonical: "/resources" },
};

export default async function ResourcesPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const { subject } = await searchParams;
  const [result, counts] = await Promise.all([
    getResourcesPage({ subject, sort: "most_downloaded" }),
    getResourceCountsBySubject(),
  ]);

  if (!result.success) {
    return (
      <p className="text-error">Failed to load resources: {result.error}</p>
    );
  }
  return (
    <div className="flex flex-col bg-surface-bright px-margin py-lg gap-margin">
      <div className="flex flex-col md:flex-row justify-between gap-md py-margin">
        <div>
          <h1 className="text-display-lg font-serif font-bold">
            Resources Vault
          </h1>
          <p className="text-on-surface-variant text-body-lg w-full max-w-170">
            Practical IB materials, exemplars, revision guides, and much more
            curated for the rigorous academic journey.
          </p>
        </div>
        <Link href={"/resources/upload"} className="shrink-0 self-start md:self-center">
          <Button className="h-12 self-center text-body-lg">
            <div className="flex flex-row items-center gap-sm whitespace-nowrap text-label-md font-sans">
              <Upload />
              Upload Resource
            </div>
          </Button>
        </Link>
      </div>

      <ResourceGrid
        initialItems={result.data.items}
        initialTotalCount={result.data.totalCount}
        initialSubject={subject}
        subjectCounts={counts.success ? counts.data : null}
      />
    </div>
  );
}
