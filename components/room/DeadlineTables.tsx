"use client";

import { useEffect, useState } from "react";
import { Trophy } from "lucide-react";
import { createClient } from "@/app/lib/supabase/client";
import { Avatar } from "@/components/avatar";
import { DeadlineRoom } from "@/components/deadline/DeadlineRoom";
import type { RoomState as DeadlineState } from "@/lib/deadline/types";
import { useRoom } from "@/lib/deadline/useRoom";
import type { DeadlineTable, Person, RoomState } from "@/lib/room/types";
import { Countdown } from "./Countdown";

/** The table you should be looking at: your own (or the final) while it's being played, else null. */
export function liveTable(state: RoomState) {
  const t = state.table;
  if (!t || (state.room.phase !== "tables" && state.room.phase !== "final")) return null;
  const row = state.activity?.tables?.find((x) => x.round === t.round && x.n === t.n);
  return row && !row.ended ? t : null;
}

/** An ordinary Deadline game, played (or watched) inside the room. */
export function LiveTable({ code, watching, onLeave }: { code: string; watching: boolean; onLeave: () => void }) {
  const [first, setFirst] = useState<DeadlineState | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let on = true, t: ReturnType<typeof setTimeout>;
    const supabase = createClient();
    const get = async (tries: number) => {
      const { data } = await supabase.rpc("get_room_state", { p_code: code });
      if (!on) return;
      if ((data as DeadlineState | null)?.ok) setFirst(data as DeadlineState);
      else if (tries < 6) t = setTimeout(() => void get(tries + 1), 700);
      else setFailed(true);
    };
    void get(0);
    return () => { on = false; clearTimeout(t); };
  }, [code]);
  if (failed) return <p className="py-xl text-center text-body-md text-on-surface">Couldn&apos;t open your table. Refresh the page to try again.</p>;
  if (!first) return <p className="py-xl text-center text-body-md text-on-surface-variant">{watching ? "Opening the final…" : "Sitting you down…"}</p>;
  return <Playing key={code} code={code} initial={first} onLeave={onLeave} />;
}

function Playing({ code, initial, onLeave }: { code: string; initial: DeadlineState; onLeave: () => void }) {
  const { state, offset, messages, reactions, actions, typing, onTyping } = useRoom(code, initial);
  // Leaving the table is leaving the room (which takes you out of the game too).
  const inRoom = { ...actions, leave: async () => onLeave() };
  // The game's own end screen never shows: the room moves on.
  if (state.room.status !== "playing" || !state.round) return <p className="py-xl text-center text-body-md text-on-surface-variant">That&apos;s this table done.</p>;
  return <DeadlineRoom embedded state={state} offset={offset} messages={messages} reactions={reactions} actions={inRoom} typing={typing} onTyping={onTyping} />;
}

/** Who's at which table: before they start, and while you wait for the others to finish. */
export function TablesSheet({ state, offset }: { state: RoomState; offset: number }) {
  const act = state.activity!;
  const all = act.tables ?? [];
  const final = state.room.phase === "final";
  const round = all.filter((t) => t.round === (final ? 2 : 1));
  const dealt = round.some((t) => t.dealt);
  const left = round.filter((t) => !t.ended).length;
  const mine = round.find((t) => t.players.includes(state.me));
  const several = all.filter((t) => t.round === 1).length > 1;
  const person = (id: string) => state.players.find((p) => p.user_id === id);
  const title = final ? "The final" : several ? "Tables" : "Deadline";

  return (
    <div className="rm-sheet flex flex-col gap-md">
      <header className="flex items-center justify-between gap-md">
        <h2 className="text-headline-md font-semibold tracking-[-0.01em] text-on-surface">{title}</h2>
        {!dealt && act.phase_at ? <StartsAt at={act.phase_at} offset={offset} />
          : act.phase_at && act.phase_ends && <Countdown openedAt={act.phase_at} seconds={Math.round((Date.parse(act.phase_ends) - Date.parse(act.phase_at)) / 1000)} offset={offset} />}
      </header>
      <p className="text-body-md text-on-surface" aria-live="polite">
        {!dealt ? (final ? (mine ? "You're in it." : "You're watching. The winners of each table play for the night's points.") : mine ? (several ? `You're at table ${mine.n}. The winner goes to the final.` : "Name an answer before your deadline. Last one in wins.") : "You joined after the tables were drawn. You're in the next one.")
          : mine?.ended ? (mine.winner_id === state.me ? (several && !final ? "You won your table. You're in the final." : "You won.") : "Your table is done.")
          : ""}{dealt && left > 0 ? ` ${left} ${left === 1 ? "table" : "tables"} still playing, 8 minutes at most.` : ""}
      </p>
      <ul className={`grid gap-sm ${round.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {round.map((t) => <TableCard key={t.n} t={t} name={final ? "The final" : `Table ${t.n}`} person={person} me={state.me} several={several} />)}
      </ul>
    </div>
  );
}

function TableCard({ t, name, person, me, several }: { t: DeadlineTable; name: string; person: (id: string) => Person | undefined; me: string; several: boolean }) {
  const mine = t.players.includes(me);
  return (
    <li className={`flex flex-col gap-sm rounded-lg border px-md py-sm ${mine ? "border-primary" : "border-outline-variant"}`}>
      <p className="flex items-baseline justify-between gap-sm text-label-lg">
        {several && <span className="font-semibold text-on-surface">{name}</span>}
        <span className="text-label-md text-on-surface-variant">{t.ended ? "Done" : t.dealt ? "Playing" : "Getting ready"}</span>
      </p>
      <ul className="flex flex-wrap gap-x-md gap-y-xs">
        {t.players.map((id) => {
          const p = person(id);
          const won = t.ended && t.winner_id === id;
          return (
            <li key={id} className={`flex items-center gap-xs text-body-md ${won ? "font-semibold text-primary" : t.ended ? "text-on-surface-variant" : "text-on-surface"}`}>
              <Avatar src={p?.avatar_url ?? null} name={p?.name ?? "Guest"} size={24} />{id === me ? "You" : p?.name ?? "Left"}{won && <Trophy size={14} aria-label="won" />}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

function StartsAt({ at, offset }: { at: string; offset: number }) {
  const left = () => Math.max(0, Math.ceil((Date.parse(at) - (Date.now() + offset)) / 1000));
  const [s, setS] = useState(left);
  useEffect(() => {
    const t = setInterval(() => setS(left()), 200);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- left() reads exactly these
  }, [at, offset]);
  return <span className="text-label-lg font-semibold tabular-nums text-primary" role="timer">{s > 0 ? `Starts in ${s}` : "Starting…"}</span>;
}
