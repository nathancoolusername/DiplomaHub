"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarPlus, Check, Trophy } from "lucide-react";
import { cancelSessionAction, planSessionAction, sessionGoingAction, shareTestsAction, squadLeagueAction } from "@/app/squads/actions";
import { Avatar } from "@/components/avatar";
import { card, field, h3, press, pressQuiet, sm } from "@/components/design/kit";
import { SquadRoomButton } from "@/components/room/RoomStart";
import { allSubjects, subjectById } from "@/lib/catalog";
import type { SquadLeague, SquadMember, SquadPage, SquadSession } from "@/lib/data";
import { squadQuest } from "@/lib/squads";

// The parts of a squad's page around its board: the next session, the week's
// Quest, what the squad finds hard, test dates and the league.

/** Times are the reader's own, so they're written in the browser only. */
const useBrowser = () => useSyncExternalStore(() => () => {}, () => true, () => false);
function When({ at, time = true }: { at: string; time?: boolean }) {
  if (!useBrowser()) return <span className="opacity-0">a day</span>;
  const d = new Date(at), day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const away = Math.round((day(d) - day(new Date())) / 86_400_000);
  const name = away === 0 ? "Today" : away === 1 ? "Tomorrow" : d.toLocaleDateString("en-GB", { weekday: "long", ...(away > 6 ? { day: "numeric", month: "long" } : {}) });
  return <time dateTime={at}>{name}{time ? `, ${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}` : ""}</time>;
}

/** Runs an action, shows what went wrong, and refreshes the page. */
function useRun() {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<string | null>, after?: () => void) => start(async () => { const e = await fn(); setError(e); if (!e) after?.(); router.refresh(); });
  return { busy, error, run };
}

// ── Next session ─────────────────────────────────────────────────────────
export function SquadSessions({ squadId, sessions, subjects }: { squadId: string; sessions: SquadSession[]; /** The student's own, listed first. */ subjects: string[] }) {
  const [planning, setPlanning] = useState(false);
  const { busy, error, run } = useRun();
  return (
    <section className={`${card} flex flex-col gap-md p-lg`} aria-labelledby="sq-next">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <h2 id="sq-next" className={h3}>{sessions.length > 1 ? "Next sessions" : "Next session"}</h2>
        {!planning && <button type="button" onClick={() => setPlanning(true)} className={`${pressQuiet} ${sm} cursor-pointer`}><CalendarPlus size={15} aria-hidden="true" />Plan one</button>}
      </div>
      {sessions.length > 0 ? (
        <ul className="flex flex-col divide-y divide-outline-variant">
          {sessions.map((s) => <Session key={s.id} squadId={squadId} s={s} busy={busy} run={run} />)}
        </ul>
      ) : !planning && <p className="text-body-md text-on-surface-variant">Nothing planned. Pick a time, and it goes on the Hub of everyone who&apos;s in, with a reminder just before.</p>}
      {planning && <PlanForm squadId={squadId} subjects={subjects} busy={busy} run={run} close={() => setPlanning(false)} />}
      {error && <p className="text-label-md text-error" role="alert">{error}</p>}
    </section>
  );
}

type Run = ReturnType<typeof useRun>["run"];

