import "server-only";

import { buildSet, getSetQuestions, previewSet, updateSet } from "@/lib/data";
import type { AttemptResult, BuildSettings, Question, StrengthMap, UserSubject } from "@/lib/data/types";
import { topicTree } from "@/lib/catalog";
import { closestTo, coveredSubtopics, EXAM_LEVEL, fairDifficulty, focusFor, freshFirst, HARD_LEVEL, QUICK_COUNT, QUICK_POOL } from "@/lib/practice/fair-set";

// The 3-question sets that start with one tap. Each builds a slightly bigger
// set and keeps the 3 questions that fit this student best (lib/practice/fair-set.ts).

type Rung = Pick<BuildSettings, "questionType" | "difficulty">;

/**
 * The difficulty bands to try for a level: exam (2–4) or harder (4–5) first,
 * then the other one, for each kind of question in turn. Never the easy band.
 */
const rungsFor = (level: number, types: Rung["questionType"][]): Rung[] =>
  types.flatMap((questionType) =>
    (level >= HARD_LEVEL ? (["harder", "exam"] as const) : (["exam", "harder"] as const)).map((difficulty) => ({ questionType, difficulty })),
  );

/** Multiple choice first (marked instantly); written questions where a subject or topic has none. */
const QUICK_TYPES: Rung["questionType"][] = ["mcq", "mix"];

/** Builds from the first rung with enough questions they haven't had (else the first with enough at all). Null: nothing on these topics. */
async function buildFrom(us: UserSubject, title: string, subtopicIds: string[], rungs: Rung[], pick: (pool: Question[]) => Question[]): Promise<string | null> {
  const settings = (r: Rung): BuildSettings => ({
    ...r,
    subtopicIds,
    count: QUICK_POOL,
    paper: null,
    calculator: true,
    includeHl: us.level === "HL",
    long: false, // 3 quick questions, unseen ones first
    timer: "off",
    mcqFeedback: "each",
    answerOn: "screen",
  });
  type Found = { rung: Rung; unseen: number };
  let chosen: Found | null = null;
  let any: Found | null = null;
  for (const r of rungs) {
    const p = await previewSet(us.subject.id, "mcq_short", us.level, settings(r)).catch(() => null);
    if (!p || p.matching === 0) continue;
    if (p.unseen >= QUICK_COUNT) {
      chosen = { rung: r, unseen: p.unseen };
      break;
    }
    if (p.matching >= QUICK_COUNT) chosen ??= { rung: r, unseen: p.unseen };
    any ??= { rung: r, unseen: p.unseen };
  }
  const found = chosen ?? any;
  if (!found) return null;
  const set = await buildSet(us.subject.id, "mcq_short", us.level, settings(found.rung), { writtenCap: null, save: false });
  const keep = pick(freshFirst(await getSetQuestions(set.id), found.unseen));
  await updateSet(set.id, {
    title: title.slice(0, 120),
    settings: { timer: "off", mcqFeedback: "each", answerOn: "screen" },
    questionIds: keep.length ? keep.map((q) => q.id) : set.questionIds.slice(0, QUICK_COUNT),
  });
  return set.id;
}

/** A topic's subtopics this student can be asked about; [] for a code that isn't one of the subject's topics. */
function topicSubtopics(us: UserSubject, topicCode: string): string[] {
  const topic = topicTree(us.subject.id).find((t) => t.code === topicCode);
  return topic?.subtopics.filter((s) => us.level === "HL" || !s.hlOnly).map((s) => s.id) ?? [];
}

const topicName = (us: UserSubject, code: string) => topicTree(us.subject.id).find((t) => t.code === code)?.name ?? null;

/**
 * 3 exam-level questions on the topic they say they're doing in class. With
 * no topic ("not sure"), 3 from the whole subject.
 */
export async function buildTopicSet(us: UserSubject, label: string, topicCode: string | null): Promise<string> {
  const subtopics = topicCode ? topicSubtopics(us, topicCode) : [];
  const name = topicCode && subtopics.length ? topicName(us, topicCode) : null;
  const rungs = rungsFor(EXAM_LEVEL, QUICK_TYPES);
  const pick = (pool: Question[]) => closestTo(pool, EXAM_LEVEL);
  const id =
    (subtopics.length ? await buildFrom(us, `${label}: ${name ?? us.subject.shortName}`, subtopics, rungs, pick) : null) ??
    (await buildFrom(us, `${label}: ${us.subject.shortName}`, [], rungs, pick));
  if (!id) throw new Error("There are no questions for this subject yet");
  return id;
}

/** 3 exam-level questions on these subtopics and nothing else. Null: there are none. */
export async function buildPartsSet(us: UserSubject, title: string, subtopicIds: string[]): Promise<string | null> {
  if (!subtopicIds.length) return null; // no subtopics would mean the whole subject
  return buildFrom(us, title, subtopicIds, rungsFor(EXAM_LEVEL, QUICK_TYPES), (pool) => closestTo(pool, EXAM_LEVEL));
}

/** The streak set on what they've already practised: shakiest subtopics, at exam level, or hard once they're solid there. Null: nothing practised yet. */
export async function buildReviewSet(us: UserSubject, map: StrengthMap | null, label: string): Promise<string | null> {
  const covered = coveredSubtopics(map?.topics.flatMap((t) => t.subtopics) ?? []);
  if (!covered.length) return null;
  const scores = covered.map((s) => s.score ?? 0);
  const level = fairDifficulty(scores.reduce((a, b) => a + b, 0) / scores.length);
  return buildFrom(us, `${label}: ${us.subject.shortName}`, covered.map((s) => s.id), rungsFor(level, QUICK_TYPES), (pool) => closestTo(pool, level));
}

/**
 * 3 more on the topic where a set lost marks (or the one asked for): the same
 * kind of question, as close as possible to the level where they were lost (but
 * never below exam level), so getting them right wins the marks back. Null: nothing to build.
 */
export async function buildFocusSet(us: UserSubject, result: AttemptResult, subtopicId: string | null): Promise<string | null> {
  const target = focusFor(result.items, subtopicId);
  if (!target || target.type === "extended") return null;
  const level = Math.max(EXAM_LEVEL, target.difficulty);
  return buildFrom(us, `Win back: ${target.subtopic.shortName}`, [target.subtopic.id], rungsFor(level, [target.type, "mix"]), (pool) => closestTo(pool, level));
}
