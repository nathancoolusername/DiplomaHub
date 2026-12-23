import { getOralAdminStats } from "@/app/lib/admin-orals";
import { parseRange } from "@/app/lib/admin-stats";
import { OralsStats } from "@/components/admin/OralsStats";
import { PageHeader, RangeSelect, StatsError } from "@/components/admin/ui";

// Admin → Orals & voice: mock orals, photo marking and talking to Bro.
export default async function AdminOralsPage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const range = parseRange((await searchParams).range);
  const result = await getOralAdminStats(range);
  const header = (
    <PageHeader
      title="Orals & voice"
      description="Mock orals, sets marked from photos, and talking to Bro out loud: how much, by how many, and what it costs. Counts only; what students said stays private."
      right={<RangeSelect basePath="/admin/orals" range={range} />}
    />
  );
  return (
    <>
      {header}
      {result.ok ? <OralsStats stats={result.data} range={range} /> : <StatsError error={result.error} />}
    </>
  );
}
