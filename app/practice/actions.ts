"use server";

import { settleQuestionPhotos } from "@/lib/data/supabase/photo-marks";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { AnswerDraft, AttemptAnswer, BuildSettings, Level, Markscheme, PracticeType, SetPreview, SubjectId } from "@/lib/data/types";
import {
  addExtraClass,
  buildSet,
  getUserSubject,
  previewSet,
  redeemShareCode,
  confirmMarks,
  createRedoSet,
  createSimilarSet,
  reportQuestion,
  getAttemptResult,
  getSetQuestions,
  startOrResumeAttempt,
  finishAttempt,
  discardAttempt,
  completeScheduledSet,
  scheduleSet,
  getViewer,
  requirePro,
  removeExtraClass,
  setSubjectLevel,
  requestSubject,
  revealMarkscheme,
  saveAnswer,
  saveSet,
  unsaveSet,
  renameSet,
  updateSet,
  rebuildSet,
  deleteSet,
  setCoreSubjects,
  shareSet,
  getUserSubjects,
  getSubjectsWithQuestions,
  getPastSets,
  getStreakSubject,
  getClassTopics,
  setClassTopics,
  getStrengthMap,
  type SubjectChoice,
} from "@/lib/data";
import { links } from "@/lib/practice/links";
import { REPORT_KINDS, REPORT_NOTE_MAX, type ReportKind } from "@/lib/practice/report";
import { checkRateLimit } from "@/app/lib/ratelimit";
import { onlyInClass } from "@/lib/practice/fair-set";
import { buildFocusSet, buildReviewSet, buildTopicSet } from "./quick-set";

// Thin wrappers. Server actions are reachable by direct POST, so each one
// starts with getViewer(), which throws for signed-out callers; ownership is
// then enforced by RLS and the database functions themselves.

export async function saveAnswerAction(attemptId: string, questionId: string, draft: AnswerDraft): Promise<void> {
  await getViewer();
  await saveAnswer(attemptId, questionId, draft);
}

export async function revealMarkschemeAction(attemptId: string, questionId: string): Promise<Markscheme> {
  await getViewer();
  return revealMarkscheme(attemptId, questionId);
}

export async function finishAttemptAction(attemptId: string): Promise<never> {
  await getViewer();
  // Questions Bro marked from photos on the way; never block finishing on it.
  const photos = (when: "before" | "after") => settleQuestionPhotos(attemptId, when).catch((e) => console.error("photo marks, finishing:", e?.message));
  await photos("before");
  const attempt = await finishAttempt(attemptId);
  await photos("after");
  // Tick off any study session scheduled for this set; never block finishing on it.
  await completeScheduledSet(attempt.setId).catch(() => {});
  revalidatePath("/hub");
  redirect(links.attempt(attemptId));
}

/**
 * A printed paper back on screen (its code, or Mark paper): the letters
 * circled for the multiple-choice questions are saved, every blank written
 * answer counts as "on paper", and the attempt is finished, so the student
 * lands on the markscheme to tick their marks. An unfinished attempt of the
 * set carries on: anything typed there stays.
 */
export async function markPaperAction(setId: string, mcq: Record<string, string>): Promise<{ href: string }> {
  await getViewer();
  const [questions, { attempt, answers }] = await Promise.all([getSetQuestions(setId), startOrResumeAttempt(setId)]);
  const byId = new Map(answers.map((a) => [a.questionId, a]));
  await Promise.all(
    questions.map((q) => {
      const a = byId.get(q.id);
      if (a && a.marksAwarded !== null) return null; // already marked during the set
      const draft: AnswerDraft = {
        partAnswers: a?.partAnswers ?? {},
        selectedOption: a?.selectedOption ?? null,
        onPaper: a?.onPaper ?? false,
        tickedPoints: a?.tickedPoints ?? {},
        criterionMarks: a?.criterionMarks ?? {},
        flagged: a?.flagged ?? false,
        timeSpentS: a?.timeSpentS ?? 0,
      };
      if (q.type === "mcq") {
        const pick = mcq[q.id];
        if (!pick || !q.options?.some((o) => o.key === pick) || pick === draft.selectedOption) return null;
        return saveAnswer(attempt.id, q.id, { ...draft, selectedOption: pick });
      }
      const typed = Object.values(draft.partAnswers).some((t) => t?.trim());
      return typed || draft.onPaper ? null : saveAnswer(attempt.id, q.id, { ...draft, onPaper: true });
    }),
  );
  await finishAttempt(attempt.id);
  await completeScheduledSet(setId).catch(() => {});
  revalidatePath("/hub");
  revalidatePath("/practice", "layout");
  // Returned, not redirect(): the page navigates, so its error handling only sees real failures.
  return { href: links.attempt(attempt.id) };
}

