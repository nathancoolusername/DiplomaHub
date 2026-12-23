import Link from "next/link";
import { getProSignupStats, parseRange } from "@/app/lib/admin-stats";
import { getCampaignJoined } from "@/lib/data/supabase/campaign";
import { getWarmupFunnel } from "@/lib/data/supabase/orals";
import { getProFunnel, getRefStats, type ProFunnel } from "@/lib/data/supabase/ref-events";
import { LIST_PRICE, campaignEndLabel, campaignOpen, currentTier, euros, nextTier } from "@/lib/campaign";
import { LineChart } from "@/components/admin/charts/LineChart";
import { NotifyWaitlist } from "@/components/admin/NotifyWaitlist";
import { CHART_1, Empty, PageHeader, Panel, RangeSelect, StatCard, StatGrid, StatsError } from "@/components/admin/ui";

type Props = { searchParams: Promise<{ range?: string }> };

const th = "px-md py-sm text-label-sm font-semibold text-on-surface-variant uppercase";
const STATUS: Record<string, string> = { card_saved: "Card saved", action_needed: "Needs approval", charged: "Paid", declined: "Declined", cancelled: "Cancelled" };

const FUNNEL: [keyof ProFunnel, string][] = [
  ["plansView", "Saw the plans"],
  ["untilExams", "Tapped “Until your exams”"],
  ["monthly", "Tapped “Monthly”"],
  ["parentClick", "Tapped “Ask a parent to pay”"],
  ["parentOpen", "Parent opened the link"],
  ["signups", "Joined"],
];

const WARMUPS: ["started" | "finished" | "joined", string][] = [
  ["started", "Oral warm-ups started"],
  ["finished", "Oral warm-ups finished"],
  ["joined", "Joined after a warm-up"],
];

export default async function AdminSignupsPage({ searchParams }: Props) {
  const range = parseRange((await searchParams).range);
  const [result, joined, refs, week, month, warmWeek, warmMonth] = await Promise.all([
    getProSignupStats(range),
    getCampaignJoined().catch(() => 0),
    getRefStats().catch(() => null),
    getProFunnel(7),
    getProFunnel(30),
    getWarmupFunnel(7).catch(() => null),
    getWarmupFunnel(30).catch(() => null),
  ]);
  const header = (
    <PageHeader
      title="Pro sign-ups"
      description={campaignOpen() ? `Students who saved a card in the launch campaign (until ${campaignEndLabel}).` : `The launch campaign (until ${campaignEndLabel}) and everyone who has joined and paid since.`}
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
        <StatCard label={campaignOpen() ? "Launch price now" : "Price now"} value={`${euros(campaignOpen() ? tier.price : LIST_PRICE)}/mo`} hint={!campaignOpen() ? "The launch campaign is over" : next ? `${next.at - joined} more until ${euros(next.price)}` : "Lowest price unlocked"} />
        <StatCard label="Monthly · until exams" value={`${s.monthly} · ${s.until_exams}`} />
        <StatCard label="Cancelled" value={s.cancelled} hint={s.action_needed ? `${s.action_needed} need to approve a payment` : s.charged ? `${s.charged} paid` : undefined} />
      </StatGrid>

      <Panel title="Sign-ups over time" description={`Last ${range} days`}>
        <LineChart series={[{ key: "signups", label: "Sign-ups", color: CHART_1, data: s.series }]} />
      </Panel>

      <Panel title="On the way to joining" description="Anonymous counts from /pro. Views and opened links count once per visit; taps count every time.">
        {!week || !month ? (
          <Empty>Run migration 20270206120000_pro_funnel_events.sql to start counting.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-outline-variant">
                  <th className={th}>Step</th>
                  <th className={`${th} text-right`}>7 days</th>
                  <th className={`${th} text-right`}>30 days</th>
                </tr>
              </thead>
              <tbody>
                {FUNNEL.map(([key, label]) => (
                  <tr key={key} className="border-b border-outline-variant last:border-0">
                    <td className="px-md py-sm text-body-md text-on-surface">{label}</td>
                    <td className="px-md py-sm text-right tabular-nums">{week[key]}</td>
                    <td className="px-md py-sm text-right tabular-nums">{month[key]}</td>
                  </tr>
                ))}
                {warmWeek && warmMonth &&
                  WARMUPS.map(([key, label]) => (
                    <tr key={key} className="border-b border-outline-variant last:border-0">
                      <td className="px-md py-sm text-body-md text-on-surface">{label}</td>
                      <td className="px-md py-sm text-right tabular-nums">{warmWeek[key]}</td>
                      <td className="px-md py-sm text-right tabular-nums">{warmMonth[key]}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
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
