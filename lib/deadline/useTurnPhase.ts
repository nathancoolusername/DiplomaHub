"use client";

import { useCallback, useSyncExternalStore } from "react";
import { NEW_CARD_MS, REVEAL_MS } from "./config";
import type { RoomRound } from "./types";

export type TurnPhase = "new" | "ready" | "live";

/** The prompt shows (waiting for Go) for this long before the turn starts. */
const READY_MS = REVEAL_MS - NEW_CARD_MS;

const phaseAt = (start: number, now: number): TurnPhase => (now >= start ? "live" : start - now > READY_MS ? "new" : "ready");

/**
 * Where a turn is: in a new prompt's reveal ("new": the New prompt card, then
 * "ready": the prompt, waiting for Go) or "live" (the clock runs). The server
 * starts a new prompt's first turn in the future (migration 20270116); before
 * that migration runs, turn_started_at is always now and this is always "live".
 */
export function useTurnPhase(round: Pick<RoomRound, "turn_started_at"> | null, offset: number): TurnPhase {
  const start = round ? Date.parse(round.turn_started_at) - offset : 0; // in this browser's clock
  const subscribe = useCallback(
    (changed: () => void) => {
      const left = start - Date.now();
      if (left <= 0) return () => {};
      // Wake at each boundary: the end of the New prompt card, then Go.
      const timers = [left - READY_MS, left].filter((ms) => ms > 0).map((ms) => setTimeout(changed, ms + 5));
      return () => timers.forEach(clearTimeout);
    },
    [start],
  );
  return useSyncExternalStore(subscribe, () => (round ? phaseAt(start, Date.now()) : "live"), () => "live");
}
