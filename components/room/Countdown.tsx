"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

/** Seconds left on the question, by the server's clock: a number and a bar that runs down. */
export function Countdown({ openedAt, seconds, offset }: { openedAt: string; seconds: number; offset: number }) {
  const left = () => Math.min(seconds, Math.max(0, (Date.parse(openedAt) + seconds * 1000 - (Date.now() + offset)) / 1000));
  const [s, setS] = useState(left);
  useEffect(() => {
    const t = setInterval(() => setS(left()), 250);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- left() reads exactly these
  }, [openedAt, seconds, offset]);
  const whole = Math.ceil(s);
  const hot = s <= 10;
  return (
    <span className="flex items-center gap-sm" role="timer" aria-label={`${whole} seconds left`}>
      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-container-high sm:w-28" aria-hidden="true">
        <span className={`rm-bar block h-full rounded-full ${hot ? "bg-error" : "bg-primary"}`} style={{ width: `${(s / seconds) * 100}%` }} />
      </span>
      <span className={`inline-flex items-center gap-1 text-label-lg font-semibold tabular-nums ${hot ? "text-error" : "text-on-surface-variant"}`}>
        <Clock size={14} aria-hidden="true" />{Math.floor(whole / 60)}:{String(whole % 60).padStart(2, "0")}
      </span>
    </span>
  );
}
