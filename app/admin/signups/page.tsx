import Link from "next/link";
import { getProSignupStats, parseRange } from "@/app/lib/admin-stats";
import { getCampaignJoined } from "@/lib/data/supabase/campaign";
import { getRefStats } from "@/lib/data/supabase/ref-events";
import { campaignEndLabel, currentTier, euros, nextTier } from "@/lib/campaign";
import { LineChart } from "@/components/admin/charts/LineChart";
import { NotifyWaitlist } from "@/components/admin/NotifyWaitlist";
import { CHART_1, Empty, PageHeader, Panel, RangeSelect, StatCard, StatGrid, StatsError } from "@/components/admin/ui";

type Props = { searchParams: Promise<{ range?: string }> };

const th = "px-md py-sm text-label-sm font-semibold text-on-surface-variant uppercase";
const STATUS: Record<string, string> = { card_saved: "Card saved", action_needed: "Needs approval", charged: "Paid", declined: "Declined", cancelled: "Cancelled" };

export default async function AdminSignupsPage({ searchParams }: Props) {
  const range = parseRange((await searchParams).range);
  const [result, joined, refs] = await Promise.all([getProSignupStats(range), getCampaignJoined().catch(() => 0), getRefStats().catch(() => null)]);
  const header = (
    <PageHeader
      title="Pro sign-ups"
      description={`Students who saved a card in the launch campaign (until ${campaignEndLabel}).`}
      right={
        <div className="flex flex-wrap items-center gap-sm">
          <NotifyWaitlist />
          <RangeSelect basePath="/admin/signups" range={range} />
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
  const s = result.data;
  const tier = currentTier(joined);
  const next = nextTier(joined);

  return (
    <>
      {header}
      <StatGrid>
        <StatCard accent label="Joined Pro" value={s.active} hint={`${s.new_1d} today · ${s.new_7d} this week`} />
        <StatCard label="Launch price now" value={`${euros(tier.price)}/mo`} hint={next ? `${next.at - joined} more until ${euros(next.price)}` : "Lowest price unlocked"} />
        <StatCard label="Monthly · until exams" value={`${s.monthly} · ${s.until_exams}`} />
        <StatCard label="Cancelled" value={s.cancelled} hint={s.action_needed ? `${s.action_needed} need to approve a payment` : s.charged ? `${s.charged} paid` : undefined} />
      </StatGrid>

      <Panel title="Sign-ups over time" description={`Last ${range} days`}>
        <LineChart series={[{ key: "signups", label: "Sign-ups", color: CHART_1, data: s.series }]} />
      </Panel>

      <Panel title="Students" description="Newest first.">
        {s.entries.length === 0 ? (
          <Empty>No sign-ups yet.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-outline-variant">
                  <th className={th}>Student</th>
                  <th className={th}>Plan</th>
                  <th className={th}>Status</th>
                  <th className={th}>Joined</th>
                </tr>
              </thead>
              <tbody>
                {s.entries.map((e) => (
                  <tr key={e.userId} className="border-b border-outline-variant last:border-b-0">
                    <td className="px-md py-sm">
                      <Link href={`/admin/pro?user=${e.userId}`} className="text-body-md font-semibold text-on-surface hover:text-primary">
                        {e.name}
                      </Link>
                      {e.email && <span className="block text-label-sm text-on-surface-variant break-all">{e.email}</span>}
                    </td>
                    <td className="px-md py-sm text-body-md text-on-surface-variant">{e.plan === "until_exams" ? "Until exams" : "Monthly"}</td>
                    <td className="px-md py-sm text-body-md text-on-surface-variant">{STATUS[e.status] ?? e.status}</td>
                    <td className="px-md py-sm text-body-md text-on-surface-variant whitespace-nowrap">{new Date(e.createdAt).toLocaleDateString("en-GB")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Where they came from" description="Links tagged ?ref=… : first visit per browser, and Pro sign-ups made within 30 days of it. All time.">
        {refs === null ? (
          <Empty>Run migration 20270109120000_pro_ref_events.sql to start counting.</Empty>
        ) : refs.length === 0 ? (
          <Empty>No tagged visits yet. Share links like /pro?ref=groupchat to see them here.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-outline-variant">
                  <th className={th}>Ref</th>
                  <th className={`${th} text-right`}>Visits</th>
                  <th className={`${th} text-right`}>Sign-ups</th>
                  <th className={`${th} text-right`}>Rate</th>
                </tr>
              </thead>
              <tbody>
                {refs.map((r) => (
                  <tr key={r.ref} className="border-b border-outline-variant last:border-0">
                    <td className="px-md py-sm font-mono text-label-md text-on-surface">{r.ref}</td>
                    <td className="px-md py-sm text-right tabular-nums">{r.visits}</td>
                    <td className="px-md py-sm text-right tabular-nums font-semibold">{r.signups}</td>
                    <td className="px-md py-sm text-right tabular-nums text-on-surface-variant">{r.visits ? `${Math.round((r.signups / r.visits) * 100)}%` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <p className="text-label-md text-on-surface-variant">
        The old waitlist (emails, CSV download) is still at{" "}
        <Link href="/admin/waitlist" className="font-semibold text-primary hover:underline">
          Admin → Waitlist
        </Link>
        .
      </p>
    </>
  );
}
