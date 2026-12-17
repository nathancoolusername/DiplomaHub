import Link from "next/link";
import { ChevronRight, Users } from "lucide-react";
import { card, more } from "@/components/design/kit";
import { SquadRoomButton } from "@/components/room/RoomStart";

/** Under Open a room: your squads (a room opened for one shows on its page for everyone in it), or what squads are. */
export function SquadsBox({ squads }: { squads: { id: string; name: string; members: number }[] | null }) {
  return (
    <section className={`${card} flex flex-col gap-sm p-lg`}>
      <div className="flex items-baseline justify-between gap-md">
        <h2 className="text-body-lg font-semibold text-on-surface">{squads ? "Your squads" : "Squads"}</h2>
        {squads && <Link href="/squads" className={`${more} shrink-0`}>Squads →</Link>}
      </div>
      {squads && squads.length > 0 ? (
        <>
          <p className="text-body-md text-on-surface-variant">Open a room for a squad and it shows on the squad&apos;s page, so everyone in it can sit down.</p>
          <ul className="flex flex-col divide-y divide-outline-variant border-t border-outline-variant">
            {squads.slice(0, 4).map((s) => (
              <li key={s.id} className="flex items-center gap-sm py-sm">
                <Link href={`/squads/${s.id}`} className="group flex min-w-0 flex-1 items-center gap-sm">
                  <Users size={16} className="shrink-0 text-primary" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate text-body-md font-semibold text-on-surface group-hover:text-primary">{s.name}</span>
                    <span className="block text-label-md text-on-surface-variant">{s.members} member{s.members === 1 ? "" : "s"}</span>
                  </span>
                </Link>
                <SquadRoomButton squadId={s.id} label="Open" quiet />
              </li>
            ))}
          </ul>
          {squads.length > 4 && <Link href="/squads" className={more}>All {squads.length} squads <ChevronRight size={14} className="inline" aria-hidden="true" /></Link>}
        </>
      ) : (
        <p className="text-body-md text-on-surface-variant">
          A squad is your group of friends: a weekly board, and rooms that show up for all of you.{" "}
          <Link href="/squads" className="font-semibold text-primary hover:underline">{squads ? "Make or join one" : "See Squads"}</Link>.
        </p>
      )}
    </section>
  );
}
