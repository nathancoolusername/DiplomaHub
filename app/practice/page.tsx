import Link from "next/link";
import { BarChart3, Library } from "lucide-react";
import { getAllSubjects, getMyStanding, getMySubjectRequests, getPastSets, getSavedSets, subjectRequestKey, getPendingHints, getRecentSessions, getStrengthMaps, getSubjectsWithQuestions, getUsage, getUserSubjects, getViewer, getMyStreak, syncStreakTimeZone, getDeskNotes } from "@/lib/data";
import { DeskNotes } from "@/components/desk-notes/DeskNotes";
import { StreakCard } from "@/components/practice/StreakCard";
import { Greeting } from "@/components/shared/Greeting";
import { UsageBanner } from "@/components/shared/UsageBanner";
import { StrengthCarousel } from "@/components/shared/strength/StrengthCarousel";
import { SubjectCard } from "@/components/practice/overview/SubjectCard";
import { ChangeSubjects } from "@/components/practice/overview/ChangeSubjects";
import { ExtraClasses } from "@/components/practice/overview/ExtraClasses";
import { PickUpCard } from "@/components/shared/PickUpCard";
import { links } from "@/lib/practice/links";
import { PastSets } from "@/components/shared/PastSets";
import { RankCard } from "@/components/leaderboard/RankCard";
import { CodeFromLink } from "@/components/practice/overview/CodeFromLink";
import { CodesLink } from "@/components/codes/CodesLink";
import { kicker, pressQuiet, sm } from "@/components/design/kit";
import { RoomsLink } from "@/components/room/RoomsPromo";
import "@/components/design/desk.css";

// Practice: usage at the top, unfinished sets, their subjects, strength maps, extra classes, past sets.
export default async function PracticePage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  // From a share link (/join/CODE): open Enter a code, filled in.
  const { code } = await searchParams;
  const linkCode = typeof code === "string" && /^[A-HJ-NP-Z2-9]{5,6}$/i.test(code) ? code.toUpperCase() : null;
  const [viewer, subjects, maps, usage, catalog, hints, sessions, pastSets, standing, practiceIds, requests, savedSets, streak, deskNotes] = await Promise.all([
    getViewer(),
    getUserSubjects(),
    getStrengthMaps(),
    getUsage(),
    getAllSubjects(),
    getPendingHints(),
    getRecentSessions(3),
    getPastSets({ limit: 5 }),
    getMyStanding("week").catch(() => null), // null until the leaderboard migration runs
    getSubjectsWithQuestions().catch(() => null), // subjects with practice questions
    getMySubjectRequests().catch(() => [] as string[]), // empty until migration 18 runs
    getSavedSets().catch(() => []),
    // Time zone first, so the streak's "today" is the student's own day.
    syncStreakTimeZone().then(() => getMyStreak()),
    getDeskNotes().catch(() => null), // null before migration 20270118120000
  ]);

  const core = subjects.filter((s) => s.isCore);
  const extras = subjects.filter((s) => !s.isCore);
  const taken = new Set(subjects.map((s) => s.subject.id));
  const mapFor = (id: string) => maps.find((m) => m.subject.id === id) ?? null;

  return (
    <div className="paper-desk min-h-[calc(100vh-4rem)]">
    <div className="max-w-[1200px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-xl">
      <div className="flex flex-col gap-1">
        <p className={kicker}>Practice</p>
        <Greeting firstName={viewer.firstName} variant="practice" />
      </div>

      <UsageBanner usage={usage} isPro={viewer.isPro} />

      {/* Streak and rank side by side: a slim row, so the subjects come up sooner. */}
      {(streak || standing) && (
        <div className={`grid gap-md items-center ${streak && standing ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)]" : ""}`}>
          {streak && <StreakCard streak={streak} />}
          {standing && <RankCard standing={standing} />}
        </div>
      )}

      <RoomsLink title="Practise with friends, live" text="Open a room: everyone gets the same question at the same time, 2 to 20 people." />

      {/* Same notes as on Home and the Hub. */}
      {deskNotes && <DeskNotes initial={deskNotes} page="practice" />}

      {/* Same list as the Hub's; hidden until there's something to pick up. */}
      {sessions.length > 0 && <PickUpCard sessions={sessions} />}

      <section className="flex flex-col gap-md" aria-labelledby="your-subjects">
        <div className="flex flex-wrap items-end justify-between gap-x-md gap-y-sm">
          <h2 id="your-subjects" className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">
            Your subjects
          </h2>
          <div className="flex flex-wrap items-center gap-sm">
            <Link
              href={links.sets()}
              className={`${pressQuiet} ${sm}`}
            >
              <Library size={16} aria-hidden="true" />
              Your sets
              {savedSets.length > 0 && <span className="rounded-full bg-primary/10 text-primary px-1.5 text-label-sm tabular-nums">{savedSets.length}</span>}
            </Link>
            <Link href="/progress" className={`${pressQuiet} ${sm}`}>
              <BarChart3 size={16} aria-hidden="true" /> Progress
            </Link>
            <CodesLink />
            <ChangeSubjects core={core} catalog={catalog} practiceIds={practiceIds} />
          </div>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-md">
          {core.map((us) => (
            <SubjectCard
              key={us.subject.id}
              us={us}
              map={mapFor(us.subject.id)}
              hasPractice={!practiceIds || practiceIds.includes(us.subject.id)}
              requested={requests.includes(subjectRequestKey(us.subject.id, us.subject.name))}
            />
          ))}
        </div>
      </section>

      <StrengthCarousel maps={maps.filter((m) => core.some((c) => c.subject.id === m.subject.id) && (!practiceIds || practiceIds.includes(m.subject.id)))} title="Strength maps" hintPending={hints.includes("strength-map")} />

      <ExtraClasses extras={extras} maps={maps} catalog={catalog} taken={[...taken]} practiceIds={practiceIds} requests={requests} />

      {linkCode && <CodeFromLink code={linkCode} />}

      {pastSets.length > 0 && <PastSets
          sets={pastSets}
          showSubject
          note={
            <Link href={links.sets()} className="font-semibold text-primary hover:underline">
              All your sets
            </Link>
          }
        />}
    </div>
    </div>
  );
}
