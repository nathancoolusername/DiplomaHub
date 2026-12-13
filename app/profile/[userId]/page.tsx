import { getCurrentUserId } from "@/app/lib/get-current-user";
import { notFound } from "next/navigation";
import { getPublicProfile } from "@/app/lib/actions/profile";
import Image from "next/image";
import { Medal, Calendar, Ticket, Trophy } from "lucide-react";
import Link from "next/link";
import ProfileInfo from "@/components/profile/ProfileInfo";
import { getSavedItems } from "@/app/lib/actions/saved-items";
import { initialsFor } from "@/app/lib/initials";
import { ShareButton } from "@/components/shareButton";
import { DiplomaProBadge } from "@/components/DiplomaProBadge";
import { getPublicAmbassadors } from "@/lib/ambassadors";
import { getDeadlineStats, getPublicShareUses } from "@/lib/data";
import { kicker, pageTitle, press, pressQuiet, sm } from "@/components/design/kit";

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;
  const result = await getPublicProfile(userId);
  const [currentUserId, shareUses, deadline, ambassadors] = await Promise.all([
    getCurrentUserId(),
    getPublicShareUses(userId).catch(() => null),
    getDeadlineStats(userId),
    getPublicAmbassadors().catch(() => []),
  ]);
  const ambassador = ambassadors.find((a) => a.userId === userId) ?? null;
  const isOwnProfile = currentUserId === userId;
  if (!result.success) notFound();
  const {
    user,
    articles,
    resources,
    totalLikes,
    total_downloads,
    commentsWritten,
    drafts,
    rank,
  } = result.data;
  const month = months[new Date(user.created_at).getMonth()];
  const final = month + " " + new Date(user.created_at).getFullYear();
  let savedItems = null;
  if (isOwnProfile) {
    const savedResult = await getSavedItems();
    if (savedResult.success) savedItems = savedResult.data;
  }
  return (
    <div className="flex flex-col">
      {/* The header on paper: round photo, name, badges, a quiet line of stats. */}
      <header className="border-b border-outline-variant bg-surface-container-lowest px-md md:px-xl">
        <div className="max-w-[1200px] mx-auto py-10 md:py-12 flex flex-col md:flex-row gap-lg md:gap-xl items-center md:items-end">
          {user.avatar_url ? (
            <Image
              src={user.avatar_url}
              height={160}
              width={160}
              alt=""
              className="h-24 w-24 md:h-40 md:w-40 shrink-0 rounded-[50%] object-cover ring-1 ring-outline-variant"
            />
          ) : (
            <div className="h-24 w-24 md:h-40 md:w-40 shrink-0 rounded-[50%] bg-surface-container border border-outline-variant flex items-center justify-center text-primary font-semibold text-display-lg">
              {initialsFor(user.display_name)}
            </div>
          )}
          <div className="flex flex-col gap-sm items-center md:items-start text-center md:text-left flex-1 min-w-0">
            <p className={kicker}>Profile</p>
            <div className="flex flex-wrap items-center gap-sm justify-center md:justify-start">
              <h1 className={pageTitle}>{user.display_name}</h1>
              {user.is_pro && <DiplomaProBadge className="text-on-primary-fixed-variant text-headline-md font-semibold" />}
              {ambassador && (
                <Link
                  href={currentUserId === userId ? "/ambassador" : "/ambassadors"}
                  title={currentUserId === userId ? "Your ambassador page" : [ambassador.school, ambassador.country].filter(Boolean).join(", ") || "DiplomaHub ambassador"}
                  className="rounded-lg bg-secondary-container text-on-secondary-container px-sm py-0.5 text-label-md font-semibold hover:opacity-90"
                >
                  Ambassador
                </Link>
              )}
            </div>
            <ul className="flex flex-wrap gap-x-lg gap-y-xs justify-center md:justify-start text-body-md text-on-surface-variant">
              <li>
                <Link href="/leaderboard" className="inline-flex items-center gap-xs hover:text-on-surface">
                  <Medal size={16} className="text-primary" aria-hidden="true" />
                  <span>
                    <b className="font-semibold text-on-surface tabular-nums">{user.points}</b> points · Rank #{rank}
                  </span>
                </Link>
              </li>
              <li className="inline-flex items-center gap-xs">
                <Calendar size={16} className="text-primary" aria-hidden="true" />
                Joined {final}
              </li>
              {/* Credit for sharing: how often their set and Hub codes were used. */}
              {!!shareUses && (
                <li>
                  <Link href="/codes" className="inline-flex items-center gap-xs hover:text-on-surface">
                    <Ticket size={16} className="text-primary" aria-hidden="true" />
                    Shared codes used {shareUses} time{shareUses === 1 ? "" : "s"}
                  </Link>
                </li>
              )}
              {/* Deadline: the flex (wins in 3+ player games). */}
              {deadline.games > 0 && (
                <li>
                  <Link href="/leaderboard?period=deadline-all" className="inline-flex items-center gap-xs hover:text-on-surface">
                    <Trophy size={16} className="text-primary" aria-hidden="true" />
                    {deadline.wins} Deadline win{deadline.wins === 1 ? "" : "s"}
                    {deadline.bestStreak > 1 && ` · best streak ${deadline.bestStreak}`}
                  </Link>
                </li>
              )}
            </ul>
          </div>
          <div className="flex gap-sm shrink-0">
            {isOwnProfile && (
              <Link href="/profile/edit" className={`${press} ${sm}`}>
                Edit profile
              </Link>
            )}
            <ShareButton size={18} className={`${pressQuiet} ${sm}`} />
          </div>
        </div>
      </header>
      <ProfileInfo
        resources={resources}
        articles={articles}
        totalLikes={totalLikes}
        total_downloads={total_downloads}
        commentsWritten={commentsWritten}
        bio={user.bio}
        trust={
          (resources[0] && resources[0].community_trust) ||
          user.author_trust_score
        }
        self={isOwnProfile}
        savedItems={savedItems}
        drafts={drafts}
        profileUserId={userId}
        author={{
          display_name: user.display_name,
          is_pro: user.is_pro,
          ib_year: user.ib_year,
        }}
      />
    </div>
  );
}
