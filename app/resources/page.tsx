import { FileText, Upload } from "lucide-react";
import type { Metadata } from "next";
import ResourceGrid from "@/components/resources/resources-grid";
import { getResourceCountsBySubject, getResourcesPage } from "../lib/actions/resources";
import Link from "next/link";
import { kicker, md, pageLede, pageTitle, press, pressQuiet, wrapWide } from "@/components/design/kit";

export const metadata: Metadata = {
  title: "Free IB resources: IA and EE exemplars, notes and guides",
  description:
    "Free IA and EE exemplars, notes and revision guides for IB Diploma subjects, shared by IB students.",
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
    <div className={`${wrapWide} w-full flex flex-col px-md md:px-xl py-14 md:py-16 gap-xl`}>
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-lg">
        <div className="flex flex-col gap-sm">
          <p className={kicker}>The library · shared by IB students</p>
          <h1 className={pageTitle}>Resources</h1>
          <p className={pageLede}>Notes, exemplar IAs, EEs and TOK essays, and revision guides from IB students, free to everyone.</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-sm self-start md:self-auto">
          <Link href="/articles" className={`${pressQuiet} ${md}`}>
            <FileText size={18} aria-hidden="true" /> Articles
          </Link>
          <Link href="/resources/upload" className={`${press} ${md}`}>
            <Upload size={18} aria-hidden="true" /> Share a resource
          </Link>
        </div>
      </header>

      <ResourceGrid
        initialItems={result.data.items}
        initialTotalCount={result.data.totalCount}
        initialSubject={subject}
        subjectCounts={counts.success ? counts.data : null}
      />
    </div>
  );
}
