"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Dumbbell, Gamepad2, Loader2 } from "lucide-react";
import { hasWrapped, unlockSteps, wrappedCards, type WrappedData } from "@/lib/wrapped";
import { loadWrappedAction, type WrappedResult } from "@/app/wrapped/actions";
import { WrappedStories } from "./WrappedStories";

/** /wrapped: loads the year in the student's time zone, then plays it as stories. */
export function WrappedView({ year, sample }: { year: number; /** /wrapped/sample: a made-up year, no loading. */ sample?: WrappedData }) {
  const [result, setResult] = useState<(WrappedResult & { year: number; tz: string }) | null>(null);

  useEffect(() => {
    if (sample) return;
    let live = true;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    loadWrappedAction(year, tz)
      .then((r) => live && setResult({ ...r, year, tz }))
      .catch(() => live && setResult({ ok: false, reason: "unavailable", year, tz }));
    return () => {
      live = false;
    };
  }, [year, sample]);

  const data = sample ?? (result?.ok && result.year === year ? result.data : null);
  const loading = !sample && (!result || result.year !== year);
  const tz = sample ? sample.tz : result?.tz ?? "UTC";
  const years = data?.years.length ? data.years : [year];

  return (
    <div className="max-w-[980px] mx-auto px-md py-lg flex flex-col items-center gap-lg">
      <header className="w-full flex flex-wrap items-center justify-between gap-md">
        <div className="flex flex-col">
          <p className="text-label-md font-bold uppercase tracking-[0.2em] text-[#c6ff3d]">DiplomaHub Wrapped</p>
          <h1 className="font-serif font-black text-headline-lg">{year}</h1>
        </div>
        {!sample && years.length > 1 && (
          <nav aria-label="Other years" className="flex flex-wrap gap-xs">
            {years.slice(0, 6).map((y) => (
              <Link
                key={y}
                href={`/wrapped?year=${y}`}
                aria-current={y === year ? "page" : undefined}
                className={`rounded-full px-md py-xs text-label-md font-semibold border ${y === year ? "bg-white text-[#1a1446] border-white" : "border-white/30 text-white/85 hover:border-white"}`}
              >
                {y}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {loading ? (
        <div className="w-full max-w-[420px] aspect-[9/16] rounded-[28px] bg-white/5 border border-white/10 flex flex-col items-center justify-center gap-sm text-white/80">
          <Loader2 className="animate-spin" aria-hidden="true" />
          <p className="text-body-md">Wrapping up your {year}…</p>
        </div>
      ) : data && hasWrapped(data) ? (
        <>
          <WrappedStories
            key={data.year}
            cards={wrappedCards(data)}
            imageUrl={(card) =>
              sample
                ? `/wrapped/story?sample=${data.name === "Sam" ? "thin" : "1"}&card=${card}`
                : `/wrapped/story?year=${data.year}&card=${encodeURIComponent(card)}&tz=${encodeURIComponent(tz)}`
            }
          />
          <MoreToDo data={data} />
        </>
      ) : (
        <Empty year={year} reason={result && !result.ok ? result.reason : null} />
      )}
    </div>
  );
}

/** Under the stories, when the year is thin: the unlock steps as buttons. */
function MoreToDo({ data }: { data: WrappedData }) {
  if (!wrappedCards(data).some((c) => c.id === "more")) return null;
  // One button per place, first step for each.
  const steps = unlockSteps(data).filter((s, i, all) => all.findIndex((t) => t.href === s.href) === i).slice(0, 3);
  return (
    <div className="w-full max-w-[520px] flex flex-col items-center gap-sm text-center">
      <p className="text-body-md text-white/80">
        {data.year === new Date().getFullYear() ? `Fill in your ${data.year} before 31 December:` : `Make ${data.year + 1} bigger:`}
      </p>
      <div className="flex flex-wrap justify-center gap-sm">
        {steps.map((s) => (
          <Link key={s.href} href={s.href} className="rounded-full border border-white/40 px-md py-xs text-label-lg font-semibold hover:border-white hover:bg-white/10">
            {s.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

function Empty({ year, reason }: { year: number; reason: string | null }) {
  return (
    <div className="w-full max-w-[520px] rounded-[28px] bg-[#1a1446] border border-white/10 p-xl flex flex-col gap-md text-center items-center">
      <p className="font-serif font-black text-[2.4rem] leading-tight text-[#c6ff3d]">
        {reason === "future" ? "Not yet." : reason === "unavailable" ? "Wrapped is warming up." : `A quiet ${year}.`}
      </p>
      <p className="text-body-lg text-white/85">
        {reason === "future"
          ? `${year} hasn't started yet. Wrapped comes out every December.`
          : reason === "unavailable"
            ? "We couldn't load your year just now. Try again in a minute."
            : `Nothing to wrap for ${year}. Practise a few questions or play today's games, and next year's Wrapped is yours.`}
      </p>
      <div className="flex flex-wrap gap-sm justify-center">
        <Link href="/practice" className="inline-flex items-center gap-sm rounded-full bg-white text-[#1a1446] px-lg py-sm font-semibold hover:bg-white/90">
          <Dumbbell size={18} aria-hidden="true" /> Practise
        </Link>
        <Link href="/games" className="inline-flex items-center gap-sm rounded-full border border-white/40 px-lg py-sm font-semibold hover:border-white">
          <Gamepad2 size={18} aria-hidden="true" /> Games
        </Link>
      </div>
    </div>
  );
}
