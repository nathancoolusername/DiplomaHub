import { getAllSubjects, getExamSessions, getOnboardingSubjects, getSubjectsWithQuestions, getViewer, needsOnboarding } from "@/lib/data";
import { getCurrentUser, getCurrentUserProfile } from "@/app/lib/get-current-user";
import { WelcomeFlow } from "@/components/welcome/WelcomeFlow";
import { nameProblem } from "@/lib/names";
import { isStartingName } from "@/lib/welcome";

/** The Welcome screens over Home and Practice, for anyone who hasn't finished them. */
export async function OnboardingGate({ next = null }: { next?: string | null }) {
  if (!(await needsOnboarding())) return null;
  return <Welcome next={next} />;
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
export async function Welcome({ next = null, setup = true }: { next?: string | null; setup?: boolean }) {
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
  return (
    <WelcomeFlow
      name={await nameToOffer(viewer.displayName, starting)}
      askName={starting || !year}
      avatarUrl={avatar && !avatar.includes("defaultprofile") ? avatar : null}
      year={year}
      setup={setup}
      next={next}
      sessions={sessions}
      savedSessionId={viewer.examSessionId}
      userId={viewer.id}
      initialSubjects={initialSubjects}
      catalog={catalog}
      practiceIds={practiceIds}
    />
  );
}
