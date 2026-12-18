"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import "./room.css";
import { Check, Copy, Flag, LayoutGrid, ListChecks, MonitorUp, Play, Repeat2, Timer, X, type LucideIcon } from "lucide-react";
import { subjectById } from "@/lib/catalog";
import { COUNTS, MAX_PEOPLE, SWAP_COUNTS, type Kind, type Menu, type RoomActions, type RoomState, type Setup } from "@/lib/room/types";
import { press, pressQuiet, sm } from "@/components/design/kit";
import { questionsIn, TopicPick, topicRows, validPicks } from "./TopicPick";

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
  const [board, setBoard] = useState<string | null>(null);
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
        <div className="flex flex-wrap justify-end gap-xs">
          {/* For a class: the code big enough to read from the back of the room. Not on phones. */}
          <button type="button" onClick={() => setBoard(window.location.host.replace(/^www\./, ""))} className={`${pressQuiet} ${sm} cursor-pointer max-md:hidden`}>
            <MonitorUp size={14} aria-hidden="true" />Show on the board
          </button>
          <button type="button" onClick={share} className={`${pressQuiet} ${sm} cursor-pointer`}>
            {copied ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}{copied ? "Link copied" : "Invite people"}
          </button>
        </div>
        <p className="text-label-md tabular-nums text-on-surface-variant">{people} of {MAX_PEOPLE} here</p>
      </div>
      {board && <BoardCode code={code} host={board} people={people} onClose={() => setBoard(null)} />}
    </div>
  );
}

