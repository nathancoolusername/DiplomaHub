"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Flag, LayoutGrid, ListChecks, Play, Repeat2, Timer, type LucideIcon } from "lucide-react";
import { subjectById, topicTree } from "@/lib/catalog";
import { COUNTS, MAX_PEOPLE, SWAP_COUNTS, type Kind, type Menu, type RoomActions, type RoomState, type Setup } from "@/lib/room/types";
import { press, pressQuiet, sm } from "@/components/design/kit";

const chip = (on: boolean) =>
  `rounded-lg border px-sm py-1.5 text-left text-label-lg transition-colors cursor-pointer ${on ? "border-primary bg-primary text-on-primary font-semibold" : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-on-surface-variant"}`;

/** Between rounds: the code to share, and the host's choice of what goes on the table next. */
export function LobbySheet({ state, actions, setup, setSetup, mySubjects }: {
  state: RoomState;
  actions: Pick<RoomActions, "menu" | "start">;
  setup: Partial<Setup>;
  setSetup: (s: Partial<Setup>) => void;
  mySubjects: string[];
}) {
  const { room, players, me } = state;
  const isHost = room.host_id === me;
  const host = players.find((p) => p.user_id === room.host_id);
  return (
    <div className="flex flex-col gap-lg">
      <Invite code={room.code} people={players.length} />
      <div className="border-t border-outline-variant pt-md">
        {isHost ? <HostSetup actions={actions} setup={setup} setSetup={setSetup} people={players.length} mySubjects={mySubjects} />
          : <p className="text-center text-body-lg text-on-surface"><strong className="font-semibold">{host?.name ?? "The host"}</strong> is choosing what&apos;s next.</p>}
      </div>
    </div>
  );
}

function Invite({ code, people }: { code: string; people: number }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = `${window.location.origin}/room/${code}`;
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) await navigator.share({ title: "DiplomaHub room", text: `Join my room: ${code}`, url });
      else await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* share sheet closed */
    }
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-md">
      <div>
        <p className="text-label-md text-on-surface-variant">Room code</p>
        <p className="font-mono text-[2.5rem] font-black leading-none tracking-[0.18em] text-on-surface select-all">{code}</p>
      </div>
      <div className="flex flex-col items-end gap-xs">
        <button type="button" onClick={share} className={`${pressQuiet} ${sm} cursor-pointer`}>
          {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}{copied ? "Link copied" : "Invite people"}
        </button>
        <p className="text-label-md tabular-nums text-on-surface-variant">{people} of {MAX_PEOPLE} here</p>
      </div>
    </div>
  );
}

/** How many tables a Deadline game makes (as rm_start_game does). */
const tablesFor = (n: number) => (n <= 8 ? 1 : n <= 12 ? 3 : n <= 16 ? 4 : 5);

const KINDS: { kind: Kind; name: string; icon: LucideIcon; line: (people: number) => string }[] = [
  { kind: "practice", name: "Practice round", icon: ListChecks, line: () => "Multiple choice, everyone at once. The answer after each one." },
  { kind: "swap", name: "Swap and mark", icon: Repeat2, line: () => "Everyone writes an answer, then marks someone else's. No names." },
  { kind: "flags", name: "Flags race", icon: Flag, line: () => "The same 20 flags. First to name them all." },
  { kind: "forty_five", name: "Forty-Five race", icon: LayoutGrid, line: () => "A past puzzle against the clock, first to find the four groups." },
  { kind: "deadline", name: "Deadline", icon: Timer, line: (n) => (n > 8 ? `${tablesFor(n)} tables, then a final for the winners.` : "One table, last one in wins. More than 8 people make several tables and a final.") },
];

