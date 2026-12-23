import { Suspense } from "react";
import Link from "next/link";
import { ProNudge } from "@/components/pro/ProNudge";
import { CalendarDays, Dumbbell } from "lucide-react";
import type { ExamSession } from "@/lib/data/types";
import type { HubItem } from "@/components/hub/mock-data";
import { getBroBrief, getDeskNotes, getDoneWeeks, getFriendNotes, getMyOpenRooms, getMySquads, getExamSession, getGettingStarted, getMyStanding, getNextTimedItem, getPendingHints, getSharingStats, getStrengthMaps, getSuggestions, getViewer, getMyStreak, getMyGameStreaks, getExamSessions, needsOnboarding } from "@/lib/data";
import { countMyReviewProjects, getMyFreeReviews } from "@/lib/data/supabase/reviews";
import { links } from "@/lib/practice/links";
import { Greeting } from "@/components/shared/Greeting";
import { Countdown } from "@/components/shared/Countdown";
import { SuggestionCard } from "@/components/shared/SuggestionCard";
import { suggestionGridCols } from "@/components/shared/suggestion-grid";
import { StrengthCarousel } from "@/components/shared/strength/StrengthCarousel";
import { BroButton } from "@/components/shared/bro/BroButton";
import { ReviewCard } from "./ReviewCard";
import { OralCard } from "@/components/oral/OralCard";
import DashboardNextDays from "@/components/home/dashboard-next-days";
import { GettingStartedCard } from "./GettingStartedCard";
import { SetupCard } from "./SetupCard";
import { ResetBanner } from "@/components/reset/ResetBanner";
import { WrappedHomeCard } from "@/components/wrapped/WrappedHomeCard";
import { SquadsCard } from "./SquadsCard";
import { GamesCard } from "./GamesCard";
import { FriendNotes } from "@/components/squads/FriendNotes";
import { RoomsHero } from "@/components/room/RoomsPromo";
import { RankCard } from "@/components/leaderboard/RankCard";
import { GameStreakLinks } from "@/components/games/GameStreak";
import { StreakCard } from "@/components/practice/StreakCard";
import { MidnightPromo } from "./MidnightPromo";
import { CodesCard } from "./CodesCard";
import { AmbassadorHomeCard } from "./AmbassadorHomeCard";
import { HomeNudge } from "./HomeNudge";
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { DeskNotes } from "@/components/desk-notes/DeskNotes";
import { InstallCard } from "@/components/install/InstallCard";
import { Bone } from "@/components/shared/Skeleton";
import { MypHomeCard } from "@/components/myp/MypHomeCard";
import { kicker, press, pressQuiet, sm } from "@/components/design/kit";

/**
 * The DiplomaPro Home: what's coming and what to do about it, top to bottom.
 * "Next 3 days" is the existing dashboard section, fed the same data as
 * before; everything else reads from lib/data.
 */
/**
 * Home's own data. SignedInHome starts this together with its own queries
 * and passes the promise down, so the two batches run at once rather than
 * one after the other.
 */
export function loadDiplomaProHome() {
  // Two batches, both started now. The page draws as soon as `top` is in;
  // `lower` (below the fold) streams into its own Suspense boundary, so a
  // slow strength map or leaderboard never holds up the first screen.
  const top = Promise.all([
    getViewer(),
    getExamSession(),
    getNextTimedItem(),
    getSuggestions("home"),
    getGettingStarted(),
    getPendingHints(),
    getBroBrief().catch(() => null), // Pro: Bro's line under the greeting (cached)
    getDoneWeeks(), // Sunday Reset: weeks already planned (none before migration 50)
    getMyFreeReviews().catch(() => null), // free coursework reviews; null before migration 20270105120000
    countMyReviewProjects().catch(() => 0),
    getMyStreak(), // null before migration 20270113120000
    getDeskNotes().catch(() => null), // null before migration 20270118120000
    getMyOpenRooms(), // [] before migration 20270131120000
    getFriendNotes(), // [] before migration 20270201120000
    getMyGameStreaks(), // null before migration 20270202120000
    needsOnboarding(), // no exams or subjects yet: Home asks for them first
  ]);
  const lower = Promise.all([
    getStrengthMaps(),
    getMyStanding("week").catch(() => null), // null until the leaderboard migration runs
    getMySquads(), // [] before migration 52
  ]);
  // The codes card, further up than the rest of `lower`: its own small read, streamed on its own.
  const sharing = getSharingStats().catch(() => null); // null until migration 33 runs
  // Marked handled now; each is still awaited (and throws) where it's used.
  top.catch(() => {});
  lower.catch(() => {});
  return { top, lower, sharing };
}

