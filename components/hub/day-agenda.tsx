"use client";

import { useRef, useState } from "react";
import { Check } from "lucide-react";
import { CalendarToolbar } from "./calendar/calendar-toolbar";
import type { HubItem, SubjectId } from "./mock-data";
import { getItemColor } from "./subject-colors";
import { ITEM_TYPE_META } from "./item-type-meta";
import { formatTime, isSameDay } from "./calendar/calendar-utils";

export default function DayAgenda({
  weekDates,
  items,
  activeSubjectIds,
  selectedItemId,
  onSelect,
  onClose,
  toolbar,
}: {
  weekDates: Date[];
  items: HubItem[];
  activeSubjectIds: Set<SubjectId>;
  selectedItemId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
  /** The week controls, on the calendar like the computer view's (phones). */
  toolbar?: { onPrev: () => void; onNext: () => void; onToday: () => void; onChangeView: (v: "week" | "month") => void };
}) {
  const today = new Date();
  const todayIndex = () => weekDates.findIndex((d) => isSameDay(d, today));
  // The day picked, by weekday, so a new week keeps it (or jumps to today when today is in it).
  const [activeIndex, setActiveIndex] = useState(() => Math.max(0, todayIndex()));
  const weekKey = weekDates[0].getTime();
  const [seenWeek, setSeenWeek] = useState(weekKey);
  if (seenWeek !== weekKey) {
    // A new week: adjusted while rendering (React's pattern for state that follows a prop).
    setSeenWeek(weekKey);
    const t = todayIndex();
    if (t >= 0) setActiveIndex(t);
  }
  const activeDate = weekDates[activeIndex] ?? weekDates[0];

  // Swipe left or right across the day list for the next or previous week.
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current;
    touch.current = null;
    if (!start || !toolbar) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) (dx < 0 ? toolbar.onNext : toolbar.onPrev)();
  };

  const label = `${weekDates[0].toLocaleDateString(undefined, { month: "short", day: "numeric" })} – ${weekDates[6].toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`;
  const shortLabel = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).formatRange(weekDates[0], weekDates[6]);

  // All-day items (tests without a time, deadlines) first, then the timed ones.
  const dayItems = items
    .filter((item) => item.subjectId === null || activeSubjectIds.has(item.subjectId))
    .filter((item) => isSameDay(item.start, activeDate))
    .sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.getTime() - b.start.getTime());

  return (
    <div
      className="bg-surface-container-lowest border border-outline-variant rounded-xl overflow-hidden flex flex-col"
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {toolbar && <CalendarToolbar view="week" {...toolbar} label={label} shortLabel={shortLabel} />}
      {/* All seven days across the width, like a phone calendar's week strip. */}
      <div className="grid grid-cols-7 border-b border-outline-variant bg-surface-container-low">
        {weekDates.map((date, i) => {
          const isToday = isSameDay(date, today);
          const isActive = isSameDay(date, activeDate);
          return (
            <button
              key={i}
              type="button"
              onClick={() => setActiveIndex(i)}
              aria-pressed={isActive}
              className={`flex flex-col items-center gap-1 py-sm min-w-0 border-b-2 transition-colors cursor-pointer ${
                isActive ? "border-primary" : "border-transparent"
              }`}
            >
              <span className={`text-[11px] font-semibold ${isToday ? "text-primary" : "text-on-surface-variant"}`}>
                {date.toLocaleDateString(undefined, { weekday: "short" })}
              </span>
              <span
                className={`text-label-md font-bold flex items-center justify-center w-8 h-8 rounded-full ${
                  isActive ? "bg-primary text-on-primary" : isToday ? "text-primary" : "text-on-surface"
                }`}
              >
                {date.getDate()}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className="flex flex-col divide-y divide-outline-variant/40 min-h-40"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {dayItems.length === 0 && (
          <p className="text-body-md text-on-surface-variant text-center py-xl">Nothing scheduled this day.</p>
        )}
        {dayItems.map((item) => {
          const color = getItemColor(item);
          const { Icon } = ITEM_TYPE_META[item.type];
          const done = item.status === "done";
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`flex items-center gap-sm px-md py-md text-left border-l-[3px] hover:bg-surface-container transition-colors cursor-pointer ${
                selectedItemId === item.id ? "bg-surface-container" : ""
              } ${done ? "opacity-60" : ""}`}
              style={{ borderLeftColor: color.base }}
            >
              <span className="text-label-sm text-on-surface-variant font-semibold w-14 shrink-0">
                {item.allDay ? "All day" : formatTime(item.start)}
              </span>
              {done ? (
                <Check size={14} className="shrink-0 text-on-surface-variant" />
              ) : (
                <Icon size={14} className="shrink-0" style={{ color: color.base }} />
              )}
              <span className={`min-w-0 text-body-md font-semibold ${done ? "line-through text-on-surface-variant" : "text-on-surface"}`}>
                {item.title}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
