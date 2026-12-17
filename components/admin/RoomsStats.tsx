import { ROOM_KIND_LABEL, type RoomStats } from "@/app/lib/admin-rooms";
import { subjectById } from "@/lib/catalog";
import { LineChart } from "@/components/admin/charts/LineChart";
import { BarChart } from "@/components/admin/charts/BarChart";
import { CHART_1, CHART_2, CHART_3, Empty, Panel, StatCard, StatGrid, percent } from "@/components/admin/ui";

export const subjectName = (id: string) => { const x = subjectById(id); return x?.shortName || x?.name || id; };
const PHASE: Record<string, string> = { lobby: "In the lobby", question: "Playing", answer: "Playing", results: "Results" };
const END: Record<string, string> = { finished: "Finished", stopped: "Stopped by host", abandoned: "Left empty", running: "Still going" };
const th = "py-xs pr-md text-left text-label-sm font-semibold text-on-surface-variant whitespace-nowrap";
const td = "py-xs pr-md align-top";
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Dublin" });

/** Admin → Rooms, below the header (app/admin/rooms/page.tsx). */
export function RoomsStatsView({ s, range }: { s: RoomStats; range: number }) {
  const ended = s.finished + s.stopped + s.abandoned;

  return (
    <>
      <StatGrid>
        <StatCard accent label="Rounds played" value={s.rounds} hint={`${s.roundsAllTime.toLocaleString()} ever · in ${s.rooms.toLocaleString()} room${s.rooms === 1 ? "" : "s"}`} />
        <StatCard label="People who played" value={s.people} hint={`${s.returning.toLocaleString()} have played on 2+ days (all time)`} />
        <StatCard label="Players per round" value={s.avgPlayers ?? "–"} hint={`Biggest: ${s.biggest}`} />
        <StatCard label="Hosts" value={s.hosts} hint={`${percent(s.squadShare, s.rounds)} of rounds in a squad room`} />
      </StatGrid>
      <StatGrid>
        <StatCard label="Finished" value={s.finished} hint={ended ? `${percent(s.finished, ended)} of rounds that ended` : undefined} />
        <StatCard label="Stopped by the host" value={s.stopped} hint={s.running ? `${s.running} still going` : undefined} />
        <StatCard label="Left empty" value={s.abandoned} hint="Everyone left before the end" />
        <StatCard label="Minutes per round" value={s.avgMinutes ?? "–"} hint="Finished rounds, start to end" />
      </StatGrid>
      {s.adminRoundsLeftOut > 0 && (
        <p className="text-label-md text-on-surface-variant -mt-sm">
          {s.adminRoundsLeftOut.toLocaleString()} round{s.adminRoundsLeftOut === 1 ? "" : "s"} with only admins in, in the last {range} days, left out. Admins never count as players.
        </p>
      )}

      <Panel title="Open now" description="Rooms are cleared a day after they go quiet. “Here” means seen in the last 2 minutes.">
        {s.open.length === 0 ? (
          <Empty>No rooms open.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-body-md">
              <thead>
                <tr>
                  <th className={th}>Code</th>
                  <th className={th}>Host</th>
                  <th className={th}>Doing</th>
                  <th className={`${th} text-right`}>Here</th>
                  <th className={`${th} text-right`}>In the room</th>
                  <th className={th}>Opened</th>
                </tr>
              </thead>
              <tbody>
                {s.open.map((r) => (
                  <tr key={r.code} className="border-t border-outline-variant">
                    <td className={`${td} font-mono font-semibold`}>{r.code}</td>
                    <td className={td}>
                      {r.host}
                      {r.inSquad && <span className="text-on-surface-variant"> · squad</span>}
                    </td>
                    <td className={td}>{r.phase === "lobby" ? PHASE.lobby : `${PHASE[r.phase] ?? r.phase}${r.activity ? ` · ${r.activity}` : ""}`}</td>
                    <td className={`${td} text-right tabular-nums`}>{r.here}</td>
                    <td className={`${td} text-right tabular-nums`}>{r.joined}</td>
                    <td className={`${td} whitespace-nowrap`}>{when(r.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel title="Rounds over time" description={`Rounds started and different people playing each day, last ${range} days`}>
        <LineChart
          series={[
            { key: "rounds", label: "Rounds", color: CHART_1, data: s.series.map((d) => ({ date: d.date, count: d.rounds })) },
            { key: "people", label: "People", color: CHART_3, data: s.series.map((d) => ({ date: d.date, count: d.people })) },
          ]}
        />
      </Panel>

      <div className="grid lg:grid-cols-2 gap-md">
        <Panel title="What rooms play">
          {s.byKind.length ? <BarChart color={CHART_1} data={s.byKind.map((r) => ({ label: r.label, value: r.count }))} /> : <Empty>No rounds yet.</Empty>}
        </Panel>
        <Panel title="Players per round" description="Rounds where someone got a result">
          {s.playersPerRound.some((b) => b.count) ? <BarChart color={CHART_2} data={s.playersPerRound.map((r) => ({ label: r.label, value: r.count }))} /> : <Empty>No rounds yet.</Empty>}
        </Panel>
        <Panel title="Practice rounds by subject" description="Multiple choice and swap and mark together">
          {s.bySubject.length ? <BarChart color={CHART_3} data={s.bySubject.map((r) => ({ label: r.label, value: r.count }))} /> : <Empty>No practice rounds yet.</Empty>}
        </Panel>
        <Panel title="How practice rounds are set up" description={`${s.practice.total.toLocaleString()} practice round${s.practice.total === 1 ? "" : "s"} in the last ${range} days`}>
          {s.practice.total === 0 ? (
            <Empty>No practice rounds yet.</Empty>
          ) : (
            <dl className="grid grid-cols-2 gap-md">
              {[
                ["Hard questions only", `${s.practice.hard} · ${percent(s.practice.hard, s.practice.total)}`],
                ["Chose topics or subtopics", `${s.practice.topics} · ${percent(s.practice.topics, s.practice.total)}`],
                ["HL / SL", `${s.practice.hl} / ${s.practice.sl}`],
                ["Questions per round", String(s.practice.avgQuestions ?? "–")],
              ].map(([label, value]) => (
                <div key={label} className="flex flex-col gap-0.5">
                  <dt className="text-label-md text-on-surface-variant">{label}</dt>
                  <dd className="text-headline-md font-semibold tabular-nums text-on-surface">{value}</dd>
                </div>
              ))}
            </dl>
          )}
        </Panel>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-md">
        <Panel title="Recent rounds" description="The last 40 in range, newest first">
          {s.recent.length === 0 ? (
            <Empty>No rounds yet.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-body-md">
                <thead>
                  <tr>
                    <th className={th}>Started</th>
                    <th className={th}>What</th>
                    <th className={th}>Host</th>
                    <th className={`${th} text-right`}>Players</th>
                    <th className={`${th} text-right`}>Minutes</th>
                    <th className={th}>Ended</th>
                  </tr>
                </thead>
                <tbody>
                  {s.recent.map((r) => {
                    const practice = r.kind === "practice" || r.kind === "swap";
                    const extra = practice
                      ? [r.subject_id && subjectName(r.subject_id), r.level, `${r.total} questions`, r.hard && "hard", r.topics > 0 && `${r.topics} topic${r.topics === 1 ? "" : "s"}`].filter(Boolean).join(" · ")
                      : "";
                    return (
                      <tr key={r.id} className="border-t border-outline-variant">
                        <td className={`${td} whitespace-nowrap`}>{when(r.started_at)}</td>
                        <td className={td}>
                          <span className="font-semibold">{ROOM_KIND_LABEL[r.kind] ?? r.kind}</span>
                          {extra && <span className="block text-label-md text-on-surface-variant">{extra}</span>}
                        </td>
                        <td className={td}>
                          {r.host}
                          {r.inSquad && <span className="text-on-surface-variant"> · squad</span>}
                        </td>
                        <td className={`${td} text-right tabular-nums`}>{r.players}</td>
                        <td className={`${td} text-right tabular-nums`}>{r.minutes ?? "–"}</td>
                        <td className={`${td} whitespace-nowrap`}>{END[r.end] ?? r.end}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <Panel title="Top hosts" description={`Rounds started, last ${range} days`}>
          {s.topHosts.length === 0 ? (
            <Empty>Nobody yet.</Empty>
          ) : (
            <ol className="flex flex-col">
              {s.topHosts.map((h, i) => (
                <li key={`${h.name}-${i}`} className="flex items-baseline justify-between gap-md border-t border-outline-variant py-xs first:border-t-0">
                  <span className="min-w-0 truncate">
                    <span className="text-on-surface-variant tabular-nums">{i + 1}.</span> {h.name}
                  </span>
                  <span className="tabular-nums font-semibold">{h.count}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>
      </div>
    </>
  );
}
