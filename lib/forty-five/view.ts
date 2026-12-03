// What a game looks like to the browser: solved groups only, everything once
// it's over. Pure (no database), so guests and the dev demo share it.

import { apply, applyHint, evaluate, hintFor, replay, type GameState, type Group } from "./engine.ts";
import type { GuessResponse, HintResponse, PlayView, PublicGroup, PublicHint } from "./types.ts";

/** What a hint gives away: the group's subject ("Mixed" groups take words from several subjects). */
export const hintOf = (g: Group): PublicHint => ({ difficulty: g.difficulty, subject: g.subject === "Mixed" ? "Mixed subjects" : (g.subject ?? "Mixed subjects") });

export const toPublic = (g: Group): PublicGroup => ({ difficulty: g.difficulty, label: g.label, words: g.words, explanation: g.explanation });

export function view(groups: Group[], s: GameState, seconds: number | null, startedAt: string | null = null): PlayView {
  const byTier = new Map(groups.map((g) => [g.difficulty as number, g]));
  return {
    guesses: s.guesses,
    hints: s.hints.map((d) => hintOf(byTier.get(d)!)),
    moves: s.guesses.length + s.hints.length,
    mistakes: s.mistakes,
    solved: s.solved.map((d) => toPublic(byTier.get(d)!)),
    finished: s.finished,
    won: s.won,
    score: s.score,
    seconds,
    startedAt,
    reveal: s.finished ? groups.map(toPublic) : null,
  };
}

/** A guest guess: replay the browser's log, check the new guess, store nothing. */
export function guestGuess(groups: Group[], log: string[][], words: string[]): GuessResponse {
  const state = replay(groups, log);
  const ev = evaluate(groups, state, words);
  if (!ev.ok) return { ok: false, reason: ev.reason, play: view(groups, state, null) };
  const next = apply(state, words, ev);
  return { ok: true, result: ev.result, ...(ev.group ? { group: toPublic(ev.group) } : {}), play: view(groups, next, null) };
}


/** A guest hint: replay the browser's log, name the next group, store nothing. */
export function guestHint(groups: Group[], log: string[][]): HintResponse {
  const state = replay(groups, log);
  if (state.finished) return { ok: false, reason: "finished", play: view(groups, state, null) };
  const h = hintFor(groups, state);
  if (!h) return { ok: false, reason: "no_hint", play: view(groups, state, null) };
  return { ok: true, hint: hintOf(h), play: view(groups, applyHint(state, h), null) };
}
