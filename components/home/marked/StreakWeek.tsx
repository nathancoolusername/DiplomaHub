"use client";

import { Flame } from "lucide-react";
import { useSeen } from "./useSeen";
import { vars } from "./pen";

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** An example week: the days fill in one by one each time it scrolls into view, then the flame. */
export function StreakWeek({ days = 5 }: { days?: number }) {
  const [ref, seen] = useSeen<HTMLDivElement>(0.6, true);
  return (
    <div ref={ref} className="flex items-center gap-1.5" role="img" aria-label={`Example: a ${days}-day streak`}>
      {DAYS.map((d, i) => {
        const on = seen && i < days;
        return (
          <span
            key={i}
            aria-hidden="true"
            className={`dm-motion w-9 h-9 rounded-[50%] flex items-center justify-center text-label-sm font-semibold ${
              on ? "bg-on-surface text-surface scale-100" : "bg-surface-container-lowest text-on-surface-variant ring-1 ring-inset ring-outline-variant scale-[0.92]"
            }`}
            style={{
              transition: `background-color 300ms ${i * 140}ms, color 300ms ${i * 140}ms, transform 400ms cubic-bezier(0.2, 0.8, 0.2, 1.4) ${i * 140}ms`,
            }}
          >
            {d}
          </span>
        );
      })}
      {seen && (
        <span
          aria-hidden="true"
          className="dm-pop ml-sm inline-flex items-center gap-0.5 text-label-md font-semibold text-[light-dark(#c2410c,#fdba74)]"
          style={vars({ "--d": `${days * 140 + 60}ms` })}
        >
          <Flame size={14} className="fill-current" />
          {days}
        </span>
      )}
    </div>
  );
}
