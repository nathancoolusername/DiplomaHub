"use client";

import { Check, Crown, Pencil } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { Bubbles } from "@/components/deadline/Reactions";
import { PlayerMenu } from "@/components/deadline/PlayerMenu";
import { PenMark } from "@/components/home/marked/pen";
import type { Reaction } from "@/lib/deadline/types";
import { BUSY_PHASES, type Person, type RoomActions, type RoomState } from "@/lib/room/types";
import "./room.css";

/** Who sits where: you at the bottom, then clockwise in the order people joined. */
export function seating(people: Person[], me: string) {
  const at = people.findIndex((p) => p.user_id === me);
  const round = at < 0 ? people : [...people.slice(at), ...people.slice(0, at)];
  const n = round.length;
  const side = n < 4 ? 0 : n <= 6 ? 1 : n <= 10 ? 2 : n <= 14 ? 3 : 4;
  // An odd number along the bottom puts you in the middle of it (there's room for that up to 16).
  const half = Math.max(1, Math.floor((n - 2 * side) / 2));
  const bottom = half % 2 || half > 4 ? half : half - 1;
  const top = n - 2 * side - bottom;
  // Clockwise from you: the rest of the bottom edge to your left, up the left
  // side, along the top, down the right side, and back along the bottom.
  const left = Math.floor((bottom - 1) / 2);
  let i = 0;
  const take = (k: number) => round.slice(i, (i += k));
  const [you, bl, l, t, r, br] = [take(1), take(left), take(side), take(top), take(side), take(bottom - 1 - left)];
  return { top: t, right: r, bottom: [...bl.reverse(), ...you, ...br.reverse()], left: l.reverse() };
}

type SeatProps = { state: RoomState; reactions: Reaction[]; actions: Pick<RoomActions, "mute" | "kick"> };

/** One person: their picture, a badge for what they're doing, their name and tonight's score. */
export function Seat({ p, size, name = true, above = false, state, reactions, actions }: SeatProps & { p: Person; size: number; name?: boolean; /** Name over the picture (the far side of the table). */ above?: boolean }) {
  const { room, me, mine } = state;
  const isMe = p.user_id === me;
  const race = room.phase === "race";
  const asking = (BUSY_PHASES.includes(room.phase) || room.phase === "review") && p.here;
  const done = asking && p.answered;
  const doing = !p.here ? "away" : race ? (p.place ? `place ${p.place}` : `${p.n ?? 0} so far`) : done ? "done" : asking ? "still working" : "";
  return (
    <div className={`relative flex ${above ? "flex-col-reverse" : "flex-col"} items-center text-center transition-opacity ${p.here ? "" : "opacity-45"}`} style={{ width: name ? Math.max(size + 22, 60) : size }}>
      <PlayerMenu player={p} enabled={room.host_id === me && !isMe} actions={actions}>
        <span className="relative block">
          <Avatar src={p.avatar_url} name={p.name} size={size}
            className={`ring-2 ring-offset-2 ring-offset-surface-container-lowest ${done ? "ring-primary" : "ring-transparent"}`} />
          {room.host_id === p.user_id && (
            <span title="Host" className={`absolute rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface ${name ? "-left-1.5 -top-1.5 p-0.5" : "-left-1 -top-1 p-px"}`}><Crown size={name ? 11 : 9} aria-hidden="true" /></span>
          )}
          {/* On a phone's small seats there's only room to say who's done. */}
          {race && p.here && (
            <span className={`absolute flex ${name ? "-right-2 -bottom-1 h-[20px] min-w-[20px] text-[11px]" : "-right-1.5 -bottom-1 h-4 min-w-4 text-[9px]"} items-center justify-center rounded-full border px-1 font-bold tabular-nums ${p.place ? "border-pen bg-pen text-surface" : done ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-container-lowest text-on-surface"}`} aria-hidden="true">
              {p.place ? `#${p.place}` : p.n ?? 0}
            </span>
          )}
          {asking && !race && (name || done) && (
            <span className={`absolute flex ${name ? "-right-1.5 -bottom-1 h-[18px] w-[18px]" : "-right-1 -bottom-1 h-3.5 w-3.5"} items-center justify-center rounded-full border ${done ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-container-lowest text-on-surface-variant"}`} aria-hidden="true">
              {done ? <Check size={name ? 11 : 9} strokeWidth={3.5} /> : <Pencil size={10} className="rm-write" />}
            </span>
          )}
          {/* Only ever on your own seat: a missing tick elsewhere would say who got it wrong. */}
          {isMe && room.phase === "answer" && mine?.correct && <span className="absolute -right-3 -top-2"><PenMark right size={name ? 26 : 22} /></span>}
          <Bubbles reactions={reactions.filter((r) => r.user_id === p.user_id)} />
        </span>
      </PlayerMenu>
      {name && (
        <span className={`${above ? "mb-1.5" : "mt-1.5"} max-w-full truncate text-label-sm leading-tight ${isMe ? "font-semibold text-primary" : "text-on-surface"}`}>
          {isMe ? "You" : p.name.split(" ")[0]}
        </span>
      )}
      {name && p.score > 0 && !BUSY_PHASES.includes(room.phase) && <span className="text-label-sm leading-tight tabular-nums text-on-surface-variant">{p.score} {p.score === 1 ? "pt" : "pts"}</span>}
      <span className="sr-only">{!name && (isMe ? "You" : p.name)} {p.guest && "(guest)"} {doing}</span>
    </div>
  );
}

