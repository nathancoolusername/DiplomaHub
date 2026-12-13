"use client";

import Link from "next/link";
import { CalendarRange, CalendarSync, ChevronLeft, ChevronRight, Flag, MoreHorizontal, Plus, Share2, Ticket, Upload, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import SessionPicker from "./session-picker";
import { FirstTimeHint } from "@/components/shared/FirstTimeHint";
import { getGreeting } from "./format";
import { kicker, press, pressQuiet, sm } from "@/components/design/kit";

export default function HubHeader({
  firstName,
  isGuest,
  deadlineCount,
  view,
  onChangeView,
  currentDate,
  weekDates,
  onPrev,
  onNext,
  onToday,
  onAddItem,
  onSyncCalendar,
  onImport,
  onShareSet,
  onSets,
  shareSetHint = false,
  session,
  onChangeSession,
}: {
  firstName: string | null;
  isGuest: boolean;
  deadlineCount: number;
  view: "week" | "month";
  onChangeView: (view: "week" | "month") => void;
  currentDate: Date;
  weekDates: Date[];
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onAddItem: () => void;
  onSyncCalendar: () => void;
  onImport: () => void;
  /** Signed in only: opens "Share a set". */
  onShareSet?: () => void;
  /** Signed in only: opens "Your sets" (Hub sets, migration 46). */
  onSets?: () => void;
  /** Show the one-time tip on "Share a set" (signed in, not dismissed, 5+ items). */
  shareSetHint?: boolean;
  session: string;
  onChangeSession: (session: string) => void;
}) {
  const now = new Date();
  const rangeLabel =
    view === "week"
      ? `${weekDates[0].toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${weekDates[6].toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
      : currentDate.toLocaleDateString(undefined, { month: "long", year: "numeric" });

  return (
    <header className="flex flex-col md:flex-row md:items-end justify-between gap-md pt-sm pb-xs">
      {/* The greeting keeps its line (from sm up). The controls sit under it,
          left-aligned, until the screen is wide enough for both side by side. */}
      <div className="flex flex-col gap-1 min-w-0 md:shrink-0">
        <p className={kicker}>Your Hub</p>
        <div className="flex items-center gap-sm flex-wrap">
          <h1 className="text-[clamp(1.9rem,3vw,2.5rem)] leading-tight font-semibold tracking-[-0.03em] text-on-surface sm:whitespace-nowrap">
            {getGreeting(now)}{firstName ? `, ${firstName}` : ""}
          </h1>
          {isGuest && (
            <Link
              href="/login?next=/hub"
              className="inline-flex items-center gap-1 px-sm py-1 rounded-full bg-tertiary-container text-on-tertiary-container text-label-sm font-semibold hover:opacity-80 transition-opacity"
            >
              <UserRound size={12} />
              Guest mode — sign in to save
            </Link>
          )}
        </div>
        {/* A div, not a <p> — SessionPicker's dropdown renders a <div>, and a
            <div> can never legally be a descendant of a <p> (the browser
            silently closes the <p> early, causing a real hydration
            mismatch). This is just a status line, not semantic paragraph
            text, so a div loses nothing. */}
        <div className="text-body-sm text-on-surface-variant flex items-center gap-sm flex-wrap">
          <span>
            {deadlineCount} deadline{deadlineCount === 1 ? "" : "s"} this week
          </span>
          <span className="w-1 h-1 rounded-full bg-outline-variant" aria-hidden="true" />
          <SessionPicker value={session} onChange={onChangeSession} />
        </div>
      </div>

      {/* Add item and Share a set up front; the rest in More. The week controls
          live in the calendar's own toolbar from md up, so here they show on
          phones only (the day list there has none). */}
      <div className="flex flex-col gap-sm items-start xl:items-end">
        <div className="flex flex-wrap items-center gap-sm">
          {!isGuest && onShareSet && (
            <FirstTimeHint
              id="share-set"
              pending={shareSetHint}
              placement="bottom-start"
              text="Revising with friends? Share a date range of your Hub as one code: they get a copy, on your dates or starting the day they pick."
            >
              <button type="button" onClick={onShareSet} className={`${pressQuiet} ${sm} cursor-pointer`}>
                <Share2 size={16} />
                Share a set
              </button>
            </FirstTimeHint>
          )}

          <MoreMenu>
            {!isGuest && onSets && (
              <MenuItem onClick={onSets}>
                <CalendarRange size={16} /> Your sets
              </MenuItem>
            )}
            <MenuItem onClick={onImport}>
              <Upload size={16} /> Import
            </MenuItem>
            <MenuItem onClick={onSyncCalendar}>
              <CalendarSync size={16} /> Sync to calendar
            </MenuItem>
            {!isGuest && (
              <Link href="/codes" role="menuitem" className={menuItem}>
                <Ticket size={16} /> Codes
              </Link>
            )}
            {/* The Hub is the newest, least-tested part of the app: a visible way to report a problem. */}
            <Link href="/feedback" role="menuitem" className={menuItem}>
              <Flag size={16} /> Feedback
            </Link>
          </MoreMenu>

          <button type="button" onClick={onAddItem} className={`${press} ${sm} cursor-pointer`}>
            <Plus size={18} />
            Add item
          </button>
        </div>

        <div className="md:hidden flex flex-wrap items-center gap-sm">
          <div className="inline-flex p-1 rounded-lg bg-surface-container text-on-surface-variant text-label-md">
            {(["week", "month"] as const).map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => onChangeView(v)}
                aria-pressed={view === v}
                className={`px-sm py-1 rounded-md font-semibold capitalize transition-all cursor-pointer ${
                  view === v ? "bg-surface-container-lowest text-primary shadow-xs" : "hover:text-primary"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1 bg-surface-container-lowest px-1 py-1 rounded-lg border border-outline-variant">
            <button
              type="button"
              onClick={onPrev}
              aria-label={view === "week" ? "Previous week" : "Previous month"}
              className="w-7 h-7 flex items-center justify-center rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={onToday}
              className="px-sm py-1 text-label-sm font-bold text-primary hover:bg-surface-container rounded transition-colors cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={onNext}
              aria-label={view === "week" ? "Next week" : "Next month"}
              className="w-7 h-7 flex items-center justify-center rounded text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer"
            >
              <ChevronRight size={18} />
            </button>
            <span className="ml-1 pl-sm border-l border-outline-variant/50 text-label-md text-on-surface font-medium whitespace-nowrap">
              {rangeLabel}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}

const menuItem =
  "flex w-full items-center gap-sm rounded-md px-sm py-2 text-left text-label-lg font-medium text-on-surface hover:bg-surface-container cursor-pointer";

function MenuItem({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="menuitem" onClick={onClick} className={menuItem}>
      {children}
    </button>
  );
}

/** "More": the Hub's less-used tools in one small menu. Closes on a pick, outside click or Escape. */
function MoreMenu({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div className="relative" ref={box}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`${pressQuiet} ${sm} cursor-pointer`}
      >
        <MoreHorizontal size={18} />
        More
      </button>
      {open && (
        <div
          role="menu"
          onClick={() => setOpen(false)}
          className="absolute right-0 md:right-0 top-full mt-xs z-40 w-56 rounded-xl border border-outline-variant bg-surface-raised glass p-1 shadow-[0_18px_40px_-20px_rgb(12_18_34/0.4)]"
        >
          {children}
        </div>
      )}
    </div>
  );
}
