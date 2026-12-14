import { Megaphone } from "lucide-react";

/** The small "Ambassador" tag after a student's name on leaderboards (public_ambassadors). */
export function AmbassadorTag() {
  return (
    <span
      title="DiplomaHub ambassador"
      className="ml-xs inline-flex items-center rounded-full bg-secondary-container text-on-secondary-container px-1.5 py-px text-[10px] font-bold leading-4 align-middle"
    >
      {/* The word takes a third of a phone row: a megaphone there. */}
      <Megaphone size={11} strokeWidth={2.5} aria-hidden="true" className="sm:hidden" />
      <span aria-hidden="true" className="hidden sm:inline">Ambassador</span>
      <span className="sr-only">DiplomaHub ambassador</span>
    </span>
  );
}
