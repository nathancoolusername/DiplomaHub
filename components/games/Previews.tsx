import type { CSSProperties } from "react";
import { TIERS as DL_TIERS } from "@/lib/deadline/config";
import { TIERS as FF_TIERS } from "@/lib/forty-five/tiers";
import { flagSrc } from "@/lib/flags/countries";
import "./previews.css";

// Small looping previews of the real games, drawn with each game's own colours:
// Forty-Five's group colours, Deadline's +points tiers, Flags' real flags.
// Decorative (aria-hidden); the loops are CSS (gp-* in previews.css) and stop
// for reduced motion, leaving the finished state.

/** Forty-Five: one group already found, and four words being picked for the next. */
export function FortyFivePreview() {
  const picked = new Set(["Ethos", "Pathos", "Logos", "Kairos"]);
  const words = ["Mole", "Ethos", "Limit", "Tariff", "Pathos", "Vector", "Isotope", "Logos", "Quota", "Integral", "Kairos", "Utility"];
  const solved = FF_TIERS[1];
  let n = 0;
  return (
    <div className="w-full max-w-[17rem] flex flex-col gap-1" aria-hidden="true">
      <div className={`rounded-md px-sm py-1.5 text-center ${solved.bg} ${solved.text}`}>
        <p className="text-[10px] font-semibold opacity-90 leading-tight">{solved.name} · Organelles</p>
        <p className="text-[11px] font-bold leading-tight">Nucleus, Ribosome, Vacuole, Mitochondria</p>
      </div>
      <div className="grid grid-cols-4 gap-1">
        {words.map((w) => {
          const pick = picked.has(w);
          const style: CSSProperties | undefined = pick ? { animationDelay: `${0.35 * n++}s` } : undefined;
          return (
            <span
              key={w}
              style={style}
              className={`h-9 rounded-md bg-surface-container-high text-on-surface text-[11px] font-bold flex items-center justify-center ${pick ? "gp-pick" : ""}`}
            >
              {w}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const ROUND: [who: string, answer: string, points: number][] = [
  ["Maya", "Helium", 1],
  ["Leo", "Argon", 3],
  ["Sam", "Krypton", 5],
  ["You", "Radon", 7],
];

/** One answer as the game shows it: a chip with its tier's colour and points. */
function Chip({ answer, points, i }: { answer: string; points: number; i: number }) {
  const t = DL_TIERS[points];
  return (
    <span
      className={`gp-chip-${i + 1} inline-flex items-center gap-1 rounded-full border-2 bg-surface-container-lowest px-sm py-0.5 text-label-md font-semibold text-on-surface`}
      style={{ borderColor: t.color }}
    >
      {answer}
      <span className="font-bold tabular-nums text-label-sm" style={{ color: t.color }}>
        +{points}
      </span>
    </span>
  );
}

/** Deadline: the prompt, the deadline running out each turn, and answers landing in their tier colours. `full` adds the players and the "+7" pop. */
export function DeadlinePreview({ full = false }: { full?: boolean }) {
  return (
    <div className={`w-full flex flex-col ${full ? "gap-md" : "max-w-[17rem] gap-sm"}`} aria-hidden="true">
      <div className="flex flex-col gap-1">
        <p className={`${full ? "text-label-md" : "text-[10px]"} font-semibold text-on-surface-variant`}>Chemistry</p>
        <p className={`${full ? "text-headline-md" : "text-body-md"} font-semibold tracking-[-0.02em] text-on-surface leading-snug`}>Name a noble gas.</p>
      </div>
      <div className="h-1.5 rounded-full bg-surface-container-high overflow-hidden">
        <div className="gp-timer h-full w-[60%] rounded-full bg-pen" />
      </div>
      <div className="flex flex-wrap gap-xs">
        {ROUND.map(([, answer, points], i) => (
          <Chip key={answer} answer={answer} points={points} i={i} />
        ))}
      </div>
      {full && (
        <ul className="grid grid-cols-4 gap-sm pt-10">
          {ROUND.map(([who, , points]) => {
            const you = who === "You";
            return (
              <li key={who} className="relative flex flex-col items-center gap-0.5">
                {you && (
                  <span className="gp-pop absolute -top-9 text-center font-black leading-none whitespace-nowrap drop-shadow-sm" style={{ color: DL_TIERS[7].color }}>
                    <span className="text-headline-md">+7</span>
                    <span className="block text-label-sm">{DL_TIERS[7].label}!</span>
                  </span>
                )}
                <span
                  className={`w-10 h-10 rounded-[50%] flex items-center justify-center text-label-lg font-semibold ${you ? "bg-primary text-on-primary ring-2 ring-offset-2 ring-offset-surface-container-lowest ring-primary" : "bg-surface-container text-on-surface"}`}
                >
                  {who[0]}
                </span>
                <span className="text-label-sm text-on-surface">{who}</span>
                <span className="text-label-sm tabular-nums font-semibold" style={{ color: DL_TIERS[points].color }}>
                  +{points}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Deadline's scoring key, in the game's colours. */
export function TierKey() {
  const keys = [1, 2, 3, 5, 7];
  return (
    <ul className="flex flex-wrap gap-x-md gap-y-xs text-label-md">
      {keys.map((n) => (
        <li key={n} className="inline-flex items-center gap-1">
          <span className="font-bold tabular-nums" style={{ color: DL_TIERS[n].color }}>
            +{n}
          </span>
          <span className="text-on-surface-variant">{DL_TIERS[n].label}</span>
        </li>
      ))}
    </ul>
  );
}

/** Flags: found flags fade with their name; "Japan" is accepted as soon as it's typed, and the ring moves to the next flag. */
export function FlagsPreview() {
  const got = new Map([
    ["fr", "France"],
    ["de", "Germany"],
    ["it", "Italy"],
    ["br", "Brazil"],
    ["ca", "Canada"],
  ]);
  const codes = ["fr", "de", "it", "br", "ca", "jp", "kr", "in", "za", "se"];
  return (
    <div className="w-full max-w-[17rem] flex flex-col gap-sm" aria-hidden="true">
      <ul className="grid grid-cols-5 gap-x-1.5 gap-y-0.5">
        {codes.map((c) => {
          const name = got.get(c);
          const ringed = c === "jp";
          return (
            <li key={c} className="flex flex-col items-center gap-0.5">
              <span
                className={`block w-full aspect-[4/3] rounded-[5px] overflow-hidden border border-outline-variant bg-surface-container ${name ? "opacity-60" : ""} ${ringed ? "gp-ring relative z-10" : c === "kr" ? "gp-ring-next relative z-10" : ""}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- static SVGs, as in the game */}
                <img src={flagSrc(c)} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover" />
              </span>
              <span className={`text-[9px] leading-tight font-semibold truncate max-w-full ${ringed ? "gp-name text-secondary" : name ? "text-on-surface-variant" : "text-transparent"}`}>
                {ringed ? "✓ Japan" : name ? `✓ ${name}` : "·"}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="flex items-center gap-sm">
        <span className="flex-1 rounded-md border border-primary bg-surface-container-lowest px-sm py-1 text-label-md text-on-surface">
          <span className="gp-type">Japan</span>
          <span className="inline-block w-px h-3.5 bg-on-surface align-middle animate-pulse" />
        </span>
        <span className="grid text-label-sm font-semibold tabular-nums text-on-surface-variant">
          <span className="gp-old col-start-1 row-start-1">6/20 · 1:48</span>
          <span className="gp-name col-start-1 row-start-1">7/20 · 1:48</span>
        </span>
      </div>
    </div>
  );
}
