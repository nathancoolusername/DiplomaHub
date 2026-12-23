"use client";

import { useState } from "react";
import type { OralLang } from "@/lib/oral/types";
import { SetPicker } from "./SetPicker";
import { SetupForm } from "./SetupForm";

/** New oral: their own texts, or one of ours to practise on. What they've put on the table stays there while they look at the other. */
export function NewOral({ likely }: { likely: React.ComponentProps<typeof SetupForm>["likely"] & { lang: OralLang } }) {
  const [ours, setOurs] = useState(false);
  const ways = [
    { ours: false, name: "Use my own texts", about: "Photos, a screenshot or a PDF" },
    { ours: true, name: "Practise with ours", about: "Ready to go, nothing to add" },
  ];
  return (
    <>
      <div className="grid grid-cols-2 gap-sm" role="group" aria-label="What to talk about">
        {ways.map((w) => (
          <button
            key={w.name}
            type="button"
            aria-pressed={ours === w.ours}
            onClick={() => setOurs(w.ours)}
            className={`rounded-xl border-2 px-md py-sm text-left flex flex-col gap-0.5 cursor-pointer transition-colors ${ours === w.ours ? "border-primary bg-primary/5" : "border-outline-variant hover:border-on-surface-variant"}`}
          >
            <span className="text-body-lg font-semibold text-on-surface">{w.name}</span>
            <span className="text-label-md text-on-surface-variant">{w.about}</span>
          </button>
        ))}
      </div>
      <div hidden={ours}>
        <SetupForm likely={likely} />
      </div>
      {ours && (
        <div className="flex flex-col gap-md">
          <SetPicker start={likely.lang} canUse />
        </div>
      )}
    </>
  );
}
