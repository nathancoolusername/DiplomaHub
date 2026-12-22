/** Longest message a student can send Bro, in characters: room for a few pages of pasted notes. Checked in the inputs and by the server. */
export const BRO_MAX_MESSAGE = 8000;

/**
 * Which of a chat's messages Bro reads: the last `keep`, and up to `step` older ones. The start
 * only moves every `step` messages, because a start that moves with every message changes the
 * beginning of the request, and then the cached conversation never matches.
 */
export function broHistoryStart(total: number, keep = 40, step = 20): number {
  return total <= keep ? 0 : Math.floor((total - keep) / step) * step;
}

export const isBroMessageTooLong = (text: string) => text.trim().length > BRO_MAX_MESSAGE;
