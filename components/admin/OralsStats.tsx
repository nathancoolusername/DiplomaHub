import type { OralAdminStats } from "@/app/lib/admin-orals";
import { formatDollars } from "@/lib/bro/pricing";
import { BRO_VOICE_MINUTES, ORAL_CAPS, PRO_PHOTO_MARKS_PER_MONTH, PRO_TYPED_MARKS_PER_MONTH } from "@/lib/plans";
import { BarChart } from "@/components/admin/charts/BarChart";
import { LineChart } from "@/components/admin/charts/LineChart";
import { CHART_1, CHART_2, Empty, Panel, StatCard, StatGrid, percent } from "@/components/admin/ui";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`;

/** The numbers on Admin → Orals & voice (preview: /dev/oral?view=admin). */
export function OralsStats({ stats: { orals: o, photos: p, voice: v, costMonth, series }, range }: { stats: OralAdminStats; range: number }) {
  const { pro } = ORAL_CAPS;
  return (
    <>
      <StatGrid>
        <StatCard accent label={`Full orals (${range} days)`} value={o.full} hint={`${percent(o.done, o.full)} finished · Pro gets ${pro.full} a month`} />
        <StatCard label="Warm-ups" value={o.warmups} hint={`${o.students.toLocaleString()} students across both`} />
        <StatCard label="Orals cost" value={formatDollars(o.cost)} hint={`${formatDollars(o.perFull)} a full oral · ${formatDollars(o.perWarmup)} a warm-up`} />
        <StatCard label="Failed or stuck" value={o.failed + o.stuck} hint={`${o.failed} failed · ${o.stuck} over an hour in marking`} />
      </StatGrid>
      <StatGrid>
        <StatCard label="Sets marked by Bro" value={p.sets} hint={`${p.pages.toLocaleString()} pages · ${p.students.toLocaleString()} students · Pro gets ${PRO_PHOTO_MARKS_PER_MONTH} from photos and ${PRO_TYPED_MARKS_PER_MONTH} typed a month`} />
        <StatCard label="Photo marking cost" value={formatDollars(p.cost)} hint={`${formatDollars(p.perSet)} a set · ${p.failed} refunded, ${p.stuck} never finished`} />
        <StatCard label="Minutes talking to Bro" value={Math.round(v.minutes)} hint={`${v.calls.toLocaleString()} calls · ${v.students.toLocaleString()} students · Pro gets ${BRO_VOICE_MINUTES} a month`} />
        <StatCard label="Voice cost" value={formatDollars(v.cost)} hint={`${formatDollars(v.perMinute)} a minute for the sound. His thinking is counted under Bro.`} />
      </StatGrid>
      <StatGrid>
        <StatCard label="All three this month" value={formatDollars(costMonth)} hint="Since the 1st (UTC), not counting Bro's thinking in calls" />
        <StatCard label="Average talk" value={clock(o.talkSeconds)} hint="In a full oral, before the questions" />
      </StatGrid>

      <Panel title="Orals per day" description="Full orals and warm-ups started (UTC days).">
        <LineChart
          series={[
            { key: "full", label: "Full orals", color: CHART_1, data: series.full },
            { key: "warmups", label: "Warm-ups", color: CHART_2, data: series.warmups },
          ]}
        />
      </Panel>
      <div className="grid gap-lg lg:grid-cols-2">
        <Panel title="Photos and calls per day" description="Sets marked from photos, and calls with Bro.">
          <LineChart
            series={[
              { key: "photos", label: "Photo markings", color: CHART_1, data: series.photos },
              { key: "calls", label: "Calls with Bro", color: CHART_2, data: series.calls },
            ]}
          />
        </Panel>
        <Panel title="Languages" description="Orals and warm-ups, by language and course.">
          {o.byLanguage.length ? <BarChart color={CHART_1} data={o.byLanguage} /> : <Empty>No orals yet.</Empty>}
        </Panel>
      </div>
    </>
  );
}