function Session({ squadId, s, busy, run }: { squadId: string; s: SquadSession; busy: boolean; run: Run }) {
  const browser = useBrowser();
  // eslint-disable-next-line react-hooks/purity -- "nearly time" only has to be right when the page loads or refreshes
  const soon = browser && Date.parse(s.startsAt) - Date.now() < 15 * 60_000;
  const names = s.people.map((p) => p.name.split(" ")[0]);
  return (
    <li className="flex flex-wrap items-center justify-between gap-md py-sm first:pt-0 last:pb-0">
      <div className="flex min-w-0 flex-col gap-xs">
        <p className="text-body-lg font-semibold text-on-surface">
          <When at={s.startsAt} /><span className="font-normal text-on-surface-variant">{s.subjectId ? `, ${subjectById(s.subjectId)?.shortName}` : ""}, {s.minutes} min</span>
        </p>
        {s.note && <p className="text-body-md text-on-surface">{s.note}</p>}
        <div className="flex flex-wrap items-center gap-xs text-label-md text-on-surface-variant">
          {s.people.length > 0 && <span className="flex -space-x-1.5" aria-hidden="true">{s.people.slice(0, 6).map((p) => <Avatar key={p.userId} src={p.avatarUrl} name={p.name} size={22} />)}</span>}
          {names.length === 0 ? "Nobody in yet" : names.length <= 3 ? `${names.join(", ")} in` : `${names.slice(0, 2).join(", ")} and ${names.length - 2} more in`}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-xs">
        {soon ? <SquadRoomButton squadId={squadId} preset={s.subjectId ? { subject: s.subjectId } : undefined} label="Open the room" /> : s.going ? (
          <button type="button" disabled={busy} onClick={() => run(() => sessionGoingAction(squadId, s.id, false))} title="Tap if you can't make it" className={`${pressQuiet} ${sm} cursor-pointer`}><Check size={14} aria-hidden="true" />You&apos;re in</button>
        ) : <button type="button" disabled={busy} onClick={() => run(() => sessionGoingAction(squadId, s.id, true))} className={`${press} ${sm} cursor-pointer`}>I&apos;m in</button>}
        {s.canCancel && <button type="button" disabled={busy} onClick={() => confirm("Call this session off? It goes off everyone's Hub.") && run(() => cancelSessionAction(squadId, s.id))} className="px-xs text-label-md text-on-surface-variant hover:text-error cursor-pointer">Call it off</button>}
      </div>
    </li>
  );
}

