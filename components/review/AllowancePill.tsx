import type { ReviewAllowance } from "@/lib/data/supabase/reviews";
import { freeLeft } from "@/lib/review/labels";

const pill = "inline-flex items-center gap-xs rounded-full bg-surface-container px-md py-xs text-label-md text-on-surface";

/** "4 of 6 reviews left this month · resets 1 Dec", or for free students "1 free review left". */
export function AllowancePill({ allowance }: { allowance: ReviewAllowance }) {
  if (allowance.cap === null) return <span className="text-label-md text-on-surface-variant">Unlimited reviews</span>;
  const free = freeLeft(allowance);
  const freeText = `${free} free review${free === 1 ? "" : "s"}`;

  // No monthly reviews (no Pro): only free ones.
  if (allowance.cap === 0) {
    if (free > 0)
      return (
        <span className={pill}>
          <span className="font-semibold tabular-nums">{freeText}</span> left
        </span>
      );
    const budgetGone = !!allowance.free && !allowance.free.open && allowance.free.left > 0;
    return <span className={pill}>{budgetGone ? "Free reviews are all given out for now" : "Free review used"}</span>;
  }

  const resets = new Date(allowance.resetsAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <span className={pill}>
      <span className="font-semibold tabular-nums">
        {allowance.remaining} of {allowance.cap}
      </span>
      reviews left this month · resets {resets}
      {free > 0 && <span className="font-semibold"> · + {freeText}</span>}
    </span>
  );
}
