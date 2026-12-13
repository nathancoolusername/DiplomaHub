"use client";

import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { PenMark, hand, vars } from "./pen";
import { useScrollProgress } from "./useSeen";

export type FanPaper = { id: string; subject: string; topic: string; text: string; marks: number; got: number };

/**
 * Real bank questions from five subjects with sample marks in red pen: a neat
 * stack that fans out across a tilted desk as you scroll down to it, and closes
 * again as you scroll back up (the outer cards move a little later). The red
 * marks pop in once it's open. Scaled down on narrow screens so it still fits.
 */
export function PaperFan({ papers }: { papers: FanPaper[] }) {
  // The red marks show once it's open (see useScrollProgress for why they don't flicker).
  const [ref, progress, open] = useScrollProgress<HTMLDivElement>(0.95, 0.45);
  const mid = (papers.length - 1) / 2;
  return (
    <div ref={ref} className="relative h-[190px] sm:h-[250px] lg:h-[300px]" style={{ perspective: "1600px" }} aria-hidden="true">
      <div
        className="absolute inset-0 scale-[0.55] sm:scale-75 lg:scale-100"
        style={{ transform: "rotateX(14deg)", transformStyle: "preserve-3d", transformOrigin: "50% 0%" }}
      >
        {papers.map((p, i) => {
          const k = i - mid;
          // This card's own progress: the outer ones start a little later, then ease out.
          const stagger = Math.abs(k) * 0.08;
          const local = Math.min(1, Math.max(0, (progress - stagger) / (1 - mid * 0.08)));
          const e = 1 - Math.pow(1 - local, 3);
          const mix = (a: number, b: number) => a + (b - a) * e;
          const t = `translate(-50%, 0) translateX(${mix(k * 3, k * 236)}px) translateY(${mix(Math.abs(k) * 2, Math.abs(k) * 20)}px) rotate(${mix(k * 1.5, k * 4)}deg)`;
          return (
            <div
              key={p.id}
              className="dm-motion group absolute left-1/2 top-6 w-[224px]"
              style={{ transform: t, transition: "transform 120ms linear", willChange: "transform", zIndex: 10 - Math.abs(k) }}
            >
              <div className="dm-motion relative rounded-xl border border-outline-variant bg-surface-container-lowest p-md pl-12 text-left transition-transform duration-300 group-hover:-translate-y-3 shadow-[0_14px_30px_-18px_rgb(12_18_34/0.25)]">
                <span className="absolute top-0 bottom-0 left-9 w-px bg-margin" />
                <div className="absolute left-0 top-md w-9 flex flex-col items-center">{open && p.got === p.marks && <PenMark right size={20} />}</div>
                <p className="text-label-sm text-on-surface-variant truncate">
                  {p.subject} · {p.topic}
                </p>
                <div className="mt-xs text-label-md leading-snug text-on-surface line-clamp-3 overflow-hidden [&_p]:inline [&_.katex]:text-[0.95em] [&_.katex-display]:inline [&_.katex-display]:m-0">
                  <MathMarkdown>{p.text}</MathMarkdown>
                </div>
                <div className="mt-md flex items-end justify-between">
                  <span className="flex flex-col gap-1">
                    <span className="block h-1 w-24 rounded bg-surface-container" />
                    <span className="block h-1 w-16 rounded bg-surface-container" />
                  </span>
                  {open && (
                    <span className={`dm-pop ${hand} text-[1.5rem] leading-none text-pen`} style={vars({ "--d": `${Math.abs(k) * 90}ms` })}>
                      {p.got}/{p.marks}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
