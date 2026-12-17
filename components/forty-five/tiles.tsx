import { TIERS } from "@/lib/forty-five/tiers";
import type { PublicGroup } from "@/lib/forty-five/types";

// The word tiles and found groups, shared by the daily game and the race in live rooms.

/** Phone tile font: long single words shrink a little so they fit a quarter of the screen. */
export function tileFont(word: string): string {
  const longest = Math.max(...word.split(/[\s-]+/).map((t) => t.length));
  return longest <= 6 ? "15px" : longest <= 8 ? "13.5px" : longest <= 9 ? "12.5px" : "11.5px";
}

/** A soft hyphen near the middle of long words, so a forced break reads "Nucleo-synthesis". */
export function softHyphens(word: string): string {
  return word
    .split(" ")
    .map((t) => {
      if (t.length < 10 || t.includes("-")) return t;
      const mid = Math.floor(t.length / 2);
      const v = (c: string | undefined) => !!c && /[aeiouy]/i.test(c);
      // Prefer vowel | consonant-vowel ("Extra-version"), nearest the middle, at least 3 letters each side.
      for (let d = 0; d <= mid; d++)
        for (const i of [mid + d, mid - d])
          if (i >= 3 && i <= t.length - 3 && v(t[i - 1]) && !v(t[i]) && v(t[i + 1])) return `${t.slice(0, i)}\u00AD${t.slice(i)}`;
      return `${t.slice(0, mid)}\u00AD${t.slice(mid)}`;
    })
    .join(" ");
}

/** A group that's been found (or shown at the end). */
export function SolvedRow({ group, animate, missed = false }: { group: PublicGroup; animate?: boolean; missed?: boolean }) {
  const t = TIERS[group.difficulty];
  return (
    <div className={`rounded-xl px-md py-sm text-center ${t.bg} ${t.text} ${animate ? "ff-solve" : ""}`}>
      <p className="text-label-sm font-semibold opacity-90">
        {t.name}
        {missed ? " · missed" : ""}
      </p>
      <p className="font-semibold tracking-[-0.02em] text-body-lg">{group.label}</p>
      <p className="text-body-md font-semibold">{group.words.join(", ")}</p>
      {group.explanation && <p className="text-label-md opacity-90 mt-0.5">{group.explanation}</p>}
    </div>
  );
}
