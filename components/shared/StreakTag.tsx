import { Flame } from "lucide-react";

/**
 * The flame after a student's name on leaderboards: days in a row with
 * practice (from 1 day), or on the Forty-Five and Flags boards, days in a row
 * of that game.
 */
export function StreakTag({ days, of = "practice" }: { days?: number; /** What the days are of, e.g. "Flags". */ of?: string }) {
  if (!days || days < 1) return null;
  const label = `${days}-day ${of} streak`;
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
