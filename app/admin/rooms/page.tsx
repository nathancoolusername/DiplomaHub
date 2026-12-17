import { parseRange } from "@/app/lib/admin-stats";
import { getRoomStats } from "@/app/lib/admin-rooms";
import { RoomsStatsView, subjectName } from "@/components/admin/RoomsStats";
import { PageHeader, RangeSelect, StatsError } from "@/components/admin/ui";

type Props = { searchParams: Promise<{ range?: string }> };

// Live rooms (migrations 20270130120000 onwards): rounds played, who plays, how practice rounds are set up.
export default async function AdminRoomsPage({ searchParams }: Props) {
  const range = parseRange((await searchParams).range);
  const result = await getRoomStats(range, subjectName);
  const header = (
    <PageHeader
      title="Rooms"
      description="Live rooms: rounds played, who plays and how practice rounds are set up. Rounds only admins were in are left out."
      right={<RangeSelect basePath="/admin/rooms" range={range} />}
    />
  );
  return (
    <>
      {header}
      {result.ok ? <RoomsStatsView s={result.data} range={range} /> : <StatsError error={result.error} />}
    </>
  );
}
