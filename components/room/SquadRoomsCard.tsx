import Link from "next/link";
import { Users } from "lucide-react";
import { press, sm } from "@/components/design/kit";
import { subjectById } from "@/lib/catalog";
import type { SquadRoom } from "@/lib/data";
import { SquadRoomButton } from "./RoomStart";

/** On a squad's page: its rooms that are open now (one tap to sit down), and Open a room. */
export function SquadRoomsCard({ squadId, rooms }: { squadId: string; rooms: SquadRoom[] }) {
  return (
    <section className="rounded-lg border border-outline-variant bg-surface-container-lowest p-lg flex flex-col gap-md" aria-labelledby="sq-rooms">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <h2 id="sq-rooms" className="inline-flex items-center gap-xs font-semibold tracking-[-0.02em] text-headline-md text-on-surface">
          <Users size={20} className="text-primary" aria-hidden="true" />Practise together
        </h2>
        <SquadRoomButton squadId={squadId} />
      </div>
      {rooms.length > 0 ? (
        <ul className="flex flex-col gap-xs" aria-label="Rooms open now">
          {rooms.map((r) => (
            <li key={r.code} className="flex flex-wrap items-center justify-between gap-sm rounded-lg bg-primary/10 px-md py-sm">
              <span className="text-body-md text-on-surface">
                <strong className="font-semibold">{r.host ?? "Someone"}</strong>&apos;s room, {r.people} in it
                {r.phase === "question" || r.phase === "answer" ? `, doing ${(r.subject_id && subjectById(r.subject_id)?.shortName) ?? "a round"}` : ""}
              </span>
              <Link href={`/room/${r.code}`} className={`${press} ${sm}`}>Join</Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-md text-on-surface-variant">Practice rounds, races and Deadline, all at once, round one table. Open a room and it shows up here for your squad.</p>
      )}
    </section>
  );
}
