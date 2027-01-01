import type { AttemptResult, Question, StrengthMap, SubtopicStrength } from "@/lib/data/types";

// Choosing questions a student can fairly be asked, for the short sets that
// start with one tap: the first set, the streak set, and "3 more on this" from
// the results page and Home. Pure, so the tests can run it.

/** Questions in a one-tap set. */
export const QUICK_COUNT = 3;
/** How many the database picks for us to choose from. */
export const QUICK_POOL = 20;

/**
 * The part of the pool to choose from. The database lists questions they
 * haven't had first; a repeat can't win a mark back, so repeats only come in
 * when there aren't enough new ones.
 */
export const freshFirst = <T>(pool: T[], unseen: number): T[] => pool.slice(0, Math.max(QUICK_COUNT, unseen));

type Pickable = Pick<Question, "id" | "type" | "difficulty" | "totalMarks">;

const marksThenId = (a: Pickable, b: Pickable) => a.totalMarks - b.totalMarks || (a.id < b.id ? -1 : 1);

/** Exam level, on the 1–5 scale: the one-tap sets never aim lower (Nathan: no super easy ones). */
export const EXAM_LEVEL = 3;
/** Hard, for topics they're already solid on. */
export const HARD_LEVEL = 4;

/**
 * The ones that can win a lost mark back, closest to where it was lost: at
 * least as hard as that question (dp_marks_won_back needs that), but no harder
 * than it has to be. Easier ones only when there aren't enough. Easiest first.
 */
export function closestTo<T extends Pickable>(pool: T[], difficulty: number, count = QUICK_COUNT): T[] {
  const away = (q: T) => (q.difficulty >= difficulty ? q.difficulty - difficulty : 10 + difficulty - q.difficulty);
  return [...pool]
    .sort((a, b) => away(a) - away(b) || marksThenId(a, b))
    .slice(0, count)
    .sort((a, b) => a.difficulty - b.difficulty || marksThenId(a, b));
}

/** Subtopics worth coming back to: answered before, shakiest first. Never one they haven't met. */
export function coveredSubtopics(subtopics: SubtopicStrength[], max = 5): SubtopicStrength[] {
  return subtopics
    .filter((s) => s.answeredCount > 0)
    .sort((a, b) => (a.score ?? 0) - (b.score ?? 0))
    .slice(0, max);
}

/**
 * The subtopics they've really practised, from the sets they finished. Left
 * out: the one-tap sets named after the whole subject. Until 29 December 2026
 * those asked about any topic, taught or not ("First look" still does for
 * "not sure"), and since then a streak set only goes back over older ones, so
 * neither says anything about what they've been taught.
 */
export function practisedOnPurpose(rows: { subtopic: string; setTitle: string | null }[], subjectName: string): string[] {
  const random = new Set([`Streak set: ${subjectName}`, `First look: ${subjectName}`]);
  return [...new Set(rows.filter((r) => !r.setTitle || !random.has(r.setTitle)).map((r) => r.subtopic))];
}

/** The strength map with only these subtopics. */
export const onlySubtopics = <T extends Pick<StrengthMap, "topics">>(map: T, ids: string[]): T => ({
  ...map,
  topics: map.topics.map((t) => ({ ...t, subtopics: t.subtopics.filter((s) => ids.includes(s.id)) })),
});

/** How hard a set on topics they've met should be, from their score there (0–1): exam level, then hard once it's solid. */
export function fairDifficulty(score: number | null): number {
  return score !== null && score >= 0.7 ? HARD_LEVEL : EXAM_LEVEL;
}

type Item = AttemptResult["items"][number];
export type LostTopic = {
  subtopic: Item["subtopic"];
  lost: number;
  possible: number;
  /** Where most of those marks went, and the easiest question they were lost on. */
  type: "mcq" | "short" | "extended";
  difficulty: number;
};

