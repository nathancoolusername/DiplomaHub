import { getSignupSources } from "@/app/lib/admin-sources";
import { parseRange } from "@/app/lib/admin-stats";
import { Empty, PageHeader, Panel, RangeSelect, StatsError, percent } from "@/components/admin/ui";

type Props = { searchParams: Promise<{ range?: string }> };

// Admin → Sources: where new students came from, and which ones stay.
export default async function SourcesPage({ searchParams }: Props) {
  const range = parseRange((await searchParams).range);
  const result = await getSignupSources(range);
  return (
    <div className="flex flex-col gap-lg">
      <PageHeader
        title="Sources"
        description="Where new students came from, and whether they came back. To name a link yourself, add ?utm_source=tiktok (or any word) to it."
        right={<RangeSelect basePath="/admin/sources" range={range} />}
      />
      {!result.ok ? (
        <StatsError error={result.error} />
      ) : (
        <Panel title={`Accounts made in the last ${range} days`} description="Came back = opened the site again on another day within a week. Only accounts older than 8 days count for that.">
          {result.data.length === 0 ? (
            <Empty>No new accounts in this time.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-body-md text-on-surface">
                <thead>
                  <tr className="text-left text-label-md text-on-surface-variant border-b border-outline-variant">
                    <th className="py-sm pr-md font-semibold">Source</th>
                    <th className="py-sm px-sm font-semibold text-right">Accounts</th>
                    <th className="py-sm px-sm font-semibold text-right">Set up</th>
                    <th className="py-sm px-sm font-semibold text-right">Finished a set</th>
                    <th className="py-sm pl-sm font-semibold text-right">Came back</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {result.data.map((s) => (
                    <tr key={s.key} className="border-b border-outline-variant/60 last:border-0">
                      <td className="py-sm pr-md font-semibold">{s.label}</td>
                      <td className="py-sm px-sm text-right">{s.signups}</td>
                      <td className="py-sm px-sm text-right">{percent(s.setUp, s.signups)}</td>
                      <td className="py-sm px-sm text-right">{percent(s.finishedSet, s.signups)}</td>
                      <td className="py-sm pl-sm text-right">
                        {s.oldEnough > 0 ? (
                          <>
                            {percent(s.cameBack, s.oldEnough)}{" "}
                            <span className="text-label-md text-on-surface-variant">
                              ({s.cameBack} of {s.oldEnough})
                            </span>
                          </>
                        ) : (
                          <span className="text-on-surface-variant">Too early</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
      )}
    </div>
  );
}
