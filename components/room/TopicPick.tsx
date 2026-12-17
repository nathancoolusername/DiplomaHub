"use client";

import { useState } from "react";
import { Check, ChevronDown, Minus } from "lucide-react";
import { topicTree } from "@/lib/catalog";
import type { Counts, SubjectOption } from "@/lib/room/types";

// The host's topics: a whole topic with one tap, or open it for its subtopics.
// The choice is a list of codes, topics and subtopics mixed; none means all.

type Sub = { code: string; name: string; n: number };
export type TopicRow = Sub & { subs: Sub[] };

/** The subject's topics that have questions at this level (and, with `hard`, hard ones). */
export function topicRows(option: SubjectOption, level: "SL" | "HL", hard: boolean): TopicRow[] {
  const count = (c?: Counts) => (c ? (hard ? (level === "HL" ? c.hl_hard : c.sl_hard) ?? 0 : level === "HL" ? c.hl : c.sl) : 0);
  return topicTree(option.subject_id)
    .map((t) => {
      const o = option.topics.find((x) => x.code === t.code);
      return { code: t.code, name: t.name, n: count(o), subs: t.subtopics.map((s) => ({ code: s.code, name: s.name, n: count(o?.subs?.find((x) => x.code === s.code)) })).filter((s) => s.n > 0) };
    })
    .filter((t) => t.n > 0);
}

/** The chosen codes that still mean something for these rows. */
export const validPicks = (rows: TopicRow[], picked: string[]) => picked.filter((c) => rows.some((t) => t.code === c || t.subs.some((s) => s.code === c)));

/** How many questions a choice leaves. */
export const questionsIn = (rows: TopicRow[], picked: string[]) =>
  rows.reduce((sum, t) => sum + (!picked.length || picked.includes(t.code) ? t.n : t.subs.reduce((n, s) => n + (picked.includes(s.code) ? s.n : 0), 0)), 0);

const box = (on: boolean) => `flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? "border-primary bg-primary text-on-primary" : "border-outline-variant"}`;

export function TopicPick({ rows, picked, onChange }: { rows: TopicRow[]; picked: string[]; onChange: (codes: string[]) => void }) {
  const [openTopic, setOpenTopic] = useState<string | null>(null);
  const names = rows.flatMap((t) => (picked.includes(t.code) ? [t.name] : t.subs.filter((s) => picked.includes(s.code)).map((s) => s.name)));

  const toggleTopic = (t: TopicRow) => {
    const others = picked.filter((c) => c !== t.code && !t.subs.some((s) => s.code === c));
    onChange(picked.includes(t.code) ? others : [...others, t.code]);
  };
  const toggleSub = (t: TopicRow, code: string) => {
    const others = picked.filter((c) => c !== t.code && !t.subs.some((s) => s.code === c));
    // From a whole topic, tapping one takes it out; all of them chosen is the whole topic again.
    const now = picked.includes(t.code) ? t.subs.map((s) => s.code) : t.subs.map((s) => s.code).filter((c) => picked.includes(c));
    const next = now.includes(code) ? now.filter((c) => c !== code) : [...now, code];
    onChange([...others, ...(next.length === t.subs.length ? [t.code] : next)]);
  };

  return (
    <details className="group rounded-lg border border-outline-variant">
      <summary className="flex cursor-pointer list-none items-center gap-sm px-sm py-2.5 text-label-lg text-on-surface [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1 truncate">Topics: <span className="font-semibold">{!names.length ? "all of them" : names.length === 1 ? names[0] : `${names[0]} and ${names.length - 1} more`}</span></span>
        <ChevronDown size={16} className="shrink-0 text-on-surface-variant transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <ul className="border-t border-outline-variant">
        {rows.map((t) => {
          const whole = picked.includes(t.code);
          const some = whole ? t.subs.length : t.subs.filter((s) => picked.includes(s.code)).length;
          const open = openTopic === t.code;
          return (
            <li key={t.code} className="border-b border-outline-variant last:border-b-0">
              <div className="flex items-stretch">
                <button type="button" role="checkbox" aria-checked={whole ? true : some ? "mixed" : false} onClick={() => toggleTopic(t)}
                  className="flex min-h-11 min-w-0 flex-1 items-center gap-sm px-sm py-1.5 text-left text-label-lg text-on-surface hover:bg-surface-container cursor-pointer">
                  <span className={box(whole || some > 0)} aria-hidden="true">{whole ? <Check size={14} /> : some ? <Minus size={14} /> : null}</span>
                  <span className="min-w-0 flex-1">{t.name}</span>
                  <span className="shrink-0 text-label-md tabular-nums text-on-surface-variant">{some && !whole ? `${some} of ${t.subs.length}` : t.n}</span>
                </button>
                {t.subs.length > 1 && (
                  <button type="button" aria-expanded={open} aria-label={`Subtopics of ${t.name}`} onClick={() => setOpenTopic(open ? null : t.code)}
                    className="flex w-11 shrink-0 items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface cursor-pointer">
                    <ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
                  </button>
                )}
              </div>
              {open && (
                <ul className="grid pb-xs pl-lg sm:grid-cols-2" aria-label={`Subtopics of ${t.name}`}>
                  {t.subs.map((s) => {
                    const on = whole || picked.includes(s.code);
                    return (
                      <li key={s.code}>
                        <button type="button" role="checkbox" aria-checked={on} onClick={() => toggleSub(t, s.code)}
                          className="flex min-h-10 w-full items-center gap-sm rounded-md px-sm py-1 text-left text-label-md text-on-surface hover:bg-surface-container cursor-pointer">
                          <span className={box(on)} aria-hidden="true">{on && <Check size={14} />}</span>
                          <span className="min-w-0 flex-1">{s.name}</span>
                          <span className="shrink-0 tabular-nums text-on-surface-variant">{s.n}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </details>
  );
}
