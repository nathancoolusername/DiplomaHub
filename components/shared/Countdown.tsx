"use client";

import Link from "next/link";
import { ArrowRight, CalendarPlus } from "lucide-react";
import type { CalendarItem, ExamSession } from "@/lib/data/types";
import { dpProgress } from "@/lib/dp-progress";
import { calendarDaysUntil, useNow } from "./use-now";

function daysLabel(days: number) {
  if (days <= 0) return "Today";
  return days === 1 ? "1 day" : `${days} days`;
}

/**
 * Home's countdown: the nearest item ticked "Show a countdown" (big), or the
 * final exams when there isn't one, then how much of the Diploma is done.
 * The invitation to add a test goes for good once they've had a countdown.
 */
export function Countdown({
  nextItem,
  session,
  showAddTest,
  addItemHref = "/hub?add=1",
}: {
  nextItem: CalendarItem | null;
  session: ExamSession | null;
  /** They've never had a test counting down here. */
  showAddTest: boolean;
  addItemHref?: string;
}) {
  const now = useNow();
  const itemDays = now !== null && nextItem ? calendarDaysUntil(nextItem.startsAt, now) : null;
  const sessionDays = now !== null && session ? calendarDaysUntil(session.firstExamDate, now) : null;
  const done = now !== null && session ? dpProgress(session.firstExamDate, now) : null;
  // Nothing to count down to once their exams have started.
  const exams = session && (sessionDays === null || sessionDays >= 0) ? session : null;
  const invite = showAddTest && !nextItem;
  if (!nextItem && !exams && !invite) return null;

  const bigDays = nextItem ? itemDays : sessionDays;

  return (
    <div className="flex flex-col gap-md w-full md:w-72 shrink-0">
      {(nextItem || exams) && (
        <div className="flex flex-col gap-xs md:text-right">
          <p className="font-semibold tracking-[-0.02em] text-headline-lg text-primary leading-none tabular-nums">
            {bigDays === null ? " " : <span className="rise inline-block">{daysLabel(bigDays)}</span>}
          </p>
          <p className="text-body-md text-on-surface">
            {bigDays === 0 ? "" : "until "}
            {nextItem ? <span className="font-semibold">{nextItem.title}</span> : `your final exams (${exams!.label})`}
          </p>
        </div>
      )}

      {/* Kept in place (unseen) until the date is known, so nothing below jumps. */}
      {exams && (now === null || done !== null || nextItem) && (
        <div className={`flex flex-col gap-xs ${now === null ? "invisible" : ""}`}>
          {(now === null || done !== null) && (
            <div
              role="progressbar"
              aria-label="How much of the Diploma is done"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={done ?? 0}
              className="h-1.5 rounded-full bg-on-surface/12 overflow-hidden"
            >
              <div className="h-full rounded-full bg-primary transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${done ?? 0}%` }} />
            </div>
          )}
          <p className="flex flex-wrap justify-between md:justify-end gap-x-md text-label-md text-on-surface-variant tabular-nums">
            {nextItem && <span className={now === null || done !== null ? "md:mr-auto" : ""}>{sessionDays === 0 ? "Finals start today" : `${daysLabel(sessionDays ?? 1)} to finals`}</span>}
            {(now === null || done !== null) && (
              <span>
                <span className="font-semibold text-on-surface">{done ?? 0}%</span> of the DP done
              </span>
            )}
          </p>
        </div>
      )}

      {invite && (
        <Link
          href={addItemHref}
          className="group flex items-center gap-sm rounded-lg border border-dashed border-outline px-md py-sm transition-colors hover:border-primary"
        >
          <CalendarPlus size={18} className="shrink-0 text-primary" aria-hidden="true" />
          <span className="flex-1 min-w-0">
            <span className="block text-label-lg font-semibold text-on-surface">Got a test coming up?</span>
            <span className="block text-label-md text-on-surface-variant">Add it and count down to it here</span>
          </span>
          <ArrowRight size={16} className="shrink-0 text-primary transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
