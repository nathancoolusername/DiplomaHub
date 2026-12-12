import { Flame } from "lucide-react";

/**
 * The flame after a student's name on leaderboards: days in a row with
 * practice (from 1 day: streaks are new; games don't count). practice_streaks_for.
 */
export function StreakTag({ days }: { days?: number }) {
  if (!days || days < 1) return null;
  const label = `${days}-day practice streak`;
  return (
    <span
      title={label}
      className="ml-xs inline-flex items-center gap-0.5 rounded-full bg-[light-dark(#ffedd5,#4a1d08)] text-[light-dark(#c2410c,#fdba74)] px-1.5 py-px text-[10px] font-bold leading-4 align-middle tabular-nums"
    >
      <Flame size={11} strokeWidth={2.5} aria-hidden="true" className="fill-current" />
      <span aria-hidden="true">{days}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}