/** Deletes an unfinished set from "Pick up where you left off" (Hub and Practice). */
export async function discardAttemptAction(attemptId: string): Promise<void> {
  await getViewer();
  await discardAttempt(attemptId);
  revalidatePath("/hub");
  revalidatePath("/practice", "layout");
}

export async function confirmMarksAction(
  attemptId: string,
  ticks: Record<string, AttemptAnswer["tickedPoints"]>,
  essayMarks: Record<string, AttemptAnswer["criterionMarks"]> = {},
): Promise<void> {
  await getViewer();
  await confirmMarks(attemptId, ticks, essayMarks);
}

export async function redoWrongAction(attemptId: string): Promise<never> {
  await getViewer();
  const set = await createRedoSet(attemptId);
  redirect(links.play(set.id));
}

/** "Try similar questions": a new question for each one that lost marks. */
export async function similarSetAction(attemptId: string): Promise<never> {
  await getViewer();
  const set = await createSimilarSet(attemptId);
  redirect(links.play(set.id));
}

/** "Report a problem" on a question: lands in Admin → Practice. */
export async function reportQuestionAction(questionId: string, kind: ReportKind, note: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const viewer = await getViewer();
  if (typeof questionId !== "string" || !Object.hasOwn(REPORT_KINDS, kind)) return { ok: false, error: "Pick what's wrong first." };
  const limit = await checkRateLimit("write", viewer.id);
  if (!limit.allowed) return { ok: false, error: limit.error };
  try {
    await reportQuestion(questionId, kind, String(note ?? "").trim().slice(0, REPORT_NOTE_MAX));
    return { ok: true };
  } catch {
    return { ok: false, error: "Couldn't send it. Try again in a moment." };
  }
}

export async function saveSetAction(setId: string): Promise<void> {
  await getViewer();
  await saveSet(setId);
}

/** Renames a set the student owns (RLS keeps it to their own). */
export async function renameSetAction(setId: string, name: string): Promise<void> {
  await getViewer();
  await renameSet(setId, name);
  revalidatePath("/practice", "layout");
  revalidatePath("/hub");
}

/** Saves edits to a set before starting it; with `thenStart`, opens the player. */
export async function updateSetAction(
  setId: string,
  edit: Parameters<typeof updateSet>[1],
  thenStart = false,
): Promise<void> {
  await getViewer();
  await updateSet(setId, edit);
  revalidatePath("/practice", "layout");
  revalidatePath("/hub");
  if (thenStart) redirect(links.play(setId));
}

/** Saves new build settings for a set (and its name); with `thenStart`, opens the player. */
export async function rebuildSetAction(setId: string, settings: BuildSettings, name: string | null, thenStart = false): Promise<void> {
  await getViewer();
  await rebuildSet(setId, settings, name?.trim() || null);
  revalidatePath("/practice", "layout");
  revalidatePath("/hub");
  if (thenStart) redirect(links.play(setId));
}

/** Deletes a set (or, if it has results, just takes it out of My sets). */
export async function deleteSetAction(setId: string): Promise<"deleted" | "removed"> {
  await getViewer();
  const r = await deleteSet(setId);
  revalidatePath("/practice", "layout");
  revalidatePath("/hub");
  revalidatePath("/");
  return r;
}

/** The student's name for a new set, if they typed one; otherwise the built-in title stays. */
async function applyName<T extends { id: string; title: string }>(set: T, name?: string | null): Promise<T> {
  const clean = name?.trim().slice(0, 120);
  if (!clean || clean === set.title) return set;
  await renameSet(set.id, clean);
  return { ...set, title: clean };
}

export async function unsaveSetAction(setId: string): Promise<void> {
  await getViewer();
  await unsaveSet(setId);
}

export async function shareSetAction(setId: string): Promise<string> {
  await getViewer();
  return shareSet(setId);
}

// ── subjects (user_subjects) ─────────────────────────────────────────────

export async function setCoreSubjectsAction(core: SubjectChoice[]): Promise<void> {
  await getViewer();
  await setCoreSubjects(core);
  revalidatePath("/practice", "layout");
}

export async function addExtraClassAction(choice: SubjectChoice): Promise<void> {
  await getViewer();
  await addExtraClass(choice);
  revalidatePath("/practice", "layout");
}

export async function setSubjectLevelAction(subjectId: SubjectId, level: Level): Promise<void> {
  await getViewer();
  await setSubjectLevel(subjectId, level);
  revalidatePath("/practice", "layout");
}

export async function removeExtraClassAction(subjectId: SubjectId): Promise<void> {
  await getViewer();
  await removeExtraClass(subjectId);
  revalidatePath("/practice", "layout");
}

