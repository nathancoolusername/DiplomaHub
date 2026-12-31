"use client";

import { useState } from "react";
import { Segmented } from "@/components/shared/Segmented";

const MAX = 50;

/** How many questions (or essay prompts): a few usual sizes, or a typed number from 1 to 50. */
export function CountField({ value, onChange, isEssay }: { value: number; onChange: (count: number) => void; isEssay: boolean }) {
  const usual = isEssay ? [1, 2, 3] : [5, 10, 20];
  const [custom, setCustom] = useState(false);
  // What's in the box while typing. It can be empty: the count only changes once there's a number.
  const [draft, setDraft] = useState<string | null>(null);
  // A saved set with another size opens on Custom.
  const isCustom = custom || !usual.includes(value);

  return (
    <div className="flex flex-wrap items-center gap-sm">
      <Segmented
        label={isEssay ? "Number of prompts" : "Number of questions"}
        value={isCustom ? "custom" : String(value)}
        onChange={(v) => {
          setCustom(v === "custom");
          if (v !== "custom") onChange(Number(v));
        }}
        options={[
          ...usual.map((n) => ({ value: String(n), label: String(n) })),
          ...(isEssay && !isCustom ? [] : [{ value: "custom", label: "Custom" }]),
        ]}
      />
      {isCustom && (
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={MAX}
          value={draft ?? String(value)}
          onChange={(e) => {
            setCustom(true); // typing 5 on the way to 50 mustn't close the box
            setDraft(e.target.value);
            const n = Math.floor(Number(e.target.value));
            if (n >= 1) onChange(Math.min(MAX, n));
          }}
          onBlur={() => setDraft(null)}
          aria-label={isEssay ? "Custom number of prompts" : "Custom number of questions"}
          className="w-20 rounded-lg border border-outline-variant bg-surface-container-lowest px-sm py-xs text-body-md text-on-surface tabular-nums"
        />
      )}
    </div>
  );
}
