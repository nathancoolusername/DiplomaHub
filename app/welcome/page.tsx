import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUserId, getCurrentUserProfile } from "@/app/lib/get-current-user";
import { isSafeNext } from "@/app/lib/isSafeNext";
import { Welcome } from "@/components/onboarding/OnboardingGate";
import { needsOnboarding } from "@/lib/data";
import { isStartingName, setupFirst, welcomeUrl } from "@/lib/welcome";

export const metadata: Metadata = { title: "Welcome", robots: { index: false } };

// The first page after signing up, by email or Google (app/auth). Asks what's
// missing, then opens `next`. Someone who came for one thing (a game room, a
// shared code, a resource) is only asked their name and year; setup waits on Home.
export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = isSafeNext((await searchParams).next);
  if (!(await getCurrentUserId())) redirect(`/login?next=${encodeURIComponent(welcomeUrl(next))}`);
  const [profile, unfinished] = await Promise.all([getCurrentUserProfile(), needsOnboarding()]);

  const year = profile?.ib_year ?? null;
  const setup = unfinished && setupFirst(next) && year !== "MYP";
  const named = !isStartingName(profile?.display_name, profile?.email);
  if (year && named && !setup) redirect(next ?? (year === "MYP" ? "/myp" : "/"));
  return <Welcome next={next} setup={setup} />;
}
