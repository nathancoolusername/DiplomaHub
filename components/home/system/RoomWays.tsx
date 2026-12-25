"use client";

import { useState, type ReactNode } from "react";

export type Way = { name: string; body: string; icon: ReactNode };

/**
 * What a room can do, as a row of names: tap one to read about it. Every
 * description sits in the same grid cell, so the section keeps its height
 * (nothing below jumps) and search engines still read them all.
 */
export function RoomWays({ ways }: { ways: Way[] }) {
  const [on, setOn] = useState(0);
  return (
    <div className="flex flex-col gap-md">
      <div role="group" aria-label="What you can do in a room" className="flex flex-wrap gap-xs">
        {ways.map((w, i) => (
          <button
            key={w.name}
            type="button"
            aria-pressed={i === on}
            onClick={() => setOn(i)}
            className={`inline-flex items-center gap-xs rounded-lg border px-sm py-1.5 text-label-lg font-semibold transition-colors cursor-pointer ${
              i === on ? "border-primary text-primary" : "border-outline-variant text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {w.icon}
            {w.name}
          </button>
        ))}
      </div>
      <div className="grid" aria-live="polite">
        {ways.map((w, i) => (
          <p key={w.name} className={`[grid-area:1/1] text-body-md text-on-surface-variant transition-opacity ${i === on ? "" : "invisible opacity-0"}`}>
            {w.body}
          </p>
        ))}
      </div>
    </div>
  );
}
