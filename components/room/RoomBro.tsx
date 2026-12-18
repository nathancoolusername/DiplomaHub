"use client";

import { BroButton } from "@/components/shared/bro/BroButton";
import { useBroOverride, useBroQuestion } from "@/components/shared/bro/bro-visibility";
import type { RoomState } from "@/lib/room/types";

/** When Bro may be open in a room: never while a question, an answer to write, marking or a race is on. */
const BETWEEN = new Set(["lobby", "answer", "review", "results"]);

/**
 * Bro in a live room, only between questions. After a question closes (its
 * answer on screen, or the swap and mark review) that question goes with it,
 * so "why was it B?" just works; the server loads it from the room and checks
 * it has closed and you were there. Without Pro that's the free taste. Guests
 * don't get Bro. While anything is being answered there's no Bro button, and
 * an open bar closes when the next question starts.
 */
export function RoomBro({ state, isPro }: { state: RoomState; isPro: boolean }) {
  const { room, activity, question, me_guest } = state;
  // Above the room chat's message box and reactions (desktop) and the host's bar (phones), not on them.
  useBroOverride(false, 104);
  const closed = !me_guest && activity && question && (room.phase === "answer" || room.phase === "review");
  useBroQuestion(closed ? { attemptId: "", questionId: question.id, label: `Question ${activity.position + 1}`, room: { activityId: activity.id, position: activity.position } } : null);
  if (me_guest || !BETWEEN.has(room.phase)) return null;
  return <BroButton isPro={isPro} />;
}
