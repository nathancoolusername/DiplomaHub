/** The small "Pro" tag after a student's name on leaderboards (public_profiles.is_pro). */
export function ProTag() {
  return (
    <span
      title="DiplomaPro"
      className="ml-xs inline-flex items-center rounded-full bg-tertiary-container text-on-tertiary-container px-1.5 py-px text-[10px] font-bold uppercase tracking-wide leading-4 align-middle"
    >
      <span aria-hidden="true">Pro</span>
      <span className="sr-only">DiplomaPro</span>
    </span>
  );
}
