/**
 * The study session "Plan time" makes for a deadline. Suggestions look for
 * this title to know the time is already planned, so both use this.
 */
export function planTitle(deadlineTitle: string): string {
  return `Work on ${deadlineTitle}`.slice(0, 200);
}
