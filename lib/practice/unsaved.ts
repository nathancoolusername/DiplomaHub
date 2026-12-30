import type { AttemptAnswer } from "@/lib/data/types";

// Answers that didn't reach the server, kept in this browser until they do, so
// closing the page (or a flat battery) doesn't lose them. Opening the set
// again here sends them.

/** Older than this they're dropped: the set may have moved on, on another device. */
const KEEP_MS = 24 * 3600_000;
const key = (attemptId: string) => `dp-unsaved:${attemptId}`;

type Draft = Pick<AttemptAnswer, "partAnswers" | "selectedOption" | "onPaper" | "tickedPoints" | "criterionMarks" | "flagged">;

/** Remembers the answers of these questions, or forgets the attempt when there are none. */
export function keepUnsaved(attemptId: string, questionIds: Set<string>, answers: Record<string, AttemptAnswer>) {
  if (questionIds.size === 0) return forgetUnsaved(attemptId);
  const drafts: Record<string, Draft> = {};
  for (const id of questionIds) {
    const { partAnswers, selectedOption, onPaper, tickedPoints, criterionMarks, flagged } = answers[id];
    drafts[id] = { partAnswers, selectedOption, onPaper, tickedPoints, criterionMarks, flagged };
  }
  try {
    localStorage.setItem(key(attemptId), JSON.stringify({ at: Date.now(), drafts }));
  } catch {
    // private browsing or full: the page still keeps trying
  }
}

export function forgetUnsaved(attemptId: string) {
  try {
    localStorage.removeItem(key(attemptId));
  } catch {
    // nothing was kept
  }
}

export function readUnsaved(attemptId: string): Record<string, Draft> {
  try {
    const kept = JSON.parse(localStorage.getItem(key(attemptId)) ?? "null") as { at: number; drafts: Record<string, Draft> } | null;
    if (kept && Date.now() - kept.at < KEEP_MS) return kept.drafts;
    if (kept) forgetUnsaved(attemptId);
  } catch {
    // unreadable: as if nothing was kept
  }
  return {};
}