/** Marks per subtopic: a mixed-topic question counts each part under its own topic. */
function marksByTopic(item: Item): { subtopic: Item["subtopic"]; possible: number; got: number }[] {
  const { question, answer, partSubtopics, subtopic } = item;
  if (!partSubtopics) return [{ subtopic, possible: question.totalMarks, got: answer.marksAwarded ?? 0 }];
  return question.parts.map((part) => {
    const points = item.markscheme.parts.find((p) => p.label === part.label)?.markPoints ?? [];
    const got = [...new Set(answer.tickedPoints[part.label] ?? [])].reduce((n, i) => n + (points[i]?.marks ?? 0), 0);
    return { subtopic: partSubtopics[part.label] ?? subtopic, possible: part.marks, got: Math.min(got, part.marks) };
  });
}

/** Where the marks went, most lost first (a tie goes to the topic that lost the bigger share). */
export function lostTopics(items: Item[]): LostTopic[] {
  const by = new Map<string, LostTopic & { byType: Record<string, number> }>();
  for (const item of items) {
    for (const { subtopic, possible, got } of marksByTopic(item)) {
      const lost = Math.max(0, possible - got);
      const t = by.get(subtopic.id) ?? { subtopic, lost: 0, possible: 0, type: item.question.type, difficulty: 5, byType: {} };
      t.lost += lost;
      t.possible += possible;
      if (lost > 0) {
        t.byType[item.question.type] = (t.byType[item.question.type] ?? 0) + lost;
        t.difficulty = Math.min(t.difficulty, item.question.difficulty);
      }
      by.set(subtopic.id, t);
    }
  }
  return [...by.values()]
    .filter((t) => t.lost > 0)
    .map(({ byType, ...t }) => ({ ...t, type: Object.entries(byType).sort((a, b) => b[1] - a[1])[0][0] as LostTopic["type"] }))
    .sort((a, b) => b.lost - a.lost || b.lost / b.possible - a.lost / a.possible);
}

/**
 * What "3 questions on this" should build from a marked set: the topic asked
 * for, or the one that lost most. A topic that lost nothing in this set can
 * still have marks open from an older one (Home brings those back): then it's
 * that topic at the level they last met it. Null: nothing to go on.
 */
export function focusFor(items: Item[], subtopicId: string | null): Omit<LostTopic, "lost" | "possible"> | null {
  const lost = lostTopics(items);
  if (!subtopicId) return lost[0] ?? null;
  const hit = lost.find((t) => t.subtopic.id === subtopicId);
  if (hit) return hit;
  for (const { question, subtopic, partSubtopics } of items) {
    const met = [subtopic, ...Object.values(partSubtopics ?? {})].find((s) => s.id === subtopicId);
    if (met) return { subtopic: met, type: question.type, difficulty: question.difficulty };
  }
  return null;
}

/** A lost mark comes back after this long: soon enough to matter, late enough to test what stuck. */
export const WIN_BACK_AFTER_DAYS = 2;
/** Older than this, Home stops bringing it up (Progress still counts it). */
export const WIN_BACK_UNTIL_DAYS = 14;

type Touch = { attemptId: string; markedAt: string; subjectId: string; subtopicCode: string };
export type WinBack = { attemptId: string; subjectId: string; subtopicCode: string; open: number };

/**
 * The lost marks to bring back today: the topic with the most still open, last
 * practised between 2 and 14 days ago. `touches` are the topics of recent
 * marked sets; practising a topic again starts its wait over.
 */
export function winBackPick(touches: Touch[], open: { subjectId: string; subtopicCode: string; open: number }[], now: number): WinBack | null {
  const last = new Map<string, Touch>();
  for (const t of touches) {
    const key = `${t.subjectId}:${t.subtopicCode}`;
    const seen = last.get(key);
    if (!seen || Date.parse(t.markedAt) > Date.parse(seen.markedAt)) last.set(key, t);
  }
  const DAY = 86_400_000;
  const due = open.flatMap((o) => {
    const t = last.get(`${o.subjectId}:${o.subtopicCode}`);
    const days = t ? (now - Date.parse(t.markedAt)) / DAY : -1;
    return t && o.open > 0 && days >= WIN_BACK_AFTER_DAYS && days <= WIN_BACK_UNTIL_DAYS ? [{ attemptId: t.attemptId, subjectId: o.subjectId, subtopicCode: o.subtopicCode, open: o.open }] : [];
  });
  return due.sort((a, b) => b.open - a.open || (a.subtopicCode < b.subtopicCode ? -1 : 1))[0] ?? null;
}