/** The session on the set-up card: theirs if they've said, otherwise the next one. */
async function nextExams(own: ExamSession | null): Promise<{ label: string; days: number } | null> {
  const daysTo = (s: ExamSession) => Math.ceil((new Date(s.firstExamDate).getTime() - Date.now()) / 86_400_000);
  const s = own ?? (await getExamSessions().catch(() => [])).filter((x) => daysTo(x) > 0).sort((a, b) => daysTo(a) - daysTo(b))[0];
  return s && daysTo(s) > 0 ? { label: s.label, days: daysTo(s) } : null;
}

/** Codes, streamed in on its own so it never holds up the first screen. */
async function HomeCodes({ sharing }: { sharing: ReturnType<typeof loadDiplomaProHome>["sharing"] }) {
  return <CodesCard stats={await sharing} />;
}

/** Strength maps and With friends: below the fold, streamed in. */
async function HomeLower({ lower, hintPending }: { lower: ReturnType<typeof loadDiplomaProHome>["lower"]; hintPending: boolean }) {
  const [maps, standing, squads] = await lower;
  return (
    <>
      <StrengthCarousel maps={maps} hintPending={hintPending} />

      {/* With friends: where you stand, your squads. */}
      <section className="flex flex-col gap-md" aria-labelledby="home-friends">
        <h2 id="home-friends" className={kicker}>
          With friends
        </h2>
        <div className="grid gap-md lg:grid-cols-2 items-stretch">
          {standing && <RankCard standing={standing} />}
          <SquadsCard squads={squads} />
        </div>
      </section>
    </>
  );
}

/**
 * Shaped like HomeLower (carousel, With friends), so the page keeps
 * its height while it loads and nothing below jumps when it lands.
 */
function HomeLowerSkeleton() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-xl">
      <div className="flex flex-col gap-md">
        <Bone className="h-7 w-52" />
        <Bone sheet className="h-56" />
      </div>
      <div className="flex flex-col gap-md">
        <Bone className="h-4 w-24" />
        <div className="grid gap-md lg:grid-cols-2">
          <Bone sheet className="h-40" />
          <Bone sheet className="h-40" />
        </div>
      </div>
    </div>
  );
}