/** Laptop: everyone round one table, with whatever's happening in the middle of it. */
export function Table({ children, ...seat }: SeatProps & { children: React.ReactNode }) {
  const { players, me } = seat.state;
  const n = players.length;
  const size = n <= 6 ? 54 : n <= 12 ? 46 : 38;
  const s = seating(players, me);
  const row = (list: Person[], above = false) => list.map((p) => <Seat key={p.user_id} p={p} size={size} above={above} {...seat} />);
  const tuck = size * 0.45; // how far each picture sits over the table's edge
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)_auto]" aria-label={`${n} at the table`}>
      <div className="relative z-10 col-start-2 flex items-end justify-evenly px-16" style={{ marginBottom: -tuck }}>{row(s.top, true)}</div>
      <div className="relative z-10 col-start-1 row-start-2 flex min-w-4 flex-col items-center justify-evenly py-10" style={{ marginRight: -size * 0.3 }}>{row(s.left)}</div>
      <div className="rm-table col-start-2 row-start-2 flex min-h-[22rem] items-center justify-center" style={{ padding: `${tuck + 34}px ${Math.max(34, tuck + 26)}px` }}>
        <div className="w-full max-w-[44rem]">{children}</div>
      </div>
      <div className="relative z-10 col-start-3 row-start-2 flex min-w-4 flex-col items-center justify-evenly py-10" style={{ marginLeft: -size * 0.3 }}>{row(s.right)}</div>
      <div className="relative z-10 col-start-2 row-start-3 flex items-start justify-evenly px-16" style={{ marginTop: -tuck }}>{row(s.bottom)}</div>
    </div>
  );
}

/** Phone: the same people as a strip. Small and nameless once a question is open, so the question gets the screen. */
export function Strip({ compact, ...seat }: SeatProps & { compact: boolean }) {
  const { players, me } = seat.state;
  const people = [...players].sort((a, b) => Number(b.user_id === me) - Number(a.user_id === me));
  return (
    <div className={`flex flex-wrap justify-center ${compact ? "gap-x-2.5 gap-y-2" : "gap-x-1 gap-y-3"}`} aria-label={`${players.length} in the room`}>
      {people.map((p) => <Seat key={p.user_id} p={p} size={compact ? (players.length > 10 ? 25 : 30) : players.length > 12 ? 38 : 46} name={!compact} {...seat} />)}
    </div>
  );
}