// ── Build your set ───────────────────────────────────────────────────────

async function subjectLevel(subjectId: SubjectId): Promise<Level> {
  const us = await getUserSubject(subjectId);
  if (!us) throw new Error("You don't take this subject");
  return us.level;
}

export async function previewSetAction(subjectId: SubjectId, practiceType: PracticeType, settings: BuildSettings): Promise<SetPreview> {
  await getViewer();
  return previewSet(subjectId, practiceType, await subjectLevel(subjectId), settings);
}

/** Go: builds the set and opens the player. Practice is free with no limit. */
export async function goAction(subjectId: SubjectId, practiceType: PracticeType, settings: BuildSettings, name: string | null = null): Promise<never> {
  await getViewer();
  const level = await subjectLevel(subjectId);
  const set = await applyName(await buildSet(subjectId, practiceType, level, settings, { writtenCap: null, save: false }), name);
  redirect(links.play(set.id));
}

/**
 * "Keep your streak": 3 quick questions in today's subject, which rotates
 * daily through the student's own subjects, languages and essay-only subjects
 * left out (getStreakSubject); with none of those, the subject of their latest
 * set (else their first core subject with questions).
 *
 * With a topic (they picked it), exam-level questions on it, and it joins the
 * topics they've done in class. With none, it goes over what they've practised
 * before, shakiest first, and only topics they've done in class: older sets
 * asked about any topic, so an answer alone doesn't mean they were taught it.
 *
 * `subjectId` is the subject the card showed, so a card left open past
 * midnight still opens what it says.
 */
export async function streakSetAction(topicCode: string | null = null, subjectId: string | null = null): Promise<never> {
  await getViewer();
  const shown = typeof subjectId === "string" ? await getUserSubject(subjectId) : null;
  const us = shown ?? (await getStreakSubject().catch(() => null)) ?? (await fallbackStreakSubject());
  if (!us) redirect(links.practice());
  const label = "Streak set";
  const topic = typeof topicCode === "string" ? topicCode : null;
  const inClass = (await getClassTopics(us.subject.id).catch(() => undefined)) ?? null;
  if (topic) {
    // Never in the way of practising: if this doesn't save, the set still opens.
    if (inClass && !inClass.includes(topic)) await setClassTopics(us.subject.id, [...inClass, topic]).catch(() => {});
    redirect(links.play(await buildTopicSet(us, label, topic)));
  }
  const map = await getStrengthMap(us.subject.id).catch(() => null);
  const review = await buildReviewSet(us, map && inClass ? onlyInClass(map, inClass) : map, label);
  if (review) redirect(links.play(review));
  // Nothing practised yet on what they've done in class: start with the first of those topics.
  redirect(links.play(await buildTopicSet(us, label, inClass?.[0] ?? null)));
}

/** The topics they've done in class in one of their subjects (the streak card asks once; they can change it there). */
export async function saveClassTopicsAction(subjectId: string, codes: string[]): Promise<void> {
  await getViewer();
  const us = typeof subjectId === "string" ? await getUserSubject(subjectId) : null;
  if (!us || !Array.isArray(codes)) throw new Error("You don't take this subject");
  await setClassTopics(us.subject.id, codes.filter((c) => typeof c === "string"));
}

/**
 * One tap from lost marks to 3 questions that can win them back: the results
 * page, and Home a few days later. The topic and level come from the student's
 * own marked attempt. Essays have nothing short to offer, so those open "Build
 * your set" on the topic.
 */
export async function winBackAction(attemptId: string, subtopicId: string | null = null): Promise<never> {
  await getViewer();
  const result = await getAttemptResult(attemptId);
  if (!result || result.attempt.status !== "marked") redirect(links.practice());
  const us = await getUserSubject(result.set.subjectId);
  if (!us) redirect(links.practice()); // they've dropped the subject since
  const wanted = typeof subtopicId === "string" ? subtopicId : null;
  const setId = await buildFocusSet(us, result, wanted);
  redirect(setId ? links.play(setId) : links.build(us.subject.id, result.set.practiceType, wanted ? [wanted] : []));
}

/** The streak set's subject before the daily rotation: latest set's, else first core. */
async function fallbackStreakSubject() {
  const [subjects, withQuestions, recent] = await Promise.all([
    getUserSubjects(),
    getSubjectsWithQuestions().catch(() => null),
    getPastSets({ limit: 5 }).catch(() => []),
  ]);
  const usable = subjects.filter(
    (us) => us.subject.supportedTypes.includes("mcq_short") && (!withQuestions || withQuestions.includes(us.subject.id)),
  );
  const lastId = recent.map((p) => p.set.subjectId).find((id) => usable.some((us) => us.subject.id === id));
  return usable.find((u) => u.subject.id === lastId) ?? usable.find((u) => u.isCore) ?? usable[0] ?? null;
}

