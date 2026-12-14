"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import type { HubItem, SubjectId } from "../mock-data";
import { CALENDAR_BODY_HEIGHT, PX_PER_HOUR, START_HOUR, END_HOUR, isSameDay, layoutOverlappingItems } from "./calendar-utils";
import TaskBlock, { type DragPreview } from "./task-block";
import CurrentTimeLine from "./current-time-line";

export default function DayColumn({
  date,
  dayIndex,
  items,
  isToday,
  selectedItemId,
  dragPreview,
  dragOffsetPx,
  resizePreview,
  columnElsRef,
  onSelect,
  onClose,
  onAddAt,
  onDragPreview,
  onDragCommit,
  onResizePreview,
  onResizeCommit,
}: {
  date: Date;
  dayIndex: number;
  items: HubItem[];
  isToday: boolean;
  selectedItemId: string | null;
  dragPreview: (DragPreview & { id: string }) | null;
  dragOffsetPx: number;
  resizePreview: { id: string; end: Date } | null;
  columnElsRef: React.RefObject<(HTMLDivElement | null)[]>;
  onSelect: (id: string) => void;
  onClose: () => void;
  /** Set when a click on an empty slot should add an item there (not while an item's panel is open). */
  onAddAt?: (start: Date) => void;
  onDragPreview: (id: string, preview: DragPreview) => void;
  onDragCommit: (id: string) => void;
  onResizePreview: (id: string, end: Date) => void;
  onResizeCommit: (id: string) => void;
}) {
  // `items` is always the real, committed set for this day — a dragged item
  // stays put in its original column for the whole gesture (see
  // task-block.tsx) and is only visually offset toward the target day via
  // `dragOffsetPx`, so membership here never depends on the in-flight
  // preview. Apply the time-of-day portion of an active preview so the
  // block's vertical position (and any overlap layout) tracks live.
  const displayItems = items.map((item) => {
    if (resizePreview && resizePreview.id === item.id) {
      return { ...item, end: resizePreview.end };
    }
    if (dragPreview && dragPreview.id === item.id) {
      return { ...item, start: dragPreview.start, end: dragPreview.end };
    }
    return item;
  });

  const layouted = layoutOverlappingItems(displayItems);

  // Where the pointer is over empty calendar (not a block): a soft light
  // follows it, with a faint line and time at the half-hour slot a click adds at.
  const [hover, setHover] = useState<{ min: number; x: number; y: number } | null>(null);
  const slotAt = (offsetY: number) => {
    const last = (END_HOUR - START_HOUR) * 60 - 30;
    return Math.min(last, Math.max(0, Math.floor((offsetY / PX_PER_HOUR) * 2) * 30));
  };
  const slotStart = (min: number) => {
    const d = new Date(date);
    d.setHours(START_HOUR, 0, 0, 0);
    d.setMinutes(d.getMinutes() + min);
    return d;
  };
  const label = (min: number) => {
    const total = START_HOUR * 60 + min;
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  };

  return (
    <div
      className={`relative border-l border-outline-variant/50 ${isToday ? "bg-secondary-container/10" : ""}`}
      style={{ height: CALENDAR_BODY_HEIGHT }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        if (onAddAt) onAddAt(slotStart(slotAt(e.nativeEvent.offsetY)));
        else onClose();
      }}
      onMouseMove={(e) => {
        if (!onAddAt || e.target !== e.currentTarget) return setHover(null);
        const { offsetX: x, offsetY: y } = e.nativeEvent;
        setHover({ min: slotAt(y), x, y });
      }}
      onMouseLeave={() => setHover(null)}
      ref={(el) => {
        if (columnElsRef.current) columnElsRef.current[dayIndex] = el;
      }}
      data-day-index={dayIndex}
      data-day-iso={date.toISOString()}
    >
      {isToday && <CurrentTimeLine />}
      {onAddAt && hover && (
        <>
          {/* The light: a soft glow under the pointer. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute w-40 h-40 -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              left: hover.x,
              top: hover.y,
              background: "radial-gradient(closest-side, color-mix(in srgb, var(--color-primary) 22%, transparent), transparent)",
            }}
          />
          {/* Where a click adds: a faint glowing line and the time. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-1 flex items-center gap-1"
            style={{ top: (hover.min / 60) * PX_PER_HOUR - 7 }}
          >
            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-primary tabular-nums">
              <Plus size={10} aria-hidden="true" />
              {label(hover.min)}
            </span>
            <span
              className="flex-1 h-px rounded-full"
              style={{
                background: "linear-gradient(90deg, var(--color-primary), transparent)",
                boxShadow: "0 0 6px color-mix(in srgb, var(--color-primary) 70%, transparent)",
              }}
            />
          </div>
        </>
      )}
      {layouted.map(({ item, column, columns }) => (
        <TaskBlock
          key={item.id}
          item={item}
          dayIndex={dayIndex}
          isSelected={selectedItemId === item.id}
          isDragging={dragPreview?.id === item.id || resizePreview?.id === item.id}
          left={`${(column / columns) * 100}%`}
          width={`${100 / columns}%`}
          dragOffsetPx={dragPreview?.id === item.id ? dragOffsetPx : 0}
          columnElsRef={columnElsRef}
          onSelect={onSelect}
          onDragPreview={onDragPreview}
          onDragCommit={onDragCommit}
          onResizePreview={onResizePreview}
          onResizeCommit={onResizeCommit}
        />
      ))}
    </div>
  );
}

export function isItemOnDay(item: { start: Date; subjectId: SubjectId | null }, date: Date) {
  return isSameDay(item.start, date);
}
