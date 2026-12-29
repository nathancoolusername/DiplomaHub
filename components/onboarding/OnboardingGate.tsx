import { cookies } from "next/headers";
import { getAllSubjects, getExamSessions, getOnboardingSubjects, getSubjectsWithQuestions, getViewer, needsOnboarding } from "@/lib/data";
import { getCurrentUser, getCurrentUserProfile } from "@/app/lib/get-current-user";
import { classTopics } from "@/lib/catalog";
import { WelcomeFlow } from "@/components/welcome/WelcomeFlow";
import { hasAmbassador } from "@/lib/ambassadors";
import { nameProblem } from "@/lib/names";
import { canClaimInvite } from "@/lib/review/free";
import { ownPhoto } from "@/lib/avatar";
import { SETUP_LATER_COOKIE, isStartingName } from "@/lib/welcome";

/**
 * The Welcome screens over Home and Practice, for anyone who hasn't finished
 * them. `canWait` (Home): they can look around first, and aren't asked again
 * that day; Practice always needs their subjects.
 */
export async function OnboardingGate({ next = null, canWait = false }: { next?: string | null; canWait?: boolean }) {
  if (!(await needsOnboarding())) return null;
  if (canWait && (await cookies()).has(SETUP_LATER_COOKIE)) return null;
  return <Welcome next={next} canWait={canWait} />;
}

/**
 * The name to offer: what they're called already, or the first name on their
 * Google account. Empty when all we have is the one the account started with.
 */
async function nameToOffer(current: string, starting: boolean): Promise<string> {
  if (!starting) return current;
  const meta = (await getCurrentUser().catch(() => null))?.user_metadata ?? {};
  const google = [meta.given_name, meta.full_name, meta.name].find((v): v is string => typeof v === "string" && !!v.trim());
  const first = google?.trim().split(/\s+/)[0] ?? "";
  return nameProblem(first || "?") ? "" : first;
}

/** The Welcome screens with this student's data (also the whole of /welcome). */
export async function Welcome({ next = null, setup = true, canWait = false }: { next?: string | null; setup?: boolean; canWait?: boolean }) {
  const [viewer, sessions, initialSubjects, catalog, practiceIds, profile] = await Promise.all([
    getViewer(),
    getExamSessions(),
    getOnboardingSubjects(),
    getAllSubjects(),
    getSubjectsWithQuestions().catch(() => null),
    getCurrentUserProfile(),
  ]);
  const starting = isStartingName(profile?.display_name, profile?.email);
  const year = profile?.ib_year ?? null;
  const avatar = profile?.avatar_url ?? null;
  const askName = starting || !year;
  // Only while nobody has been credited for them (a code at sign-up or a link already does that).
  const askCode = askName && (await Promise.all([canClaimInvite(viewer.id), hasAmbassador(viewer.id)]).then(([open, taken]) => open && !taken, () => false));
  return (
    <WelcomeFlow
      name={await nameToOffer(viewer.displayName, starting)}
      askName={askName}
      askCode={askCode}
      avatarUrl={ownPhoto(avatar)}
      year={year}
      setup={setup}
      canWait={canWait}
      next={next}
      sessions={sessions}
      savedSessionId={viewer.examSessionId}
      userId={viewer.id}
      initialSubjects={initialSubjects}
      catalog={catalog}
      practiceIds={practiceIds}
      topics={Object.fromEntries(catalog.map((s) => [s.id, classTopics(s.id)]))}
    />
  );
}