function HostSetup({ actions, setup, setSetup, people, mySubjects }: { actions: Pick<RoomActions, "menu" | "start">; setup: Partial<Setup>; setSetup: (s: Partial<Setup>) => void; people: number; mySubjects: string[] }) {
  const [menu, setMenu] = useState<Menu | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { let on = true; void actions.menu().then((m) => { if (on) setMenu(m); }); return () => { on = false; }; }, [actions]);

  const kind = setup.kind ?? "practice";
  const now = KINDS.find((k) => k.kind === kind)!;
  const swap = kind === "swap";
  const options = kind === "practice" ? menu?.practice : swap ? menu?.swap : [];
  const subject = options?.find((o) => o.subject_id === setup.subject) ?? options?.find((o) => mySubjects.includes(o.subject_id)) ?? options?.[0];
  const level = setup.level ?? "SL";
  const count = setup.count ?? 10, swapCount = setup.swapCount ?? 2;
  const topics = subject
    ? topicTree(subject.subject_id)
        .map((t) => ({ code: t.code, name: t.name, n: subject.topics.find((x) => x.code === t.code)?.[level === "HL" ? "hl" : "sl"] ?? 0 }))
        .filter((t) => t.n > 0)
    : [];
  const picked = (setup.topics ?? []).filter((c) => topics.some((t) => t.code === c));
  const available = topics.filter((t) => !picked.length || picked.includes(t.code)).reduce((s, t) => s + t.n, 0);
  const total = Math.min(swap ? swapCount : count, available);
  const questions = kind === "practice" || swap;
  const need = kind === "deadline" && people < 2;

  async function start() {
    setBusy(true);
    setError(null);
    const r = await actions.start({ kind, subject: subject?.subject_id ?? "", topics: picked, level, count, swapCount });
    setBusy(false);
    if (!r.ok)
      setError(r.reason === "no_questions" ? (questions ? "No questions for those topics. Choose others." : "No past puzzles to race on yet.")
        : r.reason === "need_two" ? "Deadline needs at least two people who are here." : "Couldn't start. Try again.");
  }

  return (
    <div className="flex flex-col gap-md">
      <h2 className="text-headline-md font-semibold tracking-[-0.01em] text-on-surface">What&apos;s next on the table?</h2>
      <div className="flex flex-col gap-xs">
        <div className="flex flex-wrap gap-xs" role="group" aria-label="Activity">
          {KINDS.map((k) => (
            <button key={k.kind} type="button" aria-pressed={k.kind === kind} onClick={() => { setError(null); setSetup({ ...setup, kind: k.kind }); }} className={`${chip(k.kind === kind)} inline-flex items-center gap-xs`}>
              <k.icon size={15} aria-hidden="true" />{k.name}
            </button>
          ))}
        </div>
        <p className="text-body-md text-on-surface-variant">{now.line(people)}</p>
      </div>

      {questions && menu === undefined && <p className="py-md text-body-md text-on-surface-variant">Getting the subjects…</p>}
      {questions && menu !== undefined && !subject && <p className="py-md text-body-md text-on-surface-variant">Couldn&apos;t get the subjects. Refresh the page to try again.</p>}
      {questions && subject && (
        <>
          <div className="flex flex-wrap gap-xs border-t border-outline-variant pt-md" role="group" aria-label="Subject">
            {options!.map((o) => (
              <button key={o.subject_id} type="button" aria-pressed={o === subject} onClick={() => setSetup({ ...setup, subject: o.subject_id, topics: [] })} className={chip(o === subject)}>
                {subjectById(o.subject_id)?.shortName ?? o.subject_id}
              </button>
            ))}
          </div>
          <details className="group rounded-lg border border-outline-variant" open={picked.length > 0 || undefined}>
            <summary className="cursor-pointer px-sm py-2 text-label-lg text-on-surface">
              Topics: <span className="font-semibold">{picked.length ? `${picked.length} chosen` : "all of them"}</span>
            </summary>
            <div className="flex flex-wrap gap-xs px-sm pb-sm" role="group" aria-label="Topics">
              {topics.map((t) => {
                const on = picked.includes(t.code);
                return (
                  <button key={t.code} type="button" aria-pressed={on} className={chip(on)}
                    onClick={() => setSetup({ ...setup, topics: on ? picked.filter((c) => c !== t.code) : [...picked, t.code] })}>
                    {t.name}
                  </button>
                );
              })}
            </div>
          </details>
          <div className="flex flex-wrap items-center gap-x-lg gap-y-sm">
            <div className="flex items-center gap-xs" role="group" aria-label="Level">
              {(["SL", "HL"] as const).map((l) => <button key={l} type="button" aria-pressed={level === l} onClick={() => setSetup({ ...setup, level: l })} className={chip(level === l)}>{l}</button>)}
            </div>
            <div className="flex items-center gap-xs" role="group" aria-label="How many questions">
              {(swap ? SWAP_COUNTS : COUNTS).map((c) => {
                const on = (swap ? swapCount : count) === c;
                return <button key={c} type="button" aria-pressed={on} onClick={() => setSetup({ ...setup, ...(swap ? { swapCount: c } : { count: c }) })} className={`${chip(on)} tabular-nums`}>{c}</button>;
              })}
              <span className="text-label-lg text-on-surface-variant">{swap ? "questions, about 10 minutes each" : "questions"}</span>
            </div>
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center gap-sm">
        <button type="button" onClick={start} disabled={busy || need || (questions && total === 0)} className={`${press} px-lg py-2.5 text-body-md cursor-pointer`}>
          <Play size={16} aria-hidden="true" />{busy ? "Starting…" : questions ? `Start ${total} question${total === 1 ? "" : "s"}` : kind === "deadline" ? "Deal the tables" : "Start the race"}
        </button>
        {people < 2 && <span className="text-label-md text-on-surface-variant">{need ? "Deadline needs two people. Send the code first." : "It's only you so far. Send the code first."}</span>}
      </div>
      {error && <p className="text-label-md text-error" role="alert">{error}</p>}
    </div>
  );
}
