import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getSquadBoard, getSquadDeadline, getSquadPage, getSquadRooms, getSquadShelf, getUserSubjects } from "@/lib/data";
import { SquadBoardView } from "@/components/squads/SquadBoardView";
import { SquadHard, SquadLeagueRow, SquadQuest, SquadSessions, SquadTests } from "@/components/squads/SquadExtras";
import { SquadShelf } from "@/components/squads/SquadShelf";
import { SquadRoomsCard } from "@/components/room/SquadRoomsCard";
import { SquadDeadlineCard } from "@/components/deadline/SquadDeadlineCard";

export const metadata: Metadata = { title: "Squad", robots: { index: false } };

export default async function SquadPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ period?: string }> }) {
  const [{ id }, { period }] = await Promise.all([params, searchParams]);
  if (!(await getCurrentUserId())) redirect(`/login?next=/squads/${id}`);
  const [board, shelf, deadline, rooms, more, subjects] = await Promise.all([getSquadBoard(id, period === "all" ? "all" : "week"), getSquadShelf(id), getSquadDeadline(id), getSquadRooms(id), getSquadPage(id), getUserSubjects().catch(() => [])]);
  if (!board) notFound();

  return (
    <div className="dh-page-bg bg-surface-container-low min-h-full">
      <div className="max-w-[860px] mx-auto px-md py-xl flex flex-col gap-lg">
        <Link href="/squads" className="self-start inline-flex items-center gap-xs text-label-md font-semibold text-on-surface-variant hover:text-primary">
          <ArrowLeft size={14} aria-hidden="true" /> Your squads
        </Link>
        <SquadBoardView
          board={board}
          noted={more?.noted ?? null}
          after={
            <>
              {more && <SquadHard squadId={board.id} hard={more.hard} />}
              {more && <SquadTests squadId={board.id} tests={more.tests} share={more.shareTests} />}
              {more && <SquadLeagueRow squadId={board.id} league={more.league} isOwner={board.isOwner} name={board.name} />}
              {/* Deadline is in the rooms now: this shows open games and wins, when there are any. */}
              {deadline && (!rooms || deadline.rooms.length > 0 || [...deadline.wins.values()].some((w) => w.all > 0)) && <SquadDeadlineCard squadId={board.id} deadline={deadline} members={board.members} />}
              <SquadShelf squadId={board.id} items={shelf} isOwner={board.isOwner} />
            </>
          }
        >
          {rooms && <SquadRoomsCard squadId={board.id} rooms={rooms} />}
          {more && <SquadSessions squadId={board.id} sessions={more.sessions} subjects={subjects.map((s) => s.subject.id)} />}
          {more && <SquadQuest members={board.members} />}
        </SquadBoardView>
      </div>
    </div>
  );
}
