import { avatarColour, ownPhoto } from "@/lib/avatar";
import Image from "next/image";
import Link from "next/link";
import type { PublicProfile } from "@/app/lib/types";
import type { ProfileRecord } from "@/lib/data";
import { initialsFor } from "@/app/lib/initials";
import { DiplomaProBadge } from "@/components/DiplomaProBadge";
import { ShareButton } from "@/components/shareButton";
import { more, pageTitle, press, pressQuiet, sm } from "@/components/design/kit";
import { MarkSheet, markLines } from "./MarkSheet";
import { ProfileShelf } from "./ProfileShelf";
import "@/components/design/desk.css";

const YEAR_LABEL: Record<NonNullable<PublicProfile["ib_year"]>, string> = {
  MYP: "MYP student",
  "Pre-IB": "Starting the IB soon",
  DP1: "DP1 student",
  DP2: "DP2 student",
  Alumni: "IB alumni",
  Educator: "IB teacher",
};

/** A profile: who they are, their mark sheet, and what they've shared. */
export function ProfileView({
  user,
  self,
  record,
  rank,
  downloads,
  likes,
  ambassador,
  ...shelf
}: {
  user: PublicProfile;
  self: boolean;
  record: ProfileRecord;
  rank: number | null;
  downloads: number;
  likes: number;
  ambassador: { school: string | null; country: string | null } | null;
} & Pick<Parameters<typeof ProfileShelf>[0], "resources" | "articles" | "comments" | "saved" | "drafts">) {
  const hidden = user.hide_from_leaderboard;
  const lines = markLines({ record, points: user.points, rank, downloads, likes });
  const joined = new Date(user.created_at).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  const photo = ownPhoto(user.avatar_url);
  const sheet = self || lines.length > 0;
  // Most students practise and never publish: then it's just them and their mark sheet, centred.
  const solo = !self && shelf.resources.length + shelf.articles.length + shelf.comments.length === 0;

  return (
    <div className="paper-desk min-h-[calc(100vh-4rem)] px-md md:px-xl py-10 md:py-14">
      <div className={`${solo ? "max-w-[34rem]" : "max-w-[1120px]"} mx-auto flex flex-col gap-xl`}>
        <header className={`flex flex-col items-center gap-lg text-center ${solo ? "" : "md:flex-row md:gap-xl md:text-left"}`}>
          {photo ? (
            <Image src={photo} height={160} width={160} alt="" className="h-28 w-28 md:h-36 md:w-36 shrink-0 rounded-[50%] object-cover border border-outline-variant shadow-[0_18px_32px_-20px_rgb(12_18_34/0.45)]" />
          ) : (
            <div aria-hidden="true" style={{ backgroundColor: avatarColour(user.avatar_url, user.display_name) }} className="h-28 w-28 md:h-36 md:w-36 shrink-0 rounded-[50%] flex items-center justify-center text-[2.75rem] font-semibold tracking-[-0.03em] text-white shadow-[0_18px_32px_-20px_rgb(12_18_34/0.45)]">
              {initialsFor(user.display_name)}
            </div>
          )}
          <div className={`min-w-0 max-w-full flex flex-col items-center gap-sm ${solo ? "" : "md:flex-1 md:items-start"}`}>
            <h1 className={`${pageTitle} max-w-full break-words`}>{user.display_name}</h1>
            <p className="text-body-lg text-on-surface-variant">
              {user.ib_year ? `${YEAR_LABEL[user.ib_year]}, here` : "Here"} since {joined}
            </p>
            {(user.is_pro || ambassador) && (
              <p className="flex flex-wrap items-center justify-center gap-x-md gap-y-xs text-label-lg font-semibold">
                {ambassador && (
                  <Link
                    href={self ? "/ambassador" : "/ambassadors"}
                    title={self ? "Your ambassador page" : [ambassador.school, ambassador.country].filter(Boolean).join(", ") || "DiplomaHub ambassador"}
                    className="rounded-lg bg-secondary-container text-on-secondary-container px-sm py-0.5 hover:opacity-90"
                  >
                    Ambassador
                  </Link>
                )}
                {user.is_pro && <DiplomaProBadge className="text-on-primary-fixed-variant" />}
              </p>
            )}
          </div>
          <div className="flex gap-sm shrink-0">
            {self && (
              <Link href="/profile/edit" className={`${press} ${sm}`}>
                Edit profile
              </Link>
            )}
            <ShareButton size={18} className={`${pressQuiet} ${sm} h-full cursor-pointer`} />
          </div>
        </header>

        <div className={sheet && !solo ? "grid gap-lg lg:gap-xl lg:grid-cols-[21rem_minmax(0,1fr)] items-start" : ""}>
          {sheet && (
            <MarkSheet lines={lines}>
              {self && hidden ? (
                <p className="text-body-md text-on-surface-variant py-sm">
                  You&apos;re hidden from leaderboards, so your scores don&apos;t show on your profile either.{" "}
                  <Link href="/profile/edit" className={more}>
                    Change that
                  </Link>
                </p>
              ) : (
                lines.length === 0 && (
                  <div className="flex flex-col items-start gap-xs py-sm">
                    <p className="text-body-md text-on-surface-variant">Nothing marked yet. Your practice streak and best game scores go here.</p>
                    <Link href="/practice" className={more}>
                      Do a practice set →
                    </Link>
                    <Link href="/games" className={more}>
                      Play a game →
                    </Link>
                  </div>
                )
              )}
            </MarkSheet>
          )}
          {solo ? (
            !sheet && <p className="text-center text-body-md text-on-surface-variant">Nothing here yet.</p>
          ) : (
            <ProfileShelf
              {...shelf}
              self={self}
              profileUserId={user.id}
              author={{ display_name: user.display_name, avatar_url: user.avatar_url, is_pro: user.is_pro, ib_year: user.ib_year }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
