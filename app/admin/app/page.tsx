import Link from "next/link";
import { getAppStats, parseRange } from "@/app/lib/admin-stats";
import { BarChart } from "@/components/admin/charts/BarChart";
import { LineChart } from "@/components/admin/charts/LineChart";
import { CHART_1, CHART_2, Empty, PageHeader, Panel, RangeSelect, StatCard, StatGrid, StatsError } from "@/components/admin/ui";

type Props = { searchParams: Promise<{ range?: string }> };

const PLATFORM: Record<string, string> = { iphone: "iPhone", ipad: "iPad", android: "Android", mac: "Mac", windows: "Windows", chromebook: "Chromebook", linux: "Linux", other: "Other" };
const SENT: Record<string, string> = { deadlines: "Deadline digest", streak: "Streak nudge", activity: "Likes and comments", news: "News" };

export default async function AdminAppPage({ searchParams }: Props) {
  const range = parseRange((await searchParams).range);
  const result = await getAppStats(range);
  const header = (
    <PageHeader
      title="App"
      description="The installed app (home screen, Dock, Start menu) and reminders. Opens are counted once per device a day, from 14 December 2026."
      right={<RangeSelect basePath="/admin/app" range={range} />}
    />
  );
  if (!result.ok) {
    return (
      <>
        {header}
        <StatsError error={/admin_app_stats|schema cache|does not exist/.test(result.error) ? "Run migration 20270124120000_push_reminders.sql first." : result.error} />
      </>
    );
  }
  const s = result.data;
  const sentWeek = s.sent.reduce((n, x) => n + x.week, 0);

  return (
    <>
      {header}
      <StatGrid>
        <StatCard accent label="Using the app today" value={s.devices_today} hint={`${s.people_today} signed in`} />
        <StatCard label="This week" value={s.devices_7d} hint={`${s.people_7d} signed in`} />
        <StatCard label="Last 30 days" value={s.devices_30d} hint={`${s.people_30d} signed in · ${s.devices_ever} devices ever`} />
        <StatCard label="Reminders on" value={s.reminder_people} hint={`${s.reminder_devices} device${s.reminder_devices === 1 ? "" : "s"} · ${sentWeek} sent this week`} />
      </StatGrid>

      <Panel title="Devices opening the app" description={`Each day, last ${range} days`}>
        <LineChart series={[{ key: "opens", label: "Devices", color: CHART_1, data: s.series }]} />
      </Panel>

      <div className="grid gap-lg lg:grid-cols-2">
        <Panel title="Which devices" description={`Last ${range} days`}>
          {s.platforms.length === 0 ? (
            <Empty>Nobody has opened the installed app yet.</Empty>
          ) : (
            <BarChart color={CHART_2} data={s.platforms.map((p) => ({ label: PLATFORM[p.label] ?? p.label, value: p.count }))} />
          )}
        </Panel>

        <Panel title="Reminders sent" description="One per student a day at most, for each kind.">
          {s.sent.length === 0 ? (
            <Empty>None sent yet.</Empty>
          ) : (
            <table className="w-full text-body-md">
              <thead>
                <tr className="text-left text-label-sm text-on-surface-variant">
                  <th className="py-xs font-semibold">Kind</th>
                  <th className="py-xs font-semibold text-right">Today</th>
                  <th className="py-xs font-semibold text-right">7 days</th>
                  <th className="py-xs font-semibold text-right">{range} days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {s.sent.map((x) => (
                  <tr key={x.label}>
                    <td className="py-xs">{SENT[x.label] ?? x.label}</td>
                    <td className="py-xs text-right tabular-nums">{x.today}</td>
                    <td className="py-xs text-right tabular-nums">{x.week}</td>
                    <td className="py-xs text-right tabular-nums">{x.range}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="mt-md text-label-md text-on-surface-variant">
            Switched off by students: deadline digest {s.reminders_off.deadlines}, streak nudge {s.reminders_off.streak}
            {s.reminders_off.messages !== undefined && (
              <>
                , messages {s.reminders_off.messages}, likes and comments {s.reminders_off.activity}, news {s.reminders_off.news}
              </>
            )}
            . Messages aren&apos;t counted as sent here.{" "}
            <Link href="/reminders" className="font-semibold text-primary hover:underline">
              Your own reminders
            </Link>
          </p>
        </Panel>
      </div>
    </>
  );
}
