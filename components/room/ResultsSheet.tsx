"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { RotateCcw, Users } from "lucide-react";
import { redoMissedAction } from "@/app/room/actions";
import { Avatar } from "@/components/avatar";
import { hand, PenScore } from "@/components/home/marked/pen";
import { field, press, pressQuiet, sm } from "@/components/design/kit";
import { findSubtopic, subjectById } from "@/lib/catalog";
import { links } from "@/lib/practice/links";
import { BY_CODE, flagSrc } from "@/lib/flags/countries";
import { formatTime } from "@/lib/flags/engine";
import type { Activity, PodiumPlace, RoomActions, RoomState } from "@/lib/room/types";
import { SolvedRow } from "@/components/forty-five/tiles";
import { MathMarkdown } from "@/components/shared/MathMarkdown";

const SQUAD_ERRORS: Record<string, string> = {
  too_many: "You're already in 5 squads. Leave one first.",
  rate_limited: "That's enough new squads for today.",
  bad_name: "Pick another name (2 to 40 characters).",
  full: "That squad is full.",
};

const TITLE: Record<Activity["kind"], string> = { practice: "That's the round.", swap: "All marked.", flags: "That's the race.", forty_five: "That's the race.", deadline: "That's the game." };
const NAME: Record<Activity["kind"], string> = { practice: "Practice round", swap: "Swap and mark", flags: "Flags race", forty_five: "Forty-Five race", deadline: "Deadline" };

/** What a place was won with: right answers, a time, or how far they got. */
function worth(kind: Activity["kind"], p: PodiumPlace) {
  if (kind === "practice") return `${p.correct} right`;
  // Placed by who was left standing, so points would only confuse it.
  if (kind === "deadline") return p.place === 1 ? "Last one standing" : "";
  if (p.ms != null) return formatTime(Math.round(p.ms / 1000));
  return `${p.correct} of ${p.answered}`;
}

