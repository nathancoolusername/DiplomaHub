import { getHubStats, parseRange } from "@/app/lib/admin-stats";
import { getDeskNoteStats, type DeskNoteStats } from "@/app/lib/admin-desk-notes";
import { subjectById } from "@/lib/catalog";
import { LineChart } from "@/components/admin/charts/LineChart";
import { BarChart } from "@/components/admin/charts/BarChart";
import { CHART_1, CHART_2, CHART_3, Empty, PageHeader, Panel, RangeSelect, StatCard, StatGrid, StatsError, percent } from "@/components/admin/ui";

type Props = { searchParams: Promise<{ range?: string }> };

const KIND_LABELS: Record<string, string> = { deadline: "Deadline", test: "Test", mock: "Mock", study: "Study", "(none)": "No kind (older items)" };
const TYPE_LABELS: Record<string, string> = {
  ib_component: "IB assessment",
  task: "Personal task",
  study_block: "Study block",
  university: "University deadline",
};
// Catalog names ("english_b" → "English B"); students' own subjects arrive as one "custom:" row.
const subjectLabel = (id: string) => (id === "custom:" ? "Own subjects" : (subjectById(id)?.name ?? id));

const relabel = (rows: { label: string; count: number }[], map: Record<string, string>) => rows.map((r) => ({ label: map[r.label] ?? r.label, value: r.count }));

export default async function AdminHubPage({ searchParams }: Props) {
  const range = parseRange((await searchParams).range);
  const [result, notes] = await Promise.all([getHubStats(range), getDeskNoteStats(range)]);
  const header = <PageHeader title="Hub" description="Who set up the Hub and how they use it, plus desk notes (sticky notes) at the bottom." right={<RangeSelect basePath="/admin/hub" range={range} />} />;
  if (!result.ok) {
    return (
      <>
        {header}
        <StatsError error={result.error} />
      </>
    );
  }
  const h = result.data;

  return (
    <>
      {header}
      <StatGrid>
        <StatCard accent label="Hub set up" value={h.onboarded} hint={`${percent(h.onboarded, h.total_users)} of ${h.total_users.toLocaleString()} users`} />
        <StatCard label="Added an item" value={h.users_with_items} hint={`${percent(h.users_with_items, h.onboarded)} of those set up`} />
        <StatCard label="Returning Hub users" value={h.returning_users} hint="Hub activity on 2+ different days" />
        <StatCard label="Items in total" value={h.total_items} hint={`${h.items_window.toLocaleString()} in the last ${range} days`} />
      </StatGrid>
      <StatGrid>
        <StatCard label="With a Home countdown" value={h.with_timer} />
        <StatCard label="Opening a practice set" value={h.with_practice_set} hint="Scheduled from Practice" />
        <StatCard label="Imported (calendar)" value={h.imported} />
        <StatCard label="Study sessions logged" value={h.study_sessions} />
      </StatGrid>

      <Panel title="Hub over time" description={`New Hub setups and items added, last ${range} days`}>
        <LineChart
          series={[
            { key: "setups", label: "Hub setups", color: CHART_1, data: h.series.map((d) => ({ date: d.date, count: d.setups })) },
            { key: "items", label: "Items added", color: CHART_3, data: h.series.map((d) => ({ date: d.date, count: d.items })) },
          ]}
        />
      </Panel>

      <div className="grid lg:grid-cols-2 gap-md">
        <Panel title="Items by type">{h.by_type.length ? <BarChart color={CHART_2} data={relabel(h.by_type, TYPE_LABELS)} /> : <Empty>No items yet.</Empty>}</Panel>
        <Panel title="Items by kind" description="What students say each item is">
          {h.by_kind.length ? <BarChart color={CHART_1} data={relabel(h.by_kind, KIND_LABELS)} /> : <Empty>No items yet.</Empty>}
        </Panel>
        <Panel title="Subjects picked" description="Students taking each subject, from the Hub or Practice (TOK, EE and CAS left out: everyone has them)">
          {(() => {
            // Before migration 27 the list still has the always-on core and one row per own subject.
            const rows = new Map<string, number>();
            for (const s of h.top_subjects) {
              if (["tok", "ee", "cas", "general"].includes(s.label)) continue;
              const label = subjectLabel(s.label.startsWith("custom:") ? "custom:" : s.label);
              rows.set(label, (rows.get(label) ?? 0) + s.count);
            }
            const data = [...rows].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value);
            return data.length ? <BarChart color={CHART_3} data={data} /> : <Empty>No subjects yet.</Empty>;
          })()}
        </Panel>
        <Panel title="Exam sessions" description="Which session students are sitting">
          {h.exam_sessions.length ? <BarChart color={CHART_2} data={relabel(h.exam_sessions, {})} /> : <Empty>Nobody has picked one yet.</Empty>}
        </Panel>
      </div>

      {notes.ok ? <DeskNotesSection n={notes.data} range={range} /> : <StatsError error={`Desk notes: ${notes.error}`} />}
    </>
  );
}