export async function DiplomaProHome({
  nextDaysItems,
  data,
  isMyp = false,
}: {
  nextDaysItems: HubItem[];
  data: ReturnType<typeof loadDiplomaProHome>;
  /** MYP students: their MYP page comes first. */
  isMyp?: boolean;
}) {
  const [viewer, session, nextItem, suggestions, gettingStarted, hints, brief, doneWeeks, freeReviews, reviewProjects, streak, deskNotes, openRooms, friendNotes, gameStreaks, unfinished] = await data.top;
  // Not set up yet: the set-up card leads, and parts with nothing in them wait until it's done.
  const settingUp = unfinished && !isMyp;
  const exams = settingUp ? await nextExams(session) : null;
  const moreSuggestions = suggestions[0]?.headline ? suggestions.slice(1) : suggestions;

  return (
    // Home sits on the desk (app/dashboard/page.tsx paints it, under the admin band too).
    <div>
      <div className="max-w-[1200px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-xl">
        {/* 1. Greeting (with the top suggestion in a line) + countdown */}
        <header className="flex flex-col md:flex-row md:items-start md:justify-between gap-lg">
          <div className="min-w-0 flex flex-col gap-1">
            <p className={kicker}>Home</p>
            <Greeting firstName={viewer.firstName} />
            <HomeNudge suggestion={suggestions[0]} broLine={brief?.nudge ?? null} />
          </div>
          {(!settingUp || nextItem) && <Countdown nextItem={nextItem} session={session} />}
        </header>

        {isMyp && <MypHomeCard />}

        {/* Time-sensitive, shown only when they apply: new-student checklist, the Sunday Reset. */}
        {settingUp ? <SetupCard exams={exams} /> : <GettingStartedCard progress={gettingStarted} />}
        <ResetBanner doneWeeks={doneWeeks} />
        {/* Phones and iPads, from the second visit, until it's installed or closed. */}
        <InstallCard where="home" minVisits={2} />

        {/* Do this next: the suggestions and the two ways in. */}
        {(!settingUp || moreSuggestions.length > 0) && (
          <section className="grid md:grid-cols-[1fr_auto] gap-sm items-stretch" aria-label="Suggestions">
            {/* The first suggestion is the line under the greeting; the cards are the next ones. */}
            <div className={`grid gap-md items-stretch ${suggestionGridCols(moreSuggestions.length)}`}>
              {moreSuggestions.map((s) => (
                <SuggestionCard key={s.id} suggestion={s} compact />
              ))}
            </div>
            <div className="flex md:flex-col gap-sm md:w-36">
              <Link
                href={links.practice()}
                className={`${press} ${sm} flex-1 justify-center`}
              >
                <Dumbbell size={18} aria-hidden="true" /> Practice
              </Link>
              <Link
                href={links.hub()}
                prefetch={false}
                className={`${pressQuiet} ${sm} flex-1 justify-center`}
              >
                <CalendarDays size={18} aria-hidden="true" /> Hub
              </Link>
            </div>
          </section>
        )}

        <FriendNotes notes={friendNotes} />

        {/* Their sticky notes (and Bro's): the same desk as on the Hub and Practice. */}
        {deskNotes && <DeskNotes initial={deskNotes} page="home" />}

        {/* Your week: what's due, then the streak. */}
        {(!settingUp || nextDaysItems.length > 0) && (
          <section className="flex flex-col gap-md" aria-label="Your week">
            <DashboardNextDays items={nextDaysItems} />
            {streak && <StreakCard streak={streak} />}
            {gameStreaks && <GameStreakLinks streaks={gameStreaks} />}
          </section>
        )}

        {/* Coursework review, mock orals and the games: up here, they're what students come back for. */}
        <div className={isMyp ? "" : "grid gap-md lg:grid-cols-2 items-stretch"}>
          <ReviewCard isPro={viewer.isPro} freeLeft={freeReviews?.open ? freeReviews.left : 0} hasProjects={reviewProjects > 0} />
          {!isMyp && <OralCard isPro={viewer.isPro} />}
        </div>
        <GamesCard />

        {/* Codes: got one from a friend, or share your own. */}
        <Suspense fallback={<Bone sheet className="h-24" />}>
          <div className="rise">
            <HomeCodes sharing={data.sharing} />
          </div>
        </Suspense>

        {/* Live rooms, with any your squads have open. */}
        <RoomsHero rooms={openRooms} canOpen />

        {/* The wrappers' `rise` brings each streamed part up as it lands (as on the signed-out homepage). */}
        <Suspense fallback={<HomeLowerSkeleton />}>
          <div className="rise flex flex-col gap-xl">
            <HomeLower lower={data.lower} hintPending={hints.includes("strength-map")} />
          </div>
        </Suspense>

        {/* Everything else, quieter: Pro, seasonal cards, ambassadors. Hidden when none of them
            shows (Pro, Midnight dismissed), so the page never ends on a bare heading. */}
        <section className="flex flex-col gap-md [&:not(:has(h2~:not(:empty)))]:hidden" aria-labelledby="home-more">
          <h2 id="home-more" className={kicker}>
            Also on DiplomaHub
          </h2>
          <ProNudge spot="home" title="Sit your language oral before it counts" body="DiplomaPro has mock orals in English, French, Spanish and German, your coursework marked, and Bro to talk to on every page." />
          <WrappedHomeCard />
          <Suspense fallback={null}>
            {/* empty:hidden: no gap left behind for everyone who isn't an ambassador. */}
            <div className="rise empty:hidden">
              <AmbassadorHomeCard />
            </div>
          </Suspense>
          <MidnightPromo isPro={viewer.isPro} />
        </section>
      </div>

      <BroButton isPro={viewer.isPro} hintPending={hints.includes("bro-button")} />
      {/* MYP students have no Diploma subjects or exams to set up. */}
      {settingUp && (
        <Suspense fallback={null}>
          <OnboardingGate canWait />
        </Suspense>
      )}
    </div>
  );
}
