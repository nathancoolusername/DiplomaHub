import Link from "next/link";
import { getMypAdminStats } from "@/app/lib/admin-myp";
import { BarChart } from "@/components/admin/charts/BarChart";
import { CHART_1, CHART_2, Empty, PageHeader, Panel, StatCard, StatGrid, StatsError, percent } from "@/components/admin/ui";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default async function AdminMypPage() {
  const result = await getMypAdminStats();
  const header = (
    <PageHeader
      title="MYP"
      description="MYP students, whether they come back, what they asked for, and the MYP resources."
      right={
        <div className="flex flex-wrap gap-md text-label-lg font-semibold">
          <Link href="/myp" className="text-primary hover:underline">
            Student page →
          </Link>
          <Link href="/myp?view=landing" className="text-primary hover:underline">
            Landing page →
          </Link>
        </div>
      }
    />
  );
  if (!result.ok) {
    return (
      <>
        {header}
        <StatsError error={result.error} />
      </>
    );
  }
  const m = result.data;
  const interest = m.interest;

  return (
    <>
      {header}
      <StatGrid>
        <StatCard accent label="MYP students" value={m.students} hint={`${m.new7.toLocaleString()} new this week · ${m.new30.toLocaleString()} this month`} />
        <StatCard label="Active, 7 days" value={m.active7} hint={`${m.active30.toLocaleString()} in 30 days (${percent(m.active30, m.students)})`} />
        <StatCard label="Through an ambassador" value={m.viaAmbassador} hint={`${percent(m.viaAmbassador, m.students)} of MYP students`} />
        <StatCard label="Pro" value={m.pro} hint={`${m.ppDeadlines.toLocaleString()} set a Personal Project date`} />
      </StatGrid>
      <p className="text-label-md text-on-surface-variant">
        {m.preIb.toLocaleString()} students say Pre-IB: some may be MYP. They can switch on /myp (&ldquo;I&apos;m in the MYP&rdquo;).
      </p>

      <div className="grid lg:grid-cols-2 gap-md">
        <Panel title="What they asked for" description="The MYP wishlist on /myp and the Hub">
          {!interest.ok ? (
            <StatsError error={interest.error} />
          ) : interest.data.responses ? (
            <div className="flex flex-col gap-md">
              <p className="text-label-md text-on-surface-variant">
                {interest.data.responses.toLocaleString()} wishlists ({percent(interest.data.responses, m.students)} of MYP students)
              </p>
              <BarChart color={CHART_2} data={interest.data.byWant.map((r) => ({ label: r.label, value: r.count }))} />
              {interest.data.notes.length > 0 && (
                <ul className="flex flex-col gap-xs text-body-md text-on-surface">
                  {interest.data.notes.map((n, i) => (
                    <li key={i} className="border-l-2 border-outline-variant pl-sm">
                      {n.note}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <Empty>No wishlists yet.</Empty>
          )}
        </Panel>
        <Panel
          title="MYP resources"
          description={`${m.resources.total.toLocaleString()} live · ${m.resources.pending.toLocaleString()} waiting or hidden · ${m.resources.downloads.toLocaleString()} downloads · ${m.resources.likes.toLocaleString()} likes`}
        >
          {m.resources.total ? (
            <BarChart color={CHART_1} data={m.resources.bySubject.map((r) => ({ label: r.label, value: r.count }))} />
          ) : (
            <Empty>No MYP resources yet. They show up here when someone shares one with an MYP subject.</Empty>
          )}
        </Panel>
      </div>

      <Panel title="MYP students" description="Newest first (up to 200)">
        {m.list.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-body-md">
              <thead>
                <tr className="text-left text-label-md text-on-surface-variant">
                  <th className="py-xs pr-md font-semibold">Name</th>
                  <th className="py-xs pr-md font-semibold">Joined</th>
                  <th className="py-xs pr-md font-semibold">Last active</th>
                  <th className="py-xs pr-md font-semibold">PP due</th>
                  <th className="py-xs font-semibold">Notes</th>
                </tr>
              </thead>
              <tbody>
                {m.list.map((s) => (
                  <tr key={s.id} className="border-t border-outline-variant">
                    <td className="py-xs pr-md">
                      <Link href={`/admin/activity?range=30&u=${s.id}`} className="font-semibold text-on-surface hover:text-primary">
                        {s.name}
                      </Link>
                    </td>
                    <td className="py-xs pr-md tabular-nums">{day(s.joinedAt)}</td>
                    <td className="py-xs pr-md tabular-nums">{s.lastActive ? day(s.lastActive) : "–"}</td>
                    <td className="py-xs pr-md tabular-nums">{s.ppDeadline ? day(s.ppDeadline) : "–"}</td>
                    <td className="py-xs text-on-surface-variant">{[s.isPro && "Pro", s.viaAmbassador && "ambassador code"].filter(Boolean).join(" · ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty>No MYP students yet.</Empty>
        )}
      </Panel>
    </>
  );
}
