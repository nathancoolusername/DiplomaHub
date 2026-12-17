import type { Metadata } from "next";
import { ProNudge } from "@/components/pro/ProNudge";
import Hub from "@/components/hub/hub";
import { getCurrentUserId, getCurrentUserProfile } from "@/app/lib/get-current-user";
import { getHubItems, getHubStudyLog, getHubRecommendedResources } from "@/app/lib/actions/hub";
import { getMyHubSubjects } from "@/app/lib/hub-subjects";
import { getWeekDates, toDateInputValue } from "@/components/hub/calendar/calendar-utils";
import type { SubjectId } from "@/components/hub/mock-data";
import type { TaskPracticeSuggestion } from "@/components/hub/calendar/week-calendar";
import { getAllSubjects, getBroBrief, getDeskNotes, getDoneWeeks, getFriendNotes, getPendingHints, getPracticeStats, getRecentSessions, getSuggestions, getUserSubjects, getViewer } from "@/lib/data";
import { ResetBanner } from "@/components/reset/ResetBanner";
import { suggestionHref } from "@/lib/practice/links";
import { NextStepsRow } from "@/components/hub/pro/NextStepsRow";
import { PickUpCard } from "@/components/shared/PickUpCard";
import { BroBriefCard } from "@/components/hub/pro/BroBriefCard";
import { PracticeStatsCard } from "@/components/hub/pro/PracticeStatsCard";
import { BroButton } from "@/components/shared/bro/BroButton";
import { MypInterestCard } from "@/components/hub/MypInterestCard";
import { getMyMypInterest } from "@/app/lib/actions/myp";
import { FriendNotes } from "@/components/squads/FriendNotes";
import { DeskNotes } from "@/components/desk-notes/DeskNotes";
import { ReminderPrompt } from "@/components/push/ReminderPrompt";

export const metadata: Metadata = {
  title: "Hub",
  description: "Your personal IB planner — deadlines, study blocks, and focus sessions in one place.",
  alternates: { canonical: "/hub" },
};

export default async function HubPage({ searchParams }: { searchParams: Promise<{ add?: string; plan?: string }> }) {
  const { add, plan } = await searchParams;
  const openAddOnLoad = add === "1";
  const userId = await getCurrentUserId();
  const weekDates = getWeekDates(new Date());
  const weekStart = toDateInputValue(weekDates[0]);
  const weekEnd = toDateInputValue(weekDates[6]);

  // DiplomaPro additions: signed-in students only (guests keep the plain Hub).
  // Started now, alongside the Hub's own data, rather than after it.
  const proPromise = userId ? loadPro() : Promise.resolve(null);

  const [profile, hubSubjects, itemsResult, studyLogResult, resourcesBySubject, pro] = await Promise.all([
    userId ? getCurrentUserProfile() : Promise.resolve(null),
    getMyHubSubjects(),
    userId ? getHubItems() : Promise.resolve(null),
    userId ? getHubStudyLog(weekStart, weekEnd) : Promise.resolve(null),
    getHubRecommendedResources(),
    proPromise,
  ]);

  const firstName = profile?.display_name?.split(" ")[0] ?? null;
  // MYP students: ask which MYP tools to build (only they pay for the extra read).
  const isMyp = userId !== null && profile?.ib_year === "MYP";
  const mypInterest = isMyp ? await getMyMypInterest() : null;


  return (
    <>
      <Hub
        firstName={firstName}
        userId={userId}
        ibYear={profile?.ib_year ?? null}
        savedSessionId={profile?.exam_session_id ?? null}
        initialItems={itemsResult?.success ? itemsResult.data : []}
        initialStudyLog={studyLogResult?.success ? studyLogResult.data : []}
        hasOnboarded={profile?.hub_onboarded_at != null}
        hubSubjects={hubSubjects.subjectIds}
        initialCustomSubjects={hubSubjects.customSubjects}
        resourcesBySubject={resourcesBySubject}
        proTop={
          // Guests can try desk notes here; they're kept in the browser until sign-in.
          !pro ? (
            <DeskNotes key="desk-notes" initial={[]} page="hub" guest />
          ) : (
            <>
              <ResetBanner key="reset" doneWeeks={pro.doneWeeks} />
              {/* Up here so it's seen without scrolling. */}
              <ReminderPrompt key="reminder-prompt" />
              <FriendNotes key="friend-notes" notes={pro.friendNotes} />
              {pro.deskNotes && <DeskNotes key="desk-notes" initial={pro.deskNotes} page="hub" />}
            </>
          )
        }
        proRows={
          pro && (
            <>
              {/* Keys: a server fragment passed to a client component arrives as an array of children. */}
              <ProNudge key="pro-nudge" spot="hub" title="Let Bro plan these weeks for you" body="Pro turns your test dates into study sessions on this calendar, each one opening the right practice." />
              {isMyp && <MypInterestCard key="myp" initial={mypInterest} />}
              <NextStepsRow key="next-steps" suggestions={pro.nextSteps} />
              <div key="pick-up-and-brief" className="grid grid-cols-1 md:grid-cols-2 gap-lg items-stretch">
                <PickUpCard sessions={pro.sessions} />
                <BroBriefCard brief={pro.brief} isPro={pro.viewer.isPro} />
              </div>
            </>
          )
        }
        practiceCard={pro && <PracticeStatsCard stats={pro.stats} />}
        practiceBySubject={pro?.practiceBySubject ?? {}}
        openAddOnLoad={openAddOnLoad}
        planItemId={typeof plan === "string" ? plan : null}
        shareSetHintPending={pro?.hints.includes("share-set") ?? false}
        levelSubjects={pro?.levelSubjects ?? null}
      />
      {pro && <BroButton isPro={pro.viewer.isPro} hintPending={pro.hints.includes("bro-button")} />}
    </>
  );
}

async function loadPro() {
  const [viewer, nextSteps, sessions, brief, stats, userSubjects, hints, doneWeeks, deskNotes, friendNotes, catalog] = await Promise.all([
    getViewer(),
    getSuggestions("hub"),
    getRecentSessions(3),
    getBroBrief(),
    getPracticeStats(14),
    getUserSubjects(),
    getPendingHints(),
    getDoneWeeks(),
    getDeskNotes().catch(() => null), // null before migration 20270118120000
    getFriendNotes(), // [] before migration 20270201120000
    getAllSubjects(), // for picking subjects with HL/SL (the tour and Edit subjects)
  ]);
  // "Suggested for this task": the same per-subject suggestion as the subject page.
  const practiceBySubject: Record<SubjectId, TaskPracticeSuggestion> = Object.fromEntries(
    (
      await Promise.all(
        userSubjects.map(async (us) => {
          const s = (await getSuggestions("subject", us.subject.id))[0];
          return s?.action && s.actionLabel ? ([us.subject.id, { text: s.text, href: suggestionHref(s.action), label: s.actionLabel, fromBro: s.source === "bro" }] as const) : null;
        }),
      )
    ).filter((e) => e !== null),
  );
  const core = userSubjects.filter((us) => us.isCore);
  return { viewer, nextSteps, sessions, brief, stats, hints, practiceBySubject, doneWeeks, deskNotes, friendNotes, levelSubjects: { core, catalog } };
}
