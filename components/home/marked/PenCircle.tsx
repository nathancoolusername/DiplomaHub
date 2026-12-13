"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { vars } from "./pen";

/**
 * A light red-pen ring that draws itself around a word or two: on page load,
 * and again each time it comes back into view after being scrolled away.
 */
export function PenCircle({ children, delay = 650 }: { children: ReactNode; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  // Bumped on each return to view; a new key replays the stroke.
  const [round, setRound] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let left = false;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) left = true;
        else if (left && e.intersectionRatio >= 0.9) {
          left = false;
          setRound((n) => n + 1);
        }
      },
      { threshold: [0, 0.9] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <span ref={ref} className="relative inline-block whitespace-nowrap">
      {children}
      <svg
        className="pointer-events-none absolute -left-[5%] -top-[14%] w-[110%] h-[128%] overflow-visible"
        viewBox="0 0 200 60"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path
          key={round}
          className="dm-draw"
          style={vars({ "--d": `${round === 0 ? delay : 150}ms`, "--t": "900ms" })}
          pathLength={1}
          d="M14 33 C 12 14, 72 6, 112 8 C 160 10, 194 18, 190 33 C 186 49, 128 56, 90 54 C 46 52, 8 46, 12 30 C 14 22, 32 15, 54 12"
          fill="none"
          stroke="var(--color-pen)"
          strokeWidth="2"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </span>
  );
}
