import { avatarColour, ownPhoto } from "@/lib/avatar";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser, getCurrentUserProfile } from "@/app/lib/get-current-user";
import { EditProfile } from "@/components/profile/EditProfile";
import { getAllSubjects, getExamSessions, getProStatus, getSubjectsWithQuestions, getUserSubjects } from "@/lib/data";
import { campaignEndLabel, trialEndsAt } from "@/lib/campaign";

export const metadata: Metadata = { title: "Edit profile", robots: { index: false } };

export default async function EditProfilePage() {
  const [profile, user] = await Promise.all([getCurrentUserProfile(), getCurrentUser()]);
  if (!user || !profile) redirect("/login?next=/profile/edit");

  const [pro, sessions, subjects, catalog, practiceIds] = await Promise.all([
    getProStatus(),
    getExamSessions(),
    getUserSubjects(),
    getAllSubjects(),
    getSubjectsWithQuestions().catch(() => null),
  ]);
  // Sessions still ahead (or under way), plus their own if it has passed.
  const recent = new Date();
  recent.setDate(recent.getDate() - 30);
  const upcoming = sessions.filter((s) => s.id === profile.exam_session_id || s.firstExamDate >= recent.toISOString().slice(0, 10));

  // A launch trial (card saved) technically runs CONFIRM_DAYS past the campaign
  // end, as time to approve the first payment; to the student it's a free
  // trial until the campaign ends, when the plan starts.
  const launchTrial = pro.plan === "trial" && !!pro.expiresAt && Date.parse(pro.expiresAt) === Date.parse(trialEndsAt());
  const until = launchTrial
    ? `You're on the free trial until ${campaignEndLabel}, when your plan starts.`
    : pro.expiresAt
      ? `You have Pro until ${new Date(pro.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.`
      : "You have unlimited Pro.";

  return (
    <EditProfile
      userId={profile.id}
      name={profile.display_name ?? ""}
      photo={ownPhoto(profile.avatar_url)}
      colour={avatarColour(profile.avatar_url, profile.display_name)}
      year={profile.ib_year}
      email={profile.email}
      emailConfirmed={!!user.email_confirmed_at}
      sessions={upcoming}
      sessionId={profile.exam_session_id}
      subjects={subjects}
      catalog={catalog}
      practiceIds={practiceIds}
      hidden={!!profile.hide_from_leaderboard}
      pro={pro.isPro ? { badgeHidden: pro.badgeHidden, until } : null}
    />
  );
}
