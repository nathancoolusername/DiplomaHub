// app/profile/page.tsx
import { redirect } from "next/navigation";
import { isSafeNext } from "@/app/lib/isSafeNext";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { ResendConfirmationButton } from "@/components/profile/ReconfirmButton";
import { ProBadgeToggle } from "@/components/profile/ProBadgeToggle";
import { HideToggle } from "@/components/leaderboard/HideToggle";
import { getProStatus } from "@/lib/data";
import { campaignEndLabel, trialEndsAt } from "@/lib/campaign";
import {
  getCurrentUserProfile,
  getCurrentUser,
} from "@/app/lib/get-current-user";

export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = isSafeNext((await searchParams).next);
  const profile = await getCurrentUserProfile();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!profile) redirect("/login");

  const emailConfirmed = !!user.email_confirmed_at;
  const pro = await getProStatus();
  // A launch trial (card saved) technically runs CONFIRM_DAYS past the campaign
  // end, as time to approve the first payment; to the student it's a free
  // trial until the campaign ends, when the plan starts.
  const launchTrial = pro.plan === "trial" && !!pro.expiresAt && Date.parse(pro.expiresAt) === Date.parse(trialEndsAt());
  const proUntil = launchTrial
    ? `You're on the free trial until ${campaignEndLabel}, when your plan starts.`
    : pro.expiresAt
      ? `You have Pro until ${new Date(pro.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`
      : "You have unlimited Pro.";

  return (
    <div className="dh-page-bg bg-surface-container-low min-h-[calc(100vh-4rem)]">
    <div className="space-y-6 max-w-[600px] mx-auto px-md py-12 md:py-14">
      <h1 className="text-display-lg font-semibold tracking-[-0.02em]">Your profile</h1>

      {!emailConfirmed && (
        <div className="flex items-center justify-between bg-tertiary-container border border-tertiary/30 rounded-lg p-4">
          <div>
            <p className="text-sm font-medium text-on-tertiary-container">
              Confirm your email
            </p>
            <p className="text-sm text-on-tertiary-container">
              We sent a link to {profile.email}. Check your inbox to confirm.
            </p>
          </div>
          <ResendConfirmationButton email={profile.email} />
        </div>
      )}

      <ProfileForm profile={profile} email={profile.email} next={next} />

      <section className="flex flex-col gap-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-md">
        <div>
          <h2 className="font-semibold tracking-[-0.02em] text-headline-sm text-on-surface">Leaderboards</h2>
          <p className="text-body-md text-on-surface-variant">
            Hide your name from every leaderboard (practice, contribution and Forty-Five). You still see your own scores and stats.
          </p>
        </div>
        <HideToggle hidden={!!profile.hide_from_leaderboard} />
      </section>

      {pro.isPro && <ProBadgeToggle hidden={pro.badgeHidden} until={proUntil} />}
    </div>
    </div>
  );
}
