"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Timer } from "lucide-react";
import { DeskNotes } from "@/components/desk-notes/DeskNotes";
import { NoteThisButton } from "@/components/desk-notes/NoteThisButton";
import { BroAvatar } from "@/components/shared/BroAvatar";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { card, field, lift, press, pressQuiet, sm } from "@/components/design/kit";
import type { PublicSubjectInfo } from "@/lib/marketing/public-questions";
import { Disclaimer } from "./parts";
import { useArrows } from "./useArrows";

// Language A has essays, so its guided go is planning one: a question, five
// minutes on the clock, and three boxes that Bro talks them through in order.

const BOXES = [
  { id: "claim", label: "Your answer in one sentence", say: "Start here: answer the question in one sentence. No quotes yet." },
  { id: "first", label: "Work 1: the moment that proves it", say: "Now your first work. One moment, not the whole plot." },
  { id: "second", label: "Work 2: the same idea, done differently", say: "Second work. Where does it disagree with the first? That's your comparison." },
] as const;
const FIVE = 5 * 60;

export function EssayDesk({ essays, subject, lang }: { essays: string[]; subject: PublicSubjectInfo; lang?: string }) {
  const [at, setAt] = useState(0);
  const [plans, setPlans] = useState<Record<string, string>>({});
  const [left, setLeft] = useState<number | null>(null);
  const box = useRef<HTMLElement>(null);
  const go = (by: 1 | -1) => {
    setAt((at + by + essays.length) % essays.length);
    setLeft(null);
  };
  useArrows(box, () => go(-1), () => go(1));
  const running = left !== null && left > 0;
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((s) => (s === null ? s : Math.max(0, s - 1))), 1000);
    return () => clearInterval(t);
  }, [running]);
  if (essays.length === 0) return null;

  const key = (box: string) => `${at}-${box}`;
  const todo = BOXES.find((b) => !plans[key(b.id)]?.trim());
  const say = left === 0 && todo ? "Time. In the real exam you'd start writing now, so finish the plan and go." : (todo?.say ?? "That's a plan you could write from. Try another, or write this one up.");
  return (
    <div className="flex flex-col gap-xl">
      <div className="w-full max-w-[860px] mx-auto flex flex-col gap-md">
        <article ref={box} className={`${card} ${lift} relative min-w-0`}>
          <span className="absolute top-0 bottom-0 left-10 md:left-14 w-px bg-margin" aria-hidden="true" />
          <div className="relative rounded-t-xl border-b border-outline-variant bg-surface-container-low flex items-center gap-sm md:gap-md pl-xs md:pl-sm pr-md py-sm">
            <BroAvatar size={32} state="notification" />
            <p key={say} aria-live="polite" className="dm-rise flex-1 min-w-0 text-body-md font-medium text-on-surface">
              {say}
            </p>
            <button type="button" onClick={() => setLeft(FIVE)} className={`${pressQuiet} ${sm} tabular-nums cursor-pointer`} aria-label={left === null ? "Start five minutes" : "Start the five minutes again"}>
              <Timer size={16} aria-hidden="true" /> {left === null ? "5 min" : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
            </button>
          </div>
          <div className="relative py-lg pr-md md:pr-xl pl-14 md:pl-20 flex flex-col gap-lg">
            <span className="absolute left-0 w-10 md:w-14 top-lg text-center text-title-lg font-semibold text-on-surface tabular-nums" aria-hidden="true">
              {at + 1}.
            </span>
            <header className="flex items-start justify-between gap-sm">
              <p className="pt-1 text-label-md text-on-surface-variant">
                Paper 2 · Question {at + 1} of {essays.length}
              </p>
              <NoteThisButton key={at} guest link={{ href: `/questions/${subject.slug}`, label: `${subject.name} · Paper 2` }} />
            </header>
            {/* Every question is in the page, for search engines; one shows at a time. */}
            {essays.map((e, i) => (
              <div key={i} hidden={i !== at} lang={lang} className="text-headline-md leading-snug font-medium text-on-surface">
                <MathMarkdown>{e}</MathMarkdown>
              </div>
            ))}
            {BOXES.map((b) => (
              <label key={key(b.id)} className="flex flex-col gap-xs text-label-lg font-semibold text-on-surface">
                {b.label}
                <textarea rows={2} value={plans[key(b.id)] ?? ""} onChange={(e) => setPlans((p) => ({ ...p, [key(b.id)]: e.target.value }))} className={`${field} font-normal resize-y`} />
              </label>
            ))}
          </div>
          <footer className="relative border-t border-outline-variant rounded-b-xl bg-surface-container-lowest px-md py-sm flex flex-wrap items-center justify-end gap-sm">
            <button type="button" onClick={() => go(-1)} aria-label="Previous question" className={`${pressQuiet} ${sm} mr-auto cursor-pointer`}>
              <ArrowLeft size={16} aria-hidden="true" />
            </button>
            <Link href={`/signup?next=${encodeURIComponent(`/practice/${subject.id}`)}`} prefetch={false} className={`${todo ? pressQuiet : press} ${sm}`}>
              Write it up, free
            </Link>
            <button type="button" onClick={() => go(1)} className={`${pressQuiet} ${sm} cursor-pointer`}>
              Next <ArrowRight size={16} aria-hidden="true" />
            </button>
          </footer>
        </article>
        <Disclaimer />
      </div>
      <DeskNotes initial={[]} page={`questions/${subject.slug}`} guest title="Your desk" />
    </div>
  );
}