const pad = (n: number) => String(n).padStart(2, "0");
function PlanForm({ squadId, subjects, busy, run, close }: { squadId: string; subjects: string[]; busy: boolean; run: Run; close: () => void }) {
  const [day, setDay] = useState(() => { const d = new Date(Date.now() + 86_400_000); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; });
  const [time, setTime] = useState("18:00");
  const [minutes, setMinutes] = useState(45);
  const [subject, setSubject] = useState("");
  const [note, setNote] = useState("");
  const label = "flex flex-col gap-1 text-label-md font-semibold text-on-surface";
  const all = allSubjects().slice().sort((a, b) => Number(subjects.includes(b.id)) - Number(subjects.includes(a.id)));
  return (
    <form className="grid grid-cols-2 gap-sm border-t border-outline-variant pt-md sm:grid-cols-4" onSubmit={(e) => { e.preventDefault(); run(() => planSessionAction(squadId, new Date(`${day}T${time}`).toISOString(), minutes, subject || null, note), close); }}>
      <label className={label}>Day<input type="date" required value={day} onChange={(e) => setDay(e.target.value)} className={field} /></label>
      <label className={label}>Time<input type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={field} /></label>
      <label className={label}>How long<select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className={field}>{[30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></label>
      <label className={label}>Subject<select value={subject} onChange={(e) => setSubject(e.target.value)} className={field}><option value="">Decide then</option>{all.map((s) => <option key={s.id} value={s.id}>{s.shortName}</option>)}</select></label>
      <label className={`${label} col-span-full`}>Note (optional)<input value={note} maxLength={80} onChange={(e) => setNote(e.target.value)} placeholder="Paper 1, bring the data booklet" className={field} /></label>
      <div className="col-span-full flex gap-sm">
        <button type="submit" disabled={busy} className={`${press} ${sm} cursor-pointer`}>{busy ? "Planning…" : "Plan it"}</button>
        <button type="button" onClick={close} className={`${pressQuiet} ${sm} cursor-pointer`}>Cancel</button>
      </div>
    </form>
  );
}

// ── The week's Quest ─────────────────────────────────────────────────────
export function SquadQuest({ members }: { members: SquadMember[] }) {
  const q = squadQuest(members);
  const done = q.questions.done >= q.questions.target && q.won.done >= q.won.target;
  const bar = (name: string, x: { done: number; target: number }) => (
    <div className="flex flex-col gap-xs">
      <p className="flex justify-between gap-sm text-body-md text-on-surface"><span>{name}</span><span className="font-semibold tabular-nums">{x.done} of {x.target}</span></p>
      <span className="h-2.5 overflow-hidden rounded-full bg-surface-container-high" role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={x.target} aria-valuenow={Math.min(x.done, x.target)}>
        <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (x.done / x.target) * 100)}%` }} />
      </span>
    </div>
  );
  return (
    <section className={`${card} flex flex-col gap-md p-lg`} aria-labelledby="sq-quest">
      <div className="flex flex-wrap items-baseline justify-between gap-x-sm">
        <h2 id="sq-quest" className={h3}>This week&apos;s Quest</h2>
        <span className="text-label-md text-on-surface-variant">{done ? "Done. All of you." : "Everyone's work counts. Ends on Sunday."}</span>
      </div>
      <div className="grid gap-md sm:grid-cols-2">{bar("Questions answered", q.questions)}{bar("Marks won back", q.won)}</div>
    </section>
  );
}

// ── What the squad finds hard ────────────────────────────────────────────
export function SquadHard({ squadId, hard }: { squadId: string; hard: SquadPage["hard"] }) {
  if (!hard.length) return null;
  return (
    <section className={`${card} flex flex-col gap-md p-lg`} aria-labelledby="sq-hard">
      <div>
        <h2 id="sq-hard" className={h3}>What the squad finds hard</h2>
        <p className="text-body-md text-on-surface-variant">From your rooms, everyone together. Nobody sees who got what wrong.</p>
      </div>
      <ul className="flex flex-col divide-y divide-outline-variant">
        {hard.map((h) => (
          <li key={`${h.subjectId}:${h.name}`} className="flex flex-wrap items-center justify-between gap-sm py-sm first:pt-0 last:pb-0">
            <span className="min-w-0 text-body-md text-on-surface"><strong className="font-semibold">{h.name}</strong>, {h.subjectName}. <span className="tabular-nums text-on-surface-variant">{h.right} of {h.answers} answers right</span></span>
            <SquadRoomButton squadId={squadId} preset={{ subject: h.subjectId, topic: h.topicCode }} label="Do a round on it" quiet />
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── Test dates ───────────────────────────────────────────────────────────
export function SquadTests({ squadId, tests, share }: { squadId: string; tests: SquadPage["tests"]; share: boolean }) {
  const { busy, error, run } = useRun();
  return (
    <section className={`${card} flex flex-col gap-md p-lg`} aria-labelledby="sq-tests">
      <h2 id="sq-tests" className={h3}>Tests coming up</h2>
      {tests.length > 0 ? (
        <ul className="flex flex-col gap-xs text-body-md text-on-surface">
          {tests.map((t, i) => (
            <li key={i} className="flex justify-between gap-md"><span className="min-w-0"><strong className="font-semibold">{t.name}</strong>, {t.subject ?? "a"} {t.mock ? "mock" : "test"}</span><span className="shrink-0 text-on-surface-variant"><When at={t.startAt} time={false} /></span></li>
          ))}
        </ul>
      ) : <p className="text-body-md text-on-surface-variant">Nobody has shared a test date for the next 30 days.</p>}
      <label className="flex items-start gap-sm text-body-md text-on-surface">
        <input type="checkbox" checked={share} disabled={busy} onChange={(e) => run(() => shareTestsAction(squadId, e.target.checked))} className="mt-1 h-4 w-4 accent-primary" />
        <span>Show this squad my tests and mocks from the Hub. <span className="text-on-surface-variant">Only the subject and the day, not what you called it.</span></span>
      </label>
      {error && <p className="text-label-md text-error" role="alert">{error}</p>}
    </section>
  );
}

// ── The league ───────────────────────────────────────────────────────────
/** On the squad's page: where it stands, and the owner's switch. */
export function SquadLeagueRow({ squadId, league, isOwner, name }: { squadId: string; league: SquadPage["league"]; isOwner: boolean; name: string }) {
  const { busy, error, run } = useRun();
  if (!league.on && !isOwner) return null;
  return (
    <section className={`${card} flex flex-wrap items-center justify-between gap-md p-lg`} aria-label="Squad league">
      <div className="min-w-0 flex-1">
        <h2 className={h3}>{league.on && league.place ? `${league.place}${["th", "st", "nd", "rd"][league.place % 100 > 10 && league.place % 100 < 14 ? 0 : league.place % 10] ?? "th"} in the squad league` : "The squad league"}</h2>
        <p className="text-body-md text-on-surface-variant">
          {!league.on ? `Put your squad up against the others, week by week. Everyone on DiplomaHub sees the name "${name}" and its score, never who is in it.`
            : league.hidden ? "DiplomaHub has taken this squad's name off the league."
            : league.place ? `${league.score} points this week.` : `Not on it yet this week: it takes three people with points (${league.active ?? 0} so far).`}
          {league.on && <> <Link href="/squads#league" className="font-semibold text-primary hover:underline">See the league</Link></>}
        </p>
        {error && <p className="text-label-md text-error" role="alert">{error}</p>}
      </div>
      {isOwner && !league.hidden && (league.on
        ? <button type="button" disabled={busy} onClick={() => run(() => squadLeagueAction(squadId, false))} className="text-label-md text-on-surface-variant hover:text-error cursor-pointer">Take us off</button>
        : <button type="button" disabled={busy} onClick={() => run(() => squadLeagueAction(squadId, true))} className={`${pressQuiet} ${sm} cursor-pointer`}>Put us in</button>)}
    </section>
  );
}

/** On /squads: the table. */
export function SquadLeagueTable({ league, period }: { league: SquadLeague; period: "week" | "all" }) {
  return (
    <section id="league" className={`${card} flex scroll-mt-24 flex-col gap-md p-lg`} aria-labelledby="sq-league">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <h2 id="sq-league" className={h3}>Squad league</h2>
        <nav aria-label="Period" className="inline-flex rounded-full border border-outline-variant p-0.5">
          {(["week", "all"] as const).map((p) => <Link key={p} href={p === "week" ? "/squads#league" : "/squads?league=all#league"} aria-current={p === period ? "page" : undefined} className={`rounded-full px-md py-xs text-label-md font-semibold ${p === period ? "bg-primary text-on-primary" : "text-on-surface-variant hover:text-primary"}`}>{p === "week" ? "This week" : "All time"}</Link>)}
        </nav>
      </div>
      {league.lastWinner && <p className="flex items-center gap-xs text-body-md text-on-surface"><Trophy size={16} className="shrink-0 text-primary" aria-hidden="true" /><span>Squad of the week, last week: <strong className="font-semibold">{league.lastWinner.name}</strong>, {league.lastWinner.score} points.</span></p>}
      {league.rows.length > 0 ? (
        <ol className="flex flex-col divide-y divide-outline-variant">
          {league.rows.map((r) => (
            <li key={`${r.place}:${r.name}`} className={`flex items-center gap-md px-xs py-sm text-body-md ${r.mine ? "font-semibold text-primary" : "text-on-surface"}`}>
              <span className="w-8 tabular-nums">{r.place}</span><span className="min-w-0 flex-1 truncate">{r.name}{r.mine ? " (yours)" : ""}</span><span className="font-semibold tabular-nums">{r.score}</span>
            </li>
          ))}
        </ol>
      ) : <p className="text-body-md text-on-surface-variant">No squad has points {period === "week" ? "this week" : "yet"}. A squad&apos;s owner puts it in from the squad&apos;s page.</p>}
      <p className="text-label-md text-on-surface-variant">A squad&apos;s score is its five best members that week: practice points, 2 for every mark won back, and a fifth of their Forty-Five scores. It takes three people with points to be on it. Updated twice an hour.</p>
    </section>
  );
}