/** Sticky notes on Home, Hub and Practice: counts only, never what a note says. */
function DeskNotesSection({ n, range }: { n: DeskNoteStats; range: number }) {
  return (
    <>
      <h2 id="desk-notes" className="text-title-lg font-semibold text-on-surface mt-md">
        Desk notes
      </h2>
      <p className="text-body-md text-on-surface-variant -mt-sm">
        Sticky notes on Home, the Hub and Practice. Counts only: students are told nobody else sees their notes. Peeled-off notes are deleted, so these are the notes on desks now.
      </p>
      <StatGrid>
        <StatCard accent label="Students with notes" value={n.students} hint={`${n.studentsInRange.toLocaleString()} made one in the last ${range} days`} />
        <StatCard label="Notes on desks" value={n.notes} hint={n.students ? `${(n.notes / n.students).toFixed(1)} per student` : undefined} />
        <StatCard label="Pinned on a page" value={n.pinned} hint={`${n.studentsPinning.toLocaleString()} students dragged one out of the box`} />
        <StatCard label="Saw the news card" value={n.sawNews} hint="Closed it or followed it" />
      </StatGrid>
      <StatGrid>
        <StatCard label={`Made in the last ${range} days`} value={n.madeInRange} hint="Still on a desk" />
        <StatCard label="From a practice question" value={n.fromPractice} hint={percent(n.fromPractice, n.notes) + " of notes"} />
        <StatCard label="Left by Bro" value={n.fromBro} hint={`for ${n.studentsWithBroNote.toLocaleString()} students`} />
        <StatCard label="Rewritten after" value={n.rewritten} hint="Edited at least a minute after it was made" />
      </StatGrid>
      <Panel title="Notes made per day" description={`Students' own notes and Bro's, last ${range} days (only notes still on a desk)`}>
        <LineChart
          series={[
            { key: "own", label: "By students", color: CHART_1, data: n.series.map((d) => ({ date: d.date, count: d.own })) },
            { key: "bro", label: "By Bro", color: CHART_3, data: n.series.map((d) => ({ date: d.date, count: d.bro })) },
          ]}
        />
      </Panel>
      <div className="grid lg:grid-cols-3 gap-md">
        <Panel title="Where notes are">{n.byPage.length ? <BarChart color={CHART_1} data={n.byPage.map((p) => ({ label: p.label, value: p.count }))} /> : <Empty>No notes yet.</Empty>}</Panel>
        <Panel title="Notes per student">{n.students ? <BarChart color={CHART_2} data={n.perStudent.map((p) => ({ label: p.label, value: p.count }))} /> : <Empty>No notes yet.</Empty>}</Panel>
        <Panel title="Colours">{n.byColour.length ? <BarChart color={CHART_3} data={n.byColour.map((p) => ({ label: p.label, value: p.count }))} /> : <Empty>No notes yet.</Empty>}</Panel>
      </div>
    </>
  );
}
