import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { Suggestion } from "@/lib/data/types";
import { suggestionHref } from "@/lib/practice/links";
import { WinBackButton } from "@/components/practice/WinBackButton";

/**
 * The line under Home's greeting: the top suggestion in a few big words,
 * with its button. Pro students get Bro's wording (cached with the brief);
 * everyone else gets the suggestion's own short headline.
 */
export function HomeNudge({ suggestion, broLine }: { suggestion: Suggestion | undefined; broLine: string | null }) {
  const text = broLine ?? suggestion?.headline;
  if (!suggestion || !text) return null;
  const { action } = suggestion;
  const look = "self-start sm:self-center inline-flex items-center gap-xs text-label-lg font-semibold text-primary hover:underline whitespace-nowrap";
  return (
    <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-md gap-y-xs mt-sm">
      <p className="text-headline-sm md:text-headline-md text-on-surface-variant leading-snug">{text}</p>
      {action?.type === "win_back" ? (
        <WinBackButton attemptId={action.attemptId} subtopicId={action.subtopicId} className={look}>
          {suggestion.actionLabel ?? "Win them back"}
        </WinBackButton>
      ) : (
        action && (
          <Link href={suggestionHref(action)} className={look}>
            {suggestion.actionLabel ?? "Let's go"} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        )
      )}
    </div>
  );
}
