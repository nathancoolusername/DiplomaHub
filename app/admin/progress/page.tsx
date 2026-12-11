import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { getProgressStats, type ProgressMetric } from "@/app/lib/admin-progress";
import { parseRange } from "@/app/lib/admin-stats";
import { LineChart } from "@/components/admin/charts/LineChart";
import { CHART_1, CHART_2, CHART_3, PageHeader, Panel, RangeSelect, StatsError } from "@/components/admin/ui";

type Props = { searchParams: Promise<{ range?: string }> };

const COLORS = [CHART_1, CHART_3, CHART_2];

// Admin → Progress: how each part of the site is going, this week against
// last week, with an 8-week trend line per metric.

/** Change on last week, or null when there's nothing to compare with. */
function change(m: ProgressMetric): { diff: number; pct: number | null } | null {
  const [prev, cur] = m.weeks.slice(-2);
  if (prev === undefined || cur === undefined) return null;
  const diff = cur - prev;
  return { diff, pct: m.percent || prev === 0 ? null : Math.round((diff / prev) * 100) };
}

/** Moves smaller than this (or 2 units) count as "about the same". */
const FLAT_PCT = 5;
function trend(m: ProgressMetric): "up" | "down" | "flat" {
  const c = change(m);
  if (!c || c.diff === 0) return "flat";
  if (m.percent ? Math.abs(c.diff) < 3 : Math.abs(c.diff) < 2 || (c.pct !== null && Math.abs(c.pct) < FLAT_PCT)) return "flat";
  return c.diff > 0 ? "up" : "down";
}

function Sparkline({ values, tone }: { values: number[]; tone: "up" | "down" | "flat" }) {
  const w = 120;
  const h = 32;
  const max = Math.max(1, ...values);
  const step = values.length > 1 ? w / (values.length - 1) : 0;
  const pts = values.map((v, i) => [i * step, h - 2 - (v / max) * (h - 4)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const color = tone === "up" ? "var(--color-primary)" : tone === "down" ? "var(--color-error)" : "var(--color-on-surface-variant)";
  const last = pts.at(-1);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true" className="overflow-visible">
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={color} opacity={0.08} />
      <path d={line} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {last && <circle cx={last[0]} cy={last[1]} r={3} fill={color} />}
    </svg>
  );
}

function MetricCard({ m }: { m: ProgressMetric }) {
  const cur = m.weeks.at(-1) ?? 0;
  const prev = m.weeks.at(-2);
  const c = change(m);
  const t = trend(m);
  const fmt = (n: number) => (m.percent ? `${n}%` : n.toLocaleString());
  const Arrow = t === "up" ? ArrowUpRight : t === "down" ? ArrowDownRight : ArrowRight;
  const tone = t === "up" ? "text-primary" : t === "down" ? "text-error" : "text-on-surface-variant";
  const changeText = !c
    ? "No earlier week"
    : t === "flat"
      ? "About the same"
      : m.percent
        ? `${c.diff > 0 ? "+" : ""}${c.diff} points`
        : c.pct === null
          ? `+${c.diff.toLocaleString()} (from none)`
          : `${c.pct > 0 ? "+" : ""}${c.pct}%`;

  return (
    <Link
      href={m.href}
      className={`flex flex-col gap-sm rounded-2xl border border-outline-variant bg-surface-container-lowest p-md hover:border-primary transition-colors ${m.missing ? "opacity-50" : ""}`}
    >
      <p className="text-label-md font-semibold text-on-surface-variant">{m.label}</p>
      <div className="flex items-end justify-between gap-sm">
        <p className="font-serif font-bold text-display-lg leading-none tabular-nums text-on-surface">{m.missing ? "–" : fmt(cur)}</p>
        {!m.missing && <Sparkline values={m.weeks} tone={t} />}
      </div>
      {m.missing ? (
        <p className="text-label-sm text-on-surface-variant">Table not there yet</p>
      ) : (
        <p className="flex flex-wrap items-center gap-x-sm text-label-md">
          <span className={`inline-flex items-center gap-px font-semibold ${tone}`}>
            <Arrow size={14} aria-hidden="true" />
            {changeText}
          </span>
          {prev !== undefined && <span className="text-on-surface-variant">last week {fmt(prev)}</span>}
        </p>
      )}
    </Link>
  );
}

export default async function AdminProgressPage({ searchParams }: Props) {
  const range = parseRange((await searchParams).range);
  const result = await getProgressStats(range);
  const header = (
    <PageHeader
      title="Progress"
      description="How things are going: day by day over the range you pick, and the last 7 days against the 7 before. Admins and Deadline guests are left out of student counts."
      right={<RangeSelect basePath="/admin/progress" range={range} />}
    />
  );
  if (!result.ok) return (<>{header}<StatsError error={result.error} /></>);

  const all = result.data.sections.flatMap((s) => s.metrics).filter((m) => !m.missing);
  const up = all.filter((m) => trend(m) === "up");
  const down = all.filter((m) => trend(m) === "down");
  const names = (list: ProgressMetric[]) => list.map((m) => m.label.toLowerCase()).join(", ");

  return (
    <>
      {header}

      <div className="grid gap-md xl:grid-cols-2">
        {result.data.charts.map((c) => (
          <Panel key={c.key} title={c.title} description={`${c.description} Last ${range} days.`}>
            <LineChart series={c.series.map((s, i) => ({ ...s, color: COLORS[i % COLORS.length] }))} />
            <Link href={c.href} className="self-start text-label-md font-semibold text-primary hover:underline">
              Details
            </Link>
          </Panel>
        ))}
      </div>

      <h3 className="font-serif font-bold text-headline-md text-on-surface pt-md">This week against last week</h3>
      <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-lg flex flex-col gap-xs">
        <p className="text-body-lg font-semibold text-on-surface">
          The last 7 days: {up.length} up, {down.length} down, {all.length - up.length - down.length} about the same
        </p>
        {up.length > 0 && (
          <p className="text-body-md text-on-surface">
            <span className="font-semibold text-primary">Growing:</span> {names(up)}.
          </p>
        )}
        {down.length > 0 && (
          <p className="text-body-md text-on-surface">
            <span className="font-semibold text-error">Slipping:</span> {names(down)}.
          </p>
        )}
      </section>
      {result.data.sections.map((s) => (
        <section key={s.title} className="flex flex-col gap-sm">
          <h4 className="text-label-md font-semibold uppercase tracking-wide text-on-surface-variant">{s.title}</h4>
          <div className="grid gap-md sm:grid-cols-2 xl:grid-cols-4">
            {s.metrics.map((m) => (
              <MetricCard key={m.key} m={m} />
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
