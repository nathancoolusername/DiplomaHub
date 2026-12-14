import type { UserSubject } from "@/lib/data/types";

// The daily streak set rotates: one subject a day, through the student's own
// subjects in order (core first, as user_subjects gives them), then round
// again. Languages (groups 1 and 2: Language A, Language B, ab initio) are
// left out, and so is anything without quick questions (essay-only subjects
// like History, and subjects with no questions yet).

const LANGUAGE_GROUPS = new Set([1, 2]);

/** The subjects the streak set cycles through, in order. */
export function streakRotation(subjects: UserSubject[], withQuestions: string[] | null): UserSubject[] {
  return subjects.filter(
    (us) =>
      !LANGUAGE_GROUPS.has(us.subject.ibGroup) &&
      us.subject.supportedTypes.includes("mcq_short") &&
      (!withQuestions || withQuestions.includes(us.subject.id)),
  );
}

/** Whole days since 1970-01-01 for a "YYYY-MM-DD" date. */
const dayNumber = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / 86_400_000);

/**
 * Today's streak subject: the same all day (by the student's date), the next
 * one in the loop tomorrow. Null when no subject qualifies.
 */
export function streakSubjectFor(subjects: UserSubject[], withQuestions: string[] | null, date: string): UserSubject | null {
  const list = streakRotation(subjects, withQuestions);
  const day = dayNumber(date);
  if (!list.length || !Number.isFinite(day)) return null;
  return list[((day % list.length) + list.length) % list.length];
}