export async function saveBuiltSetAction(
  subjectId: SubjectId,
  practiceType: PracticeType,
  settings: BuildSettings,
  name: string | null = null,
): Promise<{ setId: string; title: string }> {
  await getViewer();
  const set = await applyName(await buildSet(subjectId, practiceType, await subjectLevel(subjectId), settings, { writtenCap: null, save: true }), name);
  return { setId: set.id, title: set.title };
}

/**
 * Schedule (Pro): saves the set to My sets (or reuses `setId` when these
 * settings were already saved) and adds a study session to the Hub that opens it.
 */
export async function scheduleSetAction(
  subjectId: SubjectId,
  practiceType: PracticeType,
  settings: BuildSettings,
  slot: { title: string; startAt: string; endAt: string },
  setId: string | null = null,
  name: string | null = null,
): Promise<{ setId: string; title: string; itemId: string }> {
  await requirePro("Scheduling is part of DiplomaPro");
  const start = new Date(slot.startAt);
  const end = new Date(slot.endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) throw new Error("Pick a start and end time");
  if (end.getTime() - start.getTime() > 8 * 3600_000) throw new Error("A session can be at most 8 hours");

  const set = setId
    ? { setId, title: slot.title }
    : await (async () => {
        const built = await applyName(await buildSet(subjectId, practiceType, await subjectLevel(subjectId), settings, { writtenCap: null, save: true }), name);
        return { setId: built.id, title: built.title };
      })();
  const title = slot.title.trim().slice(0, 200) || set.title;
  const itemId = await scheduleSet(set.setId, { title, subjectId, startAt: start.toISOString(), endAt: end.toISOString() });
  revalidatePath("/hub");
  revalidatePath("/");
  return { setId: set.setId, title, itemId };
}

/** Schedule (Pro) for a set already in My sets: a study session on the Hub that opens it. */
/** A Hub slot from a Schedule dialog: real times, at most 8 hours, a title. */
function checkSlot(slot: { title: string; startAt: string; endAt: string }) {
  const start = new Date(slot.startAt);
  const end = new Date(slot.endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) throw new Error("Pick a start and end time");
  if (end.getTime() - start.getTime() > 8 * 3600_000) throw new Error("A session can be at most 8 hours");
  return { title: String(slot.title ?? "").trim().slice(0, 200) || "Practice set", startAt: start.toISOString(), endAt: end.toISOString() };
}

export async function scheduleSavedSetAction(setId: string, slot: { title: string; startAt: string; endAt: string }): Promise<{ title: string; itemId: string }> {
  await requirePro("Scheduling is part of DiplomaPro");
  if (typeof setId !== "string" || !setId) throw new Error("Set not found");
  const clean = checkSlot(slot);
  const itemId = await scheduleSet(setId, clean);
  revalidatePath("/hub");
  revalidatePath("/");
  return { title: clean.title, itemId };
}

/**
 * Schedule a redo from the results page (Pro): new questions like the ones they
 * lost marks on, those same questions (a new redo set) or the whole set again, saved to My sets and put on
 * the Hub as a study session that opens it.
 */
export async function scheduleRedoAction(
  attemptId: string,
  which: "similar" | "wrong" | "all",
  slot: { title: string; startAt: string; endAt: string },
): Promise<{ title: string; itemId: string; setId: string }> {
  await requirePro("Scheduling is part of DiplomaPro");
  const clean = checkSlot(slot);
  const result = await getAttemptResult(attemptId);
  if (!result || result.attempt.status !== "marked") throw new Error("Set not found");
  const setId = which === "similar" ? (await createSimilarSet(attemptId)).id : which === "wrong" ? (await createRedoSet(attemptId)).id : result.set.id;
  await saveSet(setId);
  const itemId = await scheduleSet(setId, clean);
  revalidatePath("/hub");
  revalidatePath("/");
  revalidatePath("/practice", "layout");
  return { title: clean.title, itemId, setId };
}

export async function redeemCodeAction(code: string): Promise<{ ok: true; setId: string; title: string } | { ok: false; error: string }> {
  await getViewer();
  try {
    const set = await redeemShareCode(code);
    return { ok: true, setId: set.id, title: set.title };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't redeem that code" };
  }
}

/** "Request this subject": records that the student wants practice here (no questions yet). */
export async function requestSubjectAction(subjectId: SubjectId, level: Level): Promise<void> {
  const us = await getUserSubject(subjectId);
  if (!us) throw new Error("You don't take this subject");
  await requestSubject(subjectId, us.subject.name, level);
  revalidatePath("/practice");
  revalidatePath(`/practice/${subjectId}`);
}
