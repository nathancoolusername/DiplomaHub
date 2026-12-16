import "server-only";

import { buildSet, previewSet, renameSet } from "@/lib/data";
import type { BuildSettings, UserSubject } from "@/lib/data/types";

/**
 * 3 quick questions from every topic of one subject, feedback after each:
 * the streak set, and the first set a new student opens from Welcome.
 * Multiple choice first (marked instantly, about a minute); subjects without
 * 3 multiple-choice questions fall back to mixed. Returns the set's id.
 */
export async function buildQuickSet(us: UserSubject, title: string): Promise<string> {
  const base: BuildSettings = {
    subtopicIds: [],
    questionType: "mcq",
    count: 3,
    difficulty: "exam",
    paper: null,
    calculator: true,
    includeHl: us.level === "HL",
    timer: "off",
    mcqFeedback: "each",
    answerOn: "screen",
  };
  const mcq = await previewSet(us.subject.id, "mcq_short", us.level, base).catch(() => null);
  const settings: BuildSettings = mcq && mcq.matching >= 3 ? base : { ...base, questionType: "mix" };
  const set = await buildSet(us.subject.id, "mcq_short", us.level, settings, { writtenCap: null, save: false });
  if (title !== set.title) await renameSet(set.id, title.slice(0, 120));
  return set.id;
}