/** The end of a round: the top three, your own marks, what the room found hardest, and what to do next. */
export function ResultsSheet({ state, actions }: { state: RoomState; actions: Pick<RoomActions, "toLobby" | "saveSquad" | "joinSquad"> }) {
  const act = state.activity!;
  const { me, room, my_result: mine } = state;
  const isHost = room.host_id === me;
  const podium = act.podium ?? [];
  const [redoing, redo] = useTransition();
  const [busy, setBusy] = useState(false);
  const [redoError, setRedoError] = useState<string | null>(null);
  const missed = act.kind === "practice" && mine ? (mine.answered ?? 0) - (mine.correct ?? 0) : 0;
  const score = mine && (act.kind === "practice" || act.kind === "swap") && mine.answered ? `${mine.correct}/${mine.answered}` : null;
  const subject = subjectById(act.subject_id ?? "")?.shortName;

  // The tab opens on the tap itself (browsers block one that opens later), then goes to the set.
  const redoMissed = (attempt: string) => {
    const tab = window.open("about:blank", "_blank");
    setRedoError(null);
    redo(async () => {
      const r = await redoMissedAction(attempt).catch(() => ({ error: "Couldn't make the set. Try again." }));
      if ("error" in r) { tab?.close(); setRedoError(r.error); } else if (tab) tab.location.href = r.href; else window.location.href = r.href;
    });
  };

  return (
    <div className="rm-sheet flex flex-col gap-lg">
      <header className="flex items-start justify-between gap-md">
        <div>
          <p className="text-label-md text-on-surface-variant">{subject ? `${subject} ${act.level}, ${act.total} ${act.hard ? "hard " : ""}question${act.total === 1 ? "" : "s"}` : NAME[act.kind]}</p>
          <h2 className="text-headline-lg font-semibold tracking-[-0.02em] text-on-surface">{TITLE[act.kind]}</h2>
        </div>
        {score && (
          <p className="shrink-0 text-right">
            <PenScore className="block text-[2.6rem]">{score}</PenScore>
            <span className="text-label-md text-on-surface-variant">yours</span>
          </p>
        )}
      </header>

      {podium.length > 0 ? (
        <ol className="flex flex-col divide-y divide-outline-variant border-y border-outline-variant" aria-label="Top three">
          {podium.map((p) => (
            <li key={p.user_id} className="flex items-center gap-md py-sm">
              <span className={`${hand} w-6 text-center text-[1.8rem] leading-none text-pen`}>{p.place}</span>
              <Avatar src={p.avatar_url} name={p.name} size={34} />
              <span className={`min-w-0 flex-1 truncate text-body-lg ${p.user_id === me ? "font-semibold text-primary" : "text-on-surface"}`}>{p.user_id === me ? "You" : p.name}</span>
              <span className="text-body-md tabular-nums text-on-surface">{worth(act.kind, p)}</span>
              <span className="w-14 text-right text-label-md tabular-nums text-on-surface-variant">+{p.gained} {p.gained === 1 ? "pt" : "pts"}</span>
            </li>
          ))}
        </ol>
      ) : act.kind === "swap" ? (
        <p className="border-y border-outline-variant py-md text-body-md text-on-surface">
          {mine?.marked ? `You marked ${mine.marked} answer${mine.marked === 1 ? "" : "s"}: +${mine.gained}. ` : ""}No top three for this one, the marks came from each other.
        </p>
      ) : <p className="border-y border-outline-variant py-md text-body-md text-on-surface">{act.kind === "practice" ? "Nobody got one right, so there's no top three. It happens." : "Nobody placed this time."}</p>}

      {mine && act.kind !== "practice" && act.kind !== "swap" && mine.place > 3 && (
        <p className="-mt-sm text-body-md text-on-surface">
          You: {[mine.place < 100 ? `${mine.place}th` : "", act.kind === "deadline" ? "" : mine.ms != null ? formatTime(Math.round(mine.ms / 1000)) : `${mine.correct} of ${mine.answered}`].filter(Boolean).join(", ") || "played"} (+{mine.gained}).
          {act.kind === "forty_five" && mine.place > 100 && state.puzzle?.knew ? " You'd played this puzzle before, so no place." : ""}
          {act.kind === "flags" && mine.place > 100 && mine.ms != null ? " Under 20 seconds is too fast to place." : ""}
        </p>
      )}

      {act.kind === "flags" && state.flags && state.flags.named.length < state.flags.codes.length && (
        <div className="flex flex-col gap-xs">
          <h3 className="text-label-lg font-semibold text-on-surface">The ones you didn&apos;t get to</h3>
          <ul className="flex flex-wrap gap-sm">
            {state.flags.codes.filter((c) => !state.flags!.named.includes(c)).map((c) => (
              <li key={c} className="flex items-center gap-xs text-label-lg text-on-surface">
                {/* eslint-disable-next-line @next/next/no-img-element -- small local SVGs, as in Flags */}
                <img src={flagSrc(c)} alt="" className="h-5 w-7 rounded-[2px] border border-outline-variant object-cover" />{BY_CODE.get(c)?.name}
              </li>
            ))}
          </ul>
        </div>
      )}
      {act.kind === "forty_five" && state.puzzle && (
        <div className="flex flex-col gap-xs">
          <h3 className="text-label-lg font-semibold text-on-surface">The four groups (Forty-Five #{state.puzzle.number})</h3>
          {state.puzzle.groups.map((g) => <SolvedRow key={g.difficulty} group={{ ...g, explanation: g.explanation ?? "" }} missed={!g.found} />)}
        </div>
      )}
      {act.kind === "swap" && !!act.missed?.length && (
        <div className="flex flex-col gap-xs">
          <h3 className="text-label-lg font-semibold text-on-surface">What most answers left out</h3>
          <ul className="flex flex-col gap-xs text-body-md text-on-surface">
            {act.missed.map((m, i) => (
              <li key={i} className="flex justify-between gap-md"><span className="min-w-0"><MathMarkdown inline>{m.text}</MathMarkdown></span><span className="shrink-0 tabular-nums text-on-surface-variant">{m.got} of {m.answers} had it</span></li>
            ))}
          </ul>
        </div>
      )}

      {!!act.hardest?.length && (
        <div className="flex flex-col gap-xs">
          <h3 className="text-label-lg font-semibold text-on-surface">What the room found hardest</h3>
          <ul className="flex flex-col gap-0.5 text-body-md text-on-surface">
            {act.hardest.map((h) => (
              <li key={h.subtopic_code} className="flex justify-between gap-md">
                <span className="min-w-0">{findSubtopic(act.subject_id ?? "", h.subtopic_code)?.shortName ?? h.subtopic_code}</span>
                <span className="shrink-0 tabular-nums text-on-surface-variant">{h.right} of {h.answers} right</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-sm">
        {isHost && (
          <button type="button" disabled={busy} onClick={async () => { setBusy(true); await actions.toLobby(); setBusy(false); }} className={`${press} px-lg py-2.5 text-body-md cursor-pointer`}>
            What&apos;s next?
          </button>
        )}
        {/* New tabs, so nobody drops out of the room to look at their answers. */}
        {mine?.attempt_id && missed > 0 && (
          <button type="button" disabled={redoing} onClick={() => redoMissed(mine.attempt_id!)} className={`${pressQuiet} ${sm} cursor-pointer`}>
            <RotateCcw size={14} aria-hidden="true" />{redoing ? "Making the set…" : `Redo the ${missed === 1 ? "one" : missed} I missed`}
          </button>
        )}
        {mine?.attempt_id && <Link href={links.attempt(mine.attempt_id)} target="_blank" prefetch={false} className="text-label-lg font-semibold text-primary hover:underline">See my answers</Link>}
        {redoError && <p className="w-full text-label-md text-error" role="alert">{redoError}</p>}
        {!isHost && <p className="w-full text-body-md text-on-surface-variant">The host picks what&apos;s next. Stay where you are.</p>}
      </div>

      <KeepGroup state={state} actions={actions} />
    </div>
  );
}

/** Make the group a squad, or join the one it became. Guests get a reason to sign up instead. */
function KeepGroup({ state, actions }: { state: RoomState; actions: Pick<RoomActions, "saveSquad" | "joinSquad"> }) {
  const { room, me_guest, in_squad } = state;
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (f: () => Promise<{ ok: boolean; reason?: string }>) => {
    setBusy(true);
    setError(null);
    const r = await f();
    setBusy(false);
    if (!r.ok) setError(SQUAD_ERRORS[r.reason ?? ""] ?? "That didn't work. Try again.");
  };
  const box = "border-t border-outline-variant pt-md flex flex-wrap items-center gap-sm text-body-md text-on-surface";

  if (me_guest)
    return (
      <p className={box}>
        <span><Link href={`/signup?next=${encodeURIComponent(`/room/${room.code}`)}`} className="font-semibold text-primary hover:underline">Sign up free</Link> and your next round goes into your own practice, with the ones you missed to redo.</span>
      </p>
    );
  if (in_squad && room.squad) return room.saved ? <p className={box}><Users size={16} className="text-primary" aria-hidden="true" /><span>You&apos;re in <Link href={`/squads/${room.squad.id}`} target="_blank" className="font-semibold text-primary hover:underline">{room.squad.name}</Link>. Same group, any time.</span></p> : null;
  if (room.squad && room.saved)
    return (
      <div className={box}>
        <span className="flex-1">This group is now a squad: <strong className="font-semibold">{room.squad.name}</strong>.</span>
        <button type="button" disabled={busy} onClick={() => void run(actions.joinSquad)} className={`${pressQuiet} ${sm} cursor-pointer`}>{busy ? "Joining…" : "Join it"}</button>
        {error && <p className="w-full text-label-md text-error" role="alert">{error}</p>}
      </div>
    );
  if (room.squad || state.players.length < 2) return null;
  return (
    <form className={box} onSubmit={(e) => { e.preventDefault(); if (name.trim().length >= 2) void run(() => actions.saveSquad(name.trim())); }}>
      <label htmlFor="rm-squad" className="w-full">Keep this group as a squad, so you can find each other again.</label>
      <input id="rm-squad" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Squad name" autoComplete="off" className={`${field} min-w-0 flex-1`} />
      <button type="submit" disabled={busy || name.trim().length < 2} className={`${pressQuiet} ${sm} cursor-pointer`}>{busy ? "Saving…" : "Keep it"}</button>
      {error && <p className="w-full text-label-md text-error" role="alert">{error}</p>}
    </form>
  );
}
