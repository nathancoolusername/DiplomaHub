"use client";

import { ChevronLeft, ChevronRight, Plus } from "lucide-react";

/**
 * The calendar's own toolbar: Week / Month, ‹ Today › and the dates. It sits
 * on the calendar so changing week or month doesn't mean scrolling back up
 * to the Hub header.
 *
 * Phones get two rows, like a phone calendar: a full-width Week | Month
 * switch, then the dates with ‹ Today › beside them (bigger touch targets,
 * short dates). From sm up it's the one row it always was.
 */
export function CalendarToolbar({
  view,
  onChangeView,
  onPrev,
  onNext,
  onToday,
  label,
  shortLabel,
  onAdd,
}: {
  view: "week" | "month";
  onChangeView: (v: "week" | "month") => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  label: string;
  /** Phones: a shorter date line ("14–20 Dec"). Falls back to label. */
  shortLabel?: string;
  /** "Add" on the calendar itself, so adding doesn't mean scrolling back up to the header. (Phones have Add item right above.) */
  onAdd?: () => void;
}) {
  const unit = view === "week" ? "week" : "month";
  const arrow =
    "w-9 h-9 sm:w-auto sm:h-auto sm:p-1 flex items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-primary active:bg-surface-container cursor-pointer";
  return (
    <div className="flex flex-col gap-sm px-sm py-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-md sm:py-xs bg-surface-container-low border-b border-outline-variant">
      <div className="flex items-center justify-between gap-xs sm:justify-start">
        <span className="sm:hidden pl-xs text-body-md font-semibold text-on-surface tabular-nums">{shortLabel ?? label}</span>
        <div className="flex items-center gap-xs">
          <button type="button" onClick={onPrev} aria-label={`Previous ${unit}`} className={arrow}>
            <ChevronLeft size={18} />
          </button>
          <button
            type="button"
            onClick={onToday}
            className="h-9 sm:h-auto px-sm sm:py-0.5 rounded-lg text-label-md font-semibold text-on-surface-variant hover:bg-surface-container hover:text-primary active:bg-surface-container cursor-pointer"
          >
            Today
          </button>
          <button type="button" onClick={onNext} aria-label={`Next ${unit}`} className={arrow}>
            <ChevronRight size={18} />
          </button>
        </div>
        <span className="hidden sm:inline ml-xs text-label-md font-semibold text-on-surface tabular-nums">{label}</span>
      </div>
      <div className="order-first sm:order-none flex items-center gap-sm">
        {onAdd && (
          <button
            type="button"
            onClick={onAdd}
            className="hidden sm:inline-flex items-center gap-1 px-sm py-1 rounded-lg bg-primary text-on-primary text-label-sm font-semibold hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Plus size={14} aria-hidden="true" />
            Add
          </button>
        )}
        <div className="grid grid-cols-2 w-full sm:inline-flex sm:w-auto rounded-lg bg-surface-container p-0.5" role="group" aria-label="Calendar view">
          {(["week", "month"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onChangeView(v)}
              aria-pressed={view === v}
              className={`px-sm py-1.5 sm:py-0.5 rounded-md text-label-md font-semibold cursor-pointer ${
                view === v ? "bg-surface-container-lowest text-primary shadow-xs" : "text-on-surface-variant hover:text-primary"
              }`}
            >
              {v === "week" ? "Week" : "Month"}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
