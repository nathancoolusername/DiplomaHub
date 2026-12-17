import Link from "next/link";
import { ProTag } from "@/components/shared/ProTag";
import { AmbassadorTag } from "@/components/shared/AmbassadorTag";
import { StreakTag } from "@/components/shared/StreakTag";

/**
 * A leaderboard name with its tags (Pro, ambassador, streak). Only the name
 * gets cut short: the tags always show. `sub` is a second line on phones for
 * the columns that don't fit there (games, time, average).
 */
export function LeaderName({
  name,
  href,
  isPro,
  isAmbassador,
  streak,
  streakOf,
  isMe,
  sub,
}: {
  name: string;
  href?: string | null;
  isPro?: boolean;
  isAmbassador?: boolean;
  streak?: number;
  /** The game the streak is of; practice otherwise. */
  streakOf?: string;
  isMe?: boolean;
  sub?: string | null;
}) {
  return (
    <span className="flex-1 min-w-0 flex flex-col">
      <span className="flex items-center min-w-0 text-body-md font-semibold text-on-surface">
        {href ? (
          <Link href={href} prefetch={false} className="min-w-0 truncate hover:text-primary">
            {name}
          </Link>
        ) : (
          <span className="min-w-0 truncate">{name}</span>
        )}
        <span className="shrink-0 inline-flex items-center">
          {isPro && <ProTag />}
          {isAmbassador && <AmbassadorTag />}
          <StreakTag days={streak} of={streakOf} />
          {/* The row is already highlighted; the word only where there's room. */}
          {isMe && <span className="hidden sm:inline ml-xs text-label-sm font-normal text-on-surface-variant">(you)</span>}
        </span>
      </span>
      {sub && <span className="sm:hidden text-label-sm text-on-surface-variant tabular-nums truncate">{sub}</span>}
    </span>
  );
}
