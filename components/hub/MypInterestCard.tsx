"use client";

import { useState } from "react";
import { saveMypInterest, type MypInterest } from "@/app/lib/actions/myp";
import { MYP_WANTS, MYP_WANT_LABELS, type MypWant } from "./myp-wants";
import { Spinner } from "@/components/spinner";

/** Hub card for MYP students: tell us which MYP tools to build first. */
export function MypInterestCard({ initial }: { initial: MypInterest | null }) {
  const [wants, setWants] = useState<MypWant[]>(initial?.wants ?? []);
  const [note, setNote] = useState(initial?.note ?? "");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(initial !== null);
  const [error, setError] = useState<string | null>(null);

  function toggle(w: MypWant) {
    setSaved(false);
    setWants((cur) => (cur.includes(w) ? cur.filter((x) => x !== w) : [...cur, w]));
  }

  async function submit() {
    setSaving(true);
    setError(null);
    const res = await saveMypInterest(wants, note);
    setSaving(false);
    if (res.success) setSaved(true);
    else setError(res.error);
  }

  return (
    <section className="rounded-lg bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md" aria-labelledby="myp-interest">
      <h2 id="myp-interest" className="font-semibold tracking-[-0.02em] text-body-lg text-on-surface">
        MYP tools are coming
      </h2>
      <p className="text-body-md text-on-surface-variant">
        DiplomaHub is built for the DP, but we want to help MYP students too. Pick what you&apos;d use and we&apos;ll build the most-wanted first.
      </p>
      <div className="flex flex-wrap gap-xs" role="group" aria-label="MYP tools you want">
        {MYP_WANTS.map((w) => {
          const on = wants.includes(w);
          return (
            <button
              key={w}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(w)}
              className={`rounded-full border px-md py-xs text-label-md cursor-pointer ${
                on ? "border-primary bg-primary/10 text-primary font-semibold" : "border-outline-variant text-on-surface hover:border-primary hover:text-primary"
              }`}
            >
              {MYP_WANT_LABELS[w]}
            </button>
          );
        })}
      </div>
      <label className="flex flex-col gap-xs">
        <span className="text-label-md text-on-surface-variant">Anything else? (optional)</span>
        <textarea
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setSaved(false);
          }}
          maxLength={500}
          rows={2}
          className="w-full border border-outline-variant rounded-lg px-3 py-2 text-body-md bg-transparent"
        />
      </label>
      {error && <p className="text-sm text-error">{error}</p>}
      <div className="flex items-center gap-md">
        <button
          type="button"
          onClick={submit}
          disabled={saving || wants.length === 0 || saved}
          className="inline-flex items-center gap-sm rounded-lg bg-primary text-on-primary px-md py-xs text-label-md font-semibold hover:bg-primary/90 disabled:opacity-50 cursor-pointer disabled:cursor-default"
        >
          {saving && <Spinner size={14} />}
          {initial ? "Update" : "Send"}
        </button>
        {saved && <span className="text-label-md text-on-surface-variant">Thanks, we&apos;ve got it.</span>}
      </div>
    </section>
  );
}
