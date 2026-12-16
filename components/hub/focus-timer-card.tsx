"use client";

import { useEffect, useState } from "react";
import { Maximize2, Pause, Play, RotateCcw, Timer } from "lucide-react";
import { formatTimer, getRemainingMs, type TimerState } from "./timer";

/** The focus timer: one slim bar at the bottom of the Hub, running or not. */
export default function FocusTimerCard({
  timerState,
  taskTitle,
  onStartOrResume,
  onPause,
  onReset,
  onEnterFocusMode,
}: {
  timerState: TimerState;
  taskTitle: string | null;
  onStartOrResume: () => void;
  onPause: () => void;
  onReset: () => void;
  onEnterFocusMode: () => void;
}) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Re-sync `now` right after start/pause/resume/reset (startedAt changes)
  // without calling the impure Date.now() directly during render, and keep
  // it ticking once a second while running so the countdown stays live.
  // Deferring the resync through setTimeout keeps the setState call inside a
  // callback rather than the effect body itself.
  useEffect(() => {
    const resync = setTimeout(() => setNowMs(Date.now()), 0);
    return () => clearTimeout(resync);
  }, [timerState.startedAt, timerState.status]);

  useEffect(() => {
    if (timerState.status !== "running") return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [timerState.status]);

  const remainingMs = getRemainingMs(timerState, nowMs);
  const isRunning = timerState.status === "running";
  const isComplete = timerState.status === "complete";

  const isPaused = timerState.status === "paused";
  const active = timerState.status !== "idle";

  const status = isRunning
    ? (taskTitle ?? "Focusing")
    : isPaused
      ? "Paused"
      : isComplete
        ? "Session complete"
        : "25 minutes on one thing, or start it from a task";

  const quiet =
    "p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors cursor-pointer";

  return (
    <div
      data-tour="timer"
      // While a session is going the bar stays in view at the bottom of the screen; its place and shape don't change.
      // The right end is left clear for the Bro button, which sits on top of it.
      className={`bg-surface-container-lowest border rounded-xl px-md h-14 flex items-center gap-sm ${
        active ? "sticky z-30 bottom-[calc(var(--tabbar-h)+1rem)] border-primary pr-20" : "border-outline-variant"
      }`}
    >
      <Timer size={18} className="text-primary shrink-0" aria-hidden="true" />
      <span className={`text-label-md font-semibold text-on-surface shrink-0 ${active ? "hidden sm:inline" : ""}`}>Focus timer</span>
      <span
        className={`text-body-md tabular-nums shrink-0 ${active ? "font-semibold text-on-surface" : "text-on-surface-variant"}`}
        role="timer"
      >
        {formatTimer(remainingMs)}
      </span>
      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          onClick={isRunning ? onPause : onStartOrResume}
          className="inline-flex items-center gap-1 px-sm py-1 rounded-lg border border-outline-variant text-label-md font-semibold text-on-surface hover:border-primary hover:text-primary transition-colors cursor-pointer"
        >
          {isRunning ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
          {isRunning ? "Pause" : isPaused ? "Resume" : isComplete ? "Start again" : "Start"}
        </button>
        {active && (
          <>
            <button type="button" onClick={onReset} aria-label="Reset timer" title="Reset timer" className={`${quiet} ml-1`}>
              <RotateCcw size={16} />
            </button>
            <button type="button" onClick={onEnterFocusMode} aria-label="Enter focus mode" title="Enter focus mode" className={quiet}>
              <Maximize2 size={16} />
            </button>
          </>
        )}
      </div>
      <span className={`text-label-md truncate min-w-0 hidden sm:inline ${active ? "text-on-surface" : "text-on-surface-variant"}`}>{status}</span>
    </div>
  );
}
