import { notFound } from "next/navigation";
import type { SubjectId } from "@/lib/data/types";
import type { Metadata } from "next";
import type { SquadBoard } from "@/lib/data";
import { SquadBoardView } from "@/components/squads/SquadBoardView";
import { FriendNotes } from "@/components/squads/FriendNotes";
import { SquadHard, SquadLeagueRow, SquadLeagueTable, SquadQuest, SquadSessions, SquadTests } from "@/components/squads/SquadExtras";
import { SquadRoomsCard } from "@/components/room/SquadRoomsCard";
import { SquadShelf } from "@/components/squads/SquadShelf";
import { SquadsCard } from "@/components/home/pro-home/SquadsCard";
import { MarksWonBackCard } from "@/components/progress/MarksWonBackCard";

export const metadata: Metadata = { title: "Squads (dev)", robots: { index: false } };

// Dev-only: a sample squad board, the Home card and the Progress card, with no
// sign-in or migrations. The buttons call the real actions, so they fail here.
const t = (subjectId: string, subjectName: string, subtopicCode: string, topic: string) => ({ subjectId: subjectId as SubjectId, subtopicCode, subjectName, topic });

export default async function SquadsPreview({ searchParams }: { searchParams: Promise<{ period?: string; empty?: string }> }) {
  const q = await searchParams;
  const all = q.period === "all";
  /** /dev/squads?empty=1: a squad with nothing in it yet. */
  const empty = !!q.empty;
  // eslint-disable-next-line react-hooks/purity -- dev demo, rendered once
  const now = Date.now();
  if (process.env.NODE_ENV === "production") notFound();
  const board: SquadBoard = {
    id: "00000000-0000-4000-8000-000000000000",
    name: "The Paper 2 Survivors",
    code: "K7MPXR",
    isOwner: true,
    period: all ? "all" : "week",
    weekStart: new Date().toISOString(),
    members: [
      { userId: "a", displayName: "Maya", avatarUrl: null, isMe: false, isOwner: false, points: all ? 1840 : 142, wonBack: all ? 96 : 11, resetDone: true, resets: 6, practised: all ? [] : [t("chemistry", "Chemistry", "C.3", "Organic mechanisms"), t("biology", "Biology", "C1.1", "Enzymes")], ffToday: { score: 41, seconds: 133 }, ffTotal: all ? 312 : 118, ffGames: all ? 8 : 3, flagsBest: 141, questionsWeek: 61, wonWeek: 11 },
      { userId: "b", displayName: "Nathan", avatarUrl: null, isMe: true, isOwner: true, points: all ? 2210 : 118, wonBack: all ? 120 : 9, resetDone: true, resets: 7, practised: all ? [] : [t("physics", "Physics", "C.1", "Simple harmonic motion"), t("math_aa", "Maths AA", "5.10", "Integration")], ffToday: { score: 45, seconds: 98 }, ffTotal: all ? 355 : 131, ffGames: all ? 8 : 3, flagsBest: null, questionsWeek: 48, wonWeek: 9 },
      { userId: "c", displayName: "Leo", avatarUrl: null, isMe: false, isOwner: false, points: all ? 960 : 87, wonBack: all ? 40 : 4, resetDone: false, resets: 2, practised: all ? [] : [t("economics", "Economics", "2.4", "Price elasticity of demand")], ffToday: null, ffTotal: all ? 201 : 74, ffGames: all ? 6 : 2, flagsBest: 78, questionsWeek: 30, wonWeek: 4 },
      { userId: "d", displayName: "Aarav", avatarUrl: null, isMe: false, isOwner: false, points: all ? 410 : 40, wonBack: all ? 18 : 2, resetDone: true, resets: 3, practised: [], ffToday: { score: 33, seconds: 260 }, ffTotal: all ? 150 : 33, ffGames: all ? 5 : 1, flagsBest: 197, questionsWeek: 12, wonWeek: 2 },
      { userId: "e", displayName: "Sofia", avatarUrl: null, isMe: false, isOwner: false, points: all ? 35 : 0, wonBack: 0, resetDone: false, resets: 0, practised: [], ffToday: null, ffTotal: 0, ffGames: 0, flagsBest: null, questionsWeek: 0, wonWeek: 0 },
    ],
  };
  return (
    <div className="dh-page-bg bg-surface-container-low min-h-full">
      <div className="max-w-[860px] mx-auto px-md py-xl flex flex-col gap-lg">
        <p className="text-label-sm text-on-surface-variant">Dev preview · sample squad · buttons don&apos;t work here</p>
        <FriendNotes notes={empty ? [] : [
          { id: "n1", body: "Physics at 6, bring the data booklet", colour: "yellow", from: "Maya", createdAt: new Date(now).toISOString() },
          { id: "n2", body: "You still have my calculator.", colour: "blue", from: "Leo", createdAt: new Date(now).toISOString() },
        ]} />
        <SquadBoardView
          board={board}
          noted={empty ? [] : ["c"]}
          after={
            <>
              <SquadHard squadId={board.id} hard={empty ? [] : [
                { subjectId: "chemistry", topicCode: "S3", subjectName: "Chemistry", name: "Functional groups", right: 3, answers: 14 },
                { subjectId: "physics", topicCode: "C", subjectName: "Physics", name: "Standing waves", right: 5, answers: 12 },
              ]} />
              <SquadTests squadId={board.id} share={!empty} tests={empty ? [] : [
                { userId: "c", name: "Leo", mock: false, subject: "Physics", startAt: new Date(now + 4 * 86_400_000).toISOString() },
                { userId: "a", name: "Maya", mock: true, subject: "Chemistry", startAt: new Date(now + 9 * 86_400_000).toISOString() },
              ]} />
              <SquadLeagueRow squadId={board.id} name={board.name} isOwner league={empty ? { on: false, hidden: false, place: null, score: null, active: null } : { on: true, hidden: false, place: 3, score: 486, active: 4 }} />
            </>
          }
        >
          <SquadRoomsCard squadId={board.id} rooms={empty ? [] : [{ code: "K7MP", host: "Maya", people: 4, phase: "question", subject_id: "chemistry" }]} />
          <SquadSessions squadId={board.id} subjects={["physics"]} sessions={empty ? [] : [
            { id: "x1", startsAt: new Date(now + 26 * 3600_000).toISOString(), minutes: 45, subjectId: "chemistry" as SubjectId, note: "Paper 2, the organic half", by: "Maya", canCancel: false, going: true, people: board.members.slice(0, 4).map((m) => ({ userId: m.userId, name: m.displayName, avatarUrl: null })) },
            { id: "x2", startsAt: new Date(now + 5 * 60_000).toISOString(), minutes: 30, subjectId: null, note: null, by: "Nathan", canCancel: true, going: false, people: [] },
          ]} />
          <SquadQuest members={board.members} />
        </SquadBoardView>
        <SquadLeagueTable period={board.period} league={{ squads: 4, lastWinner: empty ? null : { name: "Mock Trial and Error", score: 702 }, rows: empty ? [] : [
          { name: "Mock Trial and Error", score: 611, place: 1, mine: false }, { name: "Sig Figs", score: 520, place: 2, mine: false }, { name: board.name, score: 486, place: 3, mine: true }, { name: "HL by Accident", score: 120, place: 4, mine: false },
        ] }} />
        <SquadShelf
          squadId={board.id}
          isOwner
          items={[
            { id: "s1", code: "K7MPX", resourceId: null, subjectTag: null, typeTag: null, type: "practice_set", title: "Organic mechanisms: 10 tricky ones", note: "These came up in our mock", createdAt: new Date(now - 2 * 3600_000).toISOString(), sharedBy: "Maya", isMine: false, ownCode: false, added: false, uses: 3, subjectName: "Chemistry", questions: 10, kind: null, startsAt: null, count: null },
            { id: "s4", code: null, resourceId: "0b57eb1a-20d4-45f0-bed5-d8e8bbe67878", subjectTag: "Chemistry", typeTag: "Exemplar - IA", type: "resource", title: "Chemistry IA exemplar: rates of reaction (7)", note: "Super useful for the method section", createdAt: new Date(now - 5 * 3600_000).toISOString(), sharedBy: "Aarav", isMine: false, ownCode: false, added: false, uses: 0, subjectName: null, questions: null, kind: null, startsAt: null, count: null },
            { id: "s2", code: "T4QWB", resourceId: null, subjectTag: null, typeTag: null, type: "hub_item", title: "Physics test: waves", note: null, createdAt: new Date(now - 26 * 3600_000).toISOString(), sharedBy: "Leo", isMine: false, ownCode: false, added: true, uses: 4, subjectName: "Physics", questions: null, kind: "test", startsAt: new Date(now + 4 * 86_400_000).toISOString(), count: null },
            { id: "s3", code: "M4HQB", resourceId: null, subjectTag: null, typeTag: null, type: "hub_set", title: "Mocks timetable", note: "All 14 papers with times", createdAt: new Date(now - 3 * 86_400_000).toISOString(), sharedBy: "Nathan", isMine: true, ownCode: true, added: false, uses: 2, subjectName: null, questions: null, kind: null, startsAt: new Date(now + 20 * 86_400_000).toISOString(), count: 14 },
          ]}
        />
        <h2 className="pt-lg border-t border-outline-variant text-label-md font-semibold text-on-surface">On Home</h2>
        <SquadsCard squads={[{ id: board.id, name: board.name, members: 5, isOwner: true, myRank: 2, myPoints: 118, leader: "Maya", leaderIsMe: false }]} />
        <SquadsCard squads={[]} />
        <h2 className="pt-lg border-t border-outline-variant text-label-md font-semibold text-on-surface">On Progress</h2>
        <MarksWonBackCard
          data={{
            wonSince: 9,
            wonTotal: 41,
            open: 17,
            bySubtopic: [
              { subjectId: "physics", subjectName: "Physics", subtopicCode: "C.1", name: "Simple harmonic motion", won: 6, open: 5 },
              { subjectId: "economics", subjectName: "Economics", subtopicCode: "2.4", name: "Price elasticity of demand", won: 7, open: 3 },
              { subjectId: "math_aa", subjectName: "Maths AA", subtopicCode: "5.10", name: "Integration by substitution", won: 4, open: 2 },
            ],
          }}
        />
      </div>
    </div>
  );
}
