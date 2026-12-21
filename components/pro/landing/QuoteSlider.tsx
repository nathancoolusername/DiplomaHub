"use client";

import { useEffect, useState } from "react";
import { QuoteCard } from "./QuoteCard";
import { TESTIMONIALS } from "./testimonial-quotes";

const QUOTES = TESTIMONIALS.filter((t) => !t.placeholder);
const HOLD_MS = 3500;

/**
 * The student quotes one whole card at a time, for narrow spots (phones, and
 * beside log in and sign up): each holds still, then slides left to the next, round and
 * round. It stops under the pointer; with reduced motion it scrolls by hand.
 */
export function QuoteSlider({ avatars }: { avatars?: Map<string, string> }) {
  // `at` runs one past the end, onto a copy of the first card; then it jumps back to the real one unseen.
  const [{ at, slide }, setPos] = useState({ at: 0, slide: true });
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused || QUOTES.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setPos((p) => (p.at >= QUOTES.length ? { at: 0, slide: false } : { at: p.at + 1, slide: true })), HOLD_MS);
    return () => clearInterval(id);
  }, [paused]);

  if (QUOTES.length === 0) return null;
  return (
    <div
      className="min-w-0 overflow-hidden motion-reduce:overflow-x-auto"
      role="group"
      aria-label="What students say"
      data-no-rise
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
    >
      <ul
        className={`flex ${slide ? "transition-transform duration-500 ease-out motion-reduce:transition-none" : ""}`}
        style={{ transform: `translateX(-${at * 100}%)` }}
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && at >= QUOTES.length) setPos({ at: 0, slide: false });
        }}
      >
        {[...QUOTES, QUOTES[0]].map((t, i) => (
          <li key={i} className="w-full shrink-0" aria-hidden={i === QUOTES.length || undefined}>
            <QuoteCard t={t} src={t.userId ? avatars?.get(t.userId) : undefined} />
          </li>
        ))}
      </ul>
    </div>
  );
}
