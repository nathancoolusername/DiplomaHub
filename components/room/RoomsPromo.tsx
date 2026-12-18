import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { card, h3, press, sm } from "@/components/design/kit";
import { Avatar } from "@/components/avatar";
import { subjectById } from "@/lib/catalog";
import type { OpenRoom } from "@/lib/data";
import { RoomStart } from "./RoomStart";
import "./room.css";

const AROUND = ["Maya", "Leo", "Sofia", "Omar", "Ines", "Priya", "Noor", "Hugo"];

/** The table, drawn small: people round it, one question in the middle. Decorative. */
export function MiniTable({ className = "" }: { className?: string }) {
  const seat = (n: string, style: React.CSSProperties) => (
    <span key={n} className="absolute -translate-x-1/2 -translate-y-1/2" style={style}><Avatar src={null} name={n} size={34} /></span>
  );
  return (
    <div className={`relative h-48 w-full max-w-[19rem] ${className}`} aria-hidden="true">
      <div className="rm-mini absolute inset-x-5 inset-y-6 flex items-center justify-center">
        <div className="flex w-36 flex-col gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-sm py-sm">
          <span className="h-1.5 w-4/5 rounded-full bg-on-surface/60" />
          <span className="h-1.5 w-3/5 rounded-full bg-on-surface/30" />
          {[0, 1, 2].map((i) => <span key={i} className={`h-3.5 rounded border ${i === 1 ? "border-secondary bg-secondary-container" : "border-outline-variant"}`} />)}
        </div>
      </div>
      {AROUND.slice(0, 3).map((n, i) => seat(n, { left: `${24 + i * 26}%`, top: "13%" }))}
      {seat(AROUND[3], { left: "95%", top: "50%" })}
      {AROUND.slice(4, 7).map((n, i) => seat(n, { left: `${24 + i * 26}%`, top: "87%" }))}
      {seat(AROUND[7], { left: "5%", top: "50%" })}
    </div>
  );
}

/** Rooms open right now in your squads: one tap to sit down. */
export function OpenRooms({ rooms }: { rooms: OpenRoom[] }) {
  if (!rooms.length) return null;
  return (
    <ul className="flex flex-col gap-xs" aria-label="Rooms open now">
      {rooms.map((r) => (
        <li key={r.code} className="flex flex-wrap items-center justify-between gap-sm rounded-lg bg-primary/10 px-md py-sm">
          <span className="text-body-md text-on-surface">
            <strong className="font-semibold">{r.squad ?? r.host ?? "A friend"}</strong> has a room open: {r.people} in it
            {r.phase !== "lobby" && r.phase !== "results" && r.subject_id ? `, doing ${subjectById(r.subject_id)?.shortName ?? "a round"}` : ""}
          </span>
          <Link href={`/room/${r.code}`} className={`${press} ${sm}`}>Join</Link>
        </li>
      ))}
    </ul>
  );
}

/** Rooms on Home and Games: what it is, open one, or type a code. */
export function RoomsHero({ rooms = [], canOpen }: { rooms?: OpenRoom[]; canOpen: boolean }) {
  return (
    <section className={`${card} grid items-center gap-lg overflow-hidden p-lg md:grid-cols-[1fr_19rem] lg:px-xl`} aria-labelledby="rooms-hero">
      <div className="flex min-w-0 flex-col gap-md">
        <div className="flex flex-col gap-xs">
          <h2 id="rooms-hero" className={h3}><Link href="/room" className="hover:text-primary">Rooms: do it with friends, live</Link></h2>
          <p className="max-w-[46ch] text-body-md text-on-surface-variant">2 to 20 people round one table, so a whole class fits. Same questions, same time. Mark each other&apos;s answers, race through flags, or play Deadline.</p>
        </div>
        <OpenRooms rooms={rooms} />
        <RoomStart canOpen={canOpen} bare />
      </div>
      <MiniTable className="mx-auto max-md:hidden" />
    </section>
  );
}

/** One line to a room, wherever someone has just practised or played alone. */
export function RoomsLink({ title = "Do it with friends, live", text = "The same questions at the same time, 2 to 20 people.", className = "" }: { title?: string; text?: string; className?: string }) {
  return (
    <Link href="/room" className={`${card} group flex items-center gap-md px-lg py-md transition-colors hover:border-on-surface-variant ${className}`}>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary" aria-hidden="true"><Users size={18} /></span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-on-surface group-hover:text-primary">{title}</span>
        <span className="block text-label-md text-on-surface-variant">{text}</span>
      </span>
      <ChevronRight size={18} className="shrink-0 text-on-surface-variant" aria-hidden="true" />
    </Link>
  );
}
