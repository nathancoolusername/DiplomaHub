/**
 * How far through the Diploma someone is, from the start of DP1 to their
 * first exam, as a whole percentage. May sessions start on 1 September two
 * years before the exams; November ones on 1 February the year before.
 * Null before the Diploma starts and once exams have begun.
 */
export function dpProgress(firstExamDate: string, nowMs: number): number | null {
  const exam = new Date(firstExamDate);
  const year = exam.getUTCFullYear();
  const start = exam.getUTCMonth() < 7 ? Date.UTC(year - 2, 8, 1) : Date.UTC(year - 1, 1, 1);
  const end = exam.getTime();
  if (nowMs < start || nowMs >= end) return null;
  return Math.floor(((nowMs - start) / (end - start)) * 100);
}