/** The room code full screen, for a projector: where to go, the code, who's in. Escape or a click closes it. */
function BoardCode({ code, host, people, onClose }: { code: string; host: string; people: number; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Room code ${code}`} onClick={onClose}
      className="rm-board fixed inset-0 z-[200] flex cursor-pointer flex-col items-center justify-center gap-[4vh] px-lg text-center">
      <button type="button" autoFocus onClick={onClose} aria-label="Close" className="absolute right-lg top-lg rounded-full p-sm text-on-surface-variant hover:bg-surface-container cursor-pointer"><X size={28} /></button>
      <p className="text-[clamp(1.5rem,3.2vw,3rem)] font-semibold text-on-surface-variant">
        Go to <span className="text-on-surface">{host}/room</span> and type
      </p>
      <p className="font-mono text-[clamp(6rem,22vw,20rem)] font-black leading-none tracking-[0.12em] text-on-surface">{code}</p>
      <p className="text-[clamp(1.25rem,2.4vw,2.25rem)] tabular-nums text-on-surface-variant">
        {people} of {MAX_PEOPLE} here · no account needed
      </p>
    </div>,
    document.body,
  );
}

/** How many tables a Deadline game makes (as rm_start_game does). */
const tablesFor = (n: number) => (n <= 8 ? 1 : n <= 12 ? 3 : n <= 16 ? 4 : 5);

const KINDS: { kind: Kind; name: string; icon: LucideIcon; line: (people: number) => string }[] = [
  { kind: "practice", name: "Practice round", icon: ListChecks, line: () => "Everyone gets the same question at the same time." },
  { kind: "flags", name: "Flags race", icon: Flag, line: () => "The same 20 flags. First to name them all." },
  { kind: "forty_five", name: "Forty-Five race", icon: LayoutGrid, line: () => "A past puzzle against the clock, first to find the four groups." },
  { kind: "deadline", name: "Deadline", icon: Timer, line: (n) => (n > 8 ? `${tablesFor(n)} tables, then a final for the winners.` : "One table, last one in wins. More than 8 people make several tables and a final.") },
];

/** The two ways to do a practice round. A subject has one or both. */
const WAYS = [
  { kind: "practice", name: "Multiple choice", icon: ListChecks, line: "The answer after each one, and how the room voted." },
  { kind: "swap", name: "Swap and mark", icon: Repeat2, line: "Everyone writes an answer, then marks someone else's. No names." },
] as const;

function HostSetup({ actions, setup, setSetup, people, mySubjects }: { actions: Pick<RoomActions, "menu" | "start">; setup: Partial<Setup>; setSetup: (s: Partial<Setup>) => void; people: number; mySubjects: string[] }) {
  const [menu, setMenu] = useState<Menu | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { let on = true; void actions.menu().then((m) => { if (on) setMenu(m); }); return () => { on = false; }; }, [actions]);

  // Practice rounds and swap and mark are one choice: the subject decides which of the two there is.
  const questions = !setup.kind || setup.kind === "practice" || setup.kind === "swap";
  const subjects = [...new Set([...(menu?.practice ?? []), ...(menu?.swap ?? [])].map((o) => o.subject_id))]
    .sort((a, b) => Number(mySubjects.includes(b)) - Number(mySubjects.includes(a)) || (subjectById(a)?.shortName ?? a).localeCompare(subjectById(b)?.shortName ?? b));
  const subjectId = subjects.find((id) => id === setup.subject) ?? subjects[0];
  const ways = WAYS.map((w) => ({ ...w, option: menu?.[w.kind].find((o) => o.subject_id === subjectId) })).filter((w) => w.option);
  const way = ways.find((w) => w.kind === setup.kind) ?? ways[0];
  const subject = way?.option;
  const kind: Kind = questions ? way?.kind ?? "practice" : setup.kind!;
  const now = KINDS.find((k) => k.kind === (questions ? "practice" : kind))!;
  const swap = kind === "swap";
  const level = setup.level ?? "SL";
  const count = setup.count ?? 10, swapCount = setup.swapCount ?? 3;
  const canHard = !!subject?.topics.some((t) => t.hl_hard !== undefined);
  const hard = canHard && !!setup.hard;
  const rows = subject ? topicRows(subject, level, hard) : [];
  const picked = validPicks(rows, setup.topics ?? []);
  // Everything they picked has run out (hard on, or SL): say so, don't quietly use all topics.
  const lost = !!setup.topics?.length && !picked.length;
  const available = lost ? 0 : questionsIn(rows, picked);
  const total = Math.min(swap ? swapCount : count, available);
  const need = kind === "deadline" && people < 2;

  async function start() {
    setBusy(true);
    setError(null);
    const r = await actions.start({ kind, subject: subjectId ?? "", topics: picked, level, count, swapCount, hard });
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
            <button key={k.kind} type="button" aria-pressed={k === now} onClick={() => { setError(null); setSetup({ ...setup, kind: k.kind }); }} className={`${chip(k === now)} inline-flex items-center gap-xs`}>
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
            {subjects.map((id) => (
              <button key={id} type="button" aria-pressed={id === subjectId} onClick={() => setSetup({ ...setup, subject: id, topics: [] })} className={chip(id === subjectId)}>
                {subjectById(id)?.shortName ?? id}
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-xs">
            {ways.length > 1 && <div className="flex flex-wrap gap-xs" role="group" aria-label="How">
              {ways.map((w) => (
                <button key={w.kind} type="button" aria-pressed={w === way} onClick={() => setSetup({ ...setup, kind: w.kind })} className={`${chip(w === way)} inline-flex items-center gap-xs`}>
                  <w.icon size={15} aria-hidden="true" />{w.name}
                </button>
              ))}
            </div>}
            <p className="text-body-md text-on-surface-variant">{ways.length === 1 && <strong className="font-semibold text-on-surface">{way!.name}. </strong>}{way!.line}</p>
          </div>
          <TopicPick key={subjectId} rows={rows} picked={picked} onChange={(topics) => setSetup({ ...setup, topics })} />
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
            {canHard && (
              <button type="button" aria-pressed={hard} onClick={() => setSetup({ ...setup, hard: !hard })} className={`${chip(hard)} inline-flex items-center gap-xs`}>
                {hard && <Check size={15} aria-hidden="true" />}Hard questions only
              </button>
            )}
          </div>
        </>
      )}

      {questions && subject && available === 0 && (
        <p className="text-body-md text-on-surface">
          No {hard ? "hard " : ""}{level} questions {lost ? "in those topics" : "here"}. {hard ? <button type="button" onClick={() => setSetup({ ...setup, hard: false })} className="font-semibold text-primary hover:underline cursor-pointer">Turn hard off</button>
            : <button type="button" onClick={() => setSetup({ ...setup, topics: [] })} className="font-semibold text-primary hover:underline cursor-pointer">Use all topics</button>}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-sm">
        <button type="button" onClick={start} disabled={busy || need || (questions && total === 0)} className={`${press} px-lg py-2.5 text-body-md cursor-pointer`}>
          <Play size={16} aria-hidden="true" />{busy ? "Starting…" : questions ? `Start ${total} ${hard ? "hard " : ""}question${total === 1 ? "" : "s"}` : kind === "deadline" ? "Deal the tables" : "Start the race"}
        </button>
        {people < 2 && <span className="text-label-md text-on-surface-variant">{need ? "Deadline needs two people. Send the code first." : "It's only you so far. Send the code first."}</span>}
      </div>
      {error && <p className="text-label-md text-error" role="alert">{error}</p>}
    </div>
  );
}
