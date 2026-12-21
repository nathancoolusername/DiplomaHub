"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { Sparkles, X } from "lucide-react";
import { CAMPAIGN_ENDS_AT, LIST_PRICE, campaignOpen, euros } from "@/lib/campaign";
import { PRO_COMING_SOON } from "@/lib/plans";
import { proPlansHref } from "@/lib/ref";
import { useIsPro } from "@/components/shared/use-is-pro";

// The one in-app Pro prompt, for students without
// Pro, at moments they'd want it (after a practice set, a game, on Home and
// the Hub). One short line with the countdown (or the price) and a link to /pro's plans,
// tagged with where it was clicked (?ref=…). Never a pop-up, and each spot
// can be dismissed for a few days. After the campaign it stays, with the
// normal price, and a dismissed one stays away longer.

const DAY = 86_400_000;
const hideDays = () => (campaignOpen() ? 3 : 14);
const noop = () => () => {};

/** "ends today" / "ends tomorrow" / "ends in 4 days" (Irish time, where the campaign ends at midnight). */
export function countdownLabel(now = Date.now()): string {
  const left = Math.ceil((Date.parse(CAMPAIGN_ENDS_AT) - now) / DAY);
  return left <= 1 ? "ends tonight" : left === 2 ? "ends tomorrow" : `ends in ${left - 1} days`;
}

function dismissedAt(spot: string): number {
  try {
    return Number(localStorage.getItem(`dp-nudge-${spot}`) ?? 0);
  } catch {
    return 0;
  }
}

export function ProNudge({
  spot,
  title,
  body,
  className = "",
}: {
  /** Where it is: the ?ref= on the link and the key for dismissing it (e.g. "practice", "flags"). */
  spot: string;
  title: string;
  body?: string;
  className?: string;
}) {
  const isPro = useIsPro();
  // The offer line, or null when this spot shouldn't show (hidden in the last
  // few days). Read in the browser only: no server render.
  const offer = useSyncExternalStore(
    noop,
    () => {
      if (Date.now() < dismissedAt(spot) + hideDays() * DAY) return null;
      return campaignOpen() ? `Start free · the launch price ${countdownLabel()}.` : `${euros(LIST_PRICE)} a month, cancel any time.`;
    },
    () => null,
  );
  const [closed, setClosed] = useState(false);

  // isPro is null while loading: wait rather than flash it at a Pro student.
  if (offer === null || isPro !== false || closed || PRO_COMING_SOON) return null;

  const dismiss = () => {
    setClosed(true);
    try {
      localStorage.setItem(`dp-nudge-${spot}`, String(Date.now()));
    } catch {
      // not remembered; fine
    }
  };

  return (
    <aside
      className={`rise relative rounded-lg border border-primary/30 bg-primary/5 p-md pr-xl flex flex-col sm:flex-row sm:items-center gap-sm sm:gap-md ${className}`}
      aria-label="DiplomaPro"
    >
      <span className="hidden sm:flex shrink-0 w-10 h-10 rounded-xl bg-primary text-on-primary items-center justify-center" aria-hidden="true">
        <Sparkles size={18} />
      </span>
      <div className="flex-1 min-w-0 flex flex-col gap-px">
        <p className="font-semibold text-on-surface">{title}</p>
        <p className="text-label-md text-on-surface-variant">
          {body ? `${body} ` : ""}{offer}
        </p>
      </div>
      <Link
        href={proPlansHref(spot)}
        className="self-start sm:self-center shrink-0 inline-flex items-center rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-bold hover:opacity-90"
      >
        See Pro →
      </Link>
      <button type="button" onClick={dismiss} aria-label="Hide for now" className="absolute top-sm right-sm p-xs text-on-surface-variant hover:text-on-surface cursor-pointer">
        <X size={14} />
      </button>
    </aside>
  );
}
