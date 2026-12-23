"use client";

import { useState } from "react";
import { card, h3 } from "@/components/design/kit";
import { courseName, LANG_IDS, LANGS } from "@/lib/oral/langs";
import { PRACTICE_SETS } from "@/lib/oral/practice-sets";
import type { OralLang } from "@/lib/oral/types";
import { UseSet } from "./buttons";

/** The ready-made texts, one language at a time. */
export function SetPicker({ start, canUse }: { start: OralLang; canUse: boolean }) {
  const [lang, setLang] = useState(start);
  return (
    <>
      <div className="flex flex-wrap gap-xs" role="group" aria-label="Language">
        {LANG_IDS.map((l) => (
          <button
            key={l}
            type="button"
            aria-pressed={lang === l}
            onClick={() => setLang(l)}
            className={`rounded-full border px-md py-1.5 text-label-lg font-semibold cursor-pointer transition-colors ${lang === l ? "border-on-surface bg-on-surface text-surface" : "border-outline-variant text-on-surface-variant hover:text-on-surface"}`}
          >
            {LANGS[l].name}
          </button>
        ))}
      </div>
      <ul className="grid gap-md md:grid-cols-2 lg:grid-cols-3">
        {PRACTICE_SETS.filter((s) => s.lang === lang).map((s) => (
          <li key={s.id} className={`${card} p-lg flex flex-col gap-sm`}>
            {s.picture && (
              // eslint-disable-next-line @next/next/no-img-element -- already the right size
              <img src={s.picture} alt="" loading="lazy" className="w-full aspect-[3/2] object-cover rounded" />
            )}
            <h3 className={h3} lang={s.lang}>
              {s.picture ? s.name : s.issue}
            </h3>
            <p className="text-label-md text-on-surface-variant mb-auto">
              {s.extracts.length > 1 ? s.extracts.map((e) => e.title.replace(/ \(.*\)$/, "")).join(" and ") : s.picture ? s.issue : s.extracts[0].by} · {courseName(s.lang, s.course)}
            </p>
            {canUse && <UseSet id={s.id} />}
          </li>
        ))}
      </ul>
    </>
  );
}
