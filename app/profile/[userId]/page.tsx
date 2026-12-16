import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getPublicProfile } from "@/app/lib/actions/profile";
import { getSavedItems } from "@/app/lib/actions/saved-items";
import { ProfileView } from "@/components/profile/ProfileView";
import { getPublicAmbassadors } from "@/lib/ambassadors";
import { getProfileRecord } from "@/lib/data";

type Props = { params: Promise<{ userId: string }> };

const load = cache(getPublicProfile);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const result = await load((await params).userId);
  if (!result.success) return {};
  const { user, resources, articles } = result.data;
  // Most students here are under 18: search engines only get the profiles of people who publish.
  const shares = resources.length + articles.length > 0;
  return { title: user.display_name, ...(shares ? {} : { robots: { index: false } }) };
}

export default async function ProfilePage({ params }: Props) {
  const { userId } = await params;
  const result = await load(userId);
  if (!result.success) notFound();
  const { user, articles, resources, totalLikes, total_downloads, commentsWritten, drafts, rank } = result.data;

  const viewerId = await getCurrentUserId();
  const self = viewerId === userId;
  const [record, ambassadors, saved] = await Promise.all([
    getProfileRecord(userId, user.hide_from_leaderboard),
    getPublicAmbassadors().catch(() => []),
    self ? getSavedItems() : null,
  ]);
  const ambassador = ambassadors.find((a) => a.userId === userId);

  return (
    <ProfileView
      user={user}
      self={self}
      record={record}
      rank={rank}
      downloads={total_downloads}
      likes={totalLikes}
      ambassador={ambassador ? { school: ambassador.school ?? null, country: ambassador.country ?? null } : null}
      resources={resources}
      articles={articles}
      comments={commentsWritten}
      drafts={(self && drafts) || []}
      saved={saved?.success ? saved.data : null}
    />
  );
}
