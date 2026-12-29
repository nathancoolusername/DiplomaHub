import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { subjectById } from "@/lib/catalog";
import type { AttemptResult, Markscheme } from "@/lib/data/types";
import { limitTier, photoMarkCap, typedMarkCap } from "@/lib/plans";
import { hasTyped, leftToCheck, withLostTicks, withPhotoTicks, type PhotoMarks, type PhotoPart } from "@/lib/practice/photo-marks";
import type { ToMark } from "@/lib/practice/photo-marks-run";
import { db, requireUserId } from "./client";
import { toAnswer, toMarkscheme, toQuestion } from "./map";
import { confirmMarks } from "./practice";
import { getProStatus } from "./pro";

// Photo marking (migration 20270213120000). Written with the service role only.

export class PhotoMarksNotReadyError extends Error {}
const checkPhotos = (error: { code?: string; message: string } | null) => {
  if (!error) return;
  if (["42P01", "PGRST205", "PGRST202"].includes(error.code ?? "")) throw new PhotoMarksNotReadyError("Photo marking isn't in the database yet");
  throw new Error(error.message);
};

type Allowance = { /** null: no cap. */ left: number | null; cap: number | null; /** This set is already one of them: marking more of it is free. */ counted: boolean };
/** Sets from photos, and sets with typed answers: each has its own count. */
export type PhotoAllowance = Allowance & { typed: Allowance };

/** What's left this month, and what Bro already read in this set. Null before the migration. */
export async function getPhotoMarking(attemptId: string): Promise<{ allowance: PhotoAllowance; marks: PhotoMarks | null } | null> {
  const [uid, pro] = await Promise.all([requireUserId(), getProStatus()]);
  const tier = limitTier(pro);
  const month = `${new Date().toISOString().slice(0, 7)}-01T00:00:00Z`;
  const sb = await db();
  const counted = (key: "set_key" | "set_key:attempt_id") => sb.from("photo_marks").select(`id, pages, ${key}`).eq("user_id", uid).eq("refunded", false).gte("created_at", month);
  const [used, last] = await Promise.all([
    // One set is one marking, however many photos (migration 20270215120000).
    counted("set_key").then((r) => (r.error?.code === "42703" ? counted("set_key:attempt_id") : r)),
    sb.from("photo_marks").select("result").eq("attempt_id", attemptId).not("result", "is", null).order("created_at"),
  ]);
  try {
    checkPhotos(used.error);
    checkPhotos(last.error);
  } catch (e) {
    if (e instanceof PhotoMarksNotReadyError) return null;
    throw e;
  }
  // Two rounds of photos for one set: later pages add to the earlier ones.
  const all = (last.data ?? []).map((r) => r.result as PhotoMarks);
  const rows = (used.data ?? []) as unknown as { id: string; pages: number; set_key: string | null }[];
  const allowance = (cap: number | null, typed: boolean): Allowance => {
    const sets = new Set(rows.filter((r) => (r.pages === 0) === typed).map((r) => r.set_key ?? r.id));
    return { cap, left: cap === null ? null : Math.max(0, cap - sets.size), counted: sets.has(attemptId) };
  };
  const marks = all.length ? all.reduce(mergeMarks) : null;
  return { allowance: { ...allowance(photoMarkCap(tier), false), typed: allowance(typedMarkCap(tier), true) }, marks };
}

export function mergeMarks(a: PhotoMarks, b: PhotoMarks): PhotoMarks {
  const parts = { ...a.parts };
  for (const [q, p] of Object.entries(b.parts)) parts[q] = { ...parts[q], ...p };
  return { parts, essays: { ...a.essays, ...b.essays } };
}

/** Bro is on this set's typed answers right now (another tab, or a reload while it was marking). */
export async function typedMarkRunning(attemptId: string): Promise<boolean> {
  const uid = await requireUserId();
  const since = new Date(Date.now() - 4 * 60_000).toISOString();
  const { data, error } = await createAdminClient().from("photo_marks").select("id").eq("attempt_id", attemptId).eq("user_id", uid).eq("pages", 0).eq("refunded", false).is("result", null).gte("created_at", since).limit(1);
  checkPhotos(error);
  return !!data?.length;
}

/** `pages`: 0 for typed answers. */
export async function claimPhotoMark(attemptId: string, pages: number): Promise<{ allowed: true; id: string } | { allowed: false; reason: "used" | "busy" | "full" | "banned" | "gone" }> {
  const [uid, pro] = await Promise.all([requireUserId(), getProStatus()]);
  const { data, error } = await createAdminClient().rpc("dp_claim_photo_mark", { p_user: uid, p_attempt: attemptId, p_pages: pages, p_cap: (pages ? photoMarkCap : typedMarkCap)(limitTier(pro)) });
  checkPhotos(error);
  return data;
}

/** Didn't work out: it doesn't count towards the month. */
export async function refundPhotoMark(id: string, usd: number | null = null): Promise<void> {
  const { error } = await createAdminClient().from("photo_marks").update({ refunded: true, usd }).eq("id", id);
  if (error) console.error("photo mark refund:", error.message);
}

/**
 * Keeps the marks and puts them on the answers: what they wrote, and the
 * ticks. True when that settles the whole set, which is then marked for good;
 * otherwise the student does what's left (leftToCheck).
 */
export async function savePhotoMarks(id: string, result: AttemptResult, marks: PhotoMarks, usd: number, /** Typed answers: a question left empty is just empty, not missing from the photos. */ typedOnly = false): Promise<boolean> {
  const uid = await requireUserId();
  const admin = createAdminClient();
  checkPhotos((await admin.from("photo_marks").update({ result: marks, usd }).eq("id", id).eq("user_id", uid)).error);
  // `result` was loaded with the student's own rights, so the attempt is theirs. Confirmed meanwhile: leave the marks alone.
  const { data: att, error } = await admin.from("attempts").select("status").eq("id", result.attempt.id).eq("user_id", uid).single();
  if (error) throw new Error(error.message);
  if (att.status !== "marking") return true;
  const ticks = withPhotoTicks(Object.fromEntries(result.items.map((i) => [i.question.id, i.answer.tickedPoints])), marks);
  await Promise.all(
    result.items
      .filter((i) => marks.parts[i.question.id])
      .map(async ({ question: { id: qid }, answer }) => {
        const typed = Object.fromEntries(Object.entries(answer.partAnswers).filter(([, t]) => t?.trim()));
        const read = Object.fromEntries(Object.entries(marks.parts[qid]).map(([label, p]) => [label, p.work]));
        const { error } = await admin
          .from("attempt_answers")
          // What they typed themselves stays as it is.
          .update({ part_answers: { ...read, ...typed }, ticked_points: ticks[qid], ...(marks.essays[qid] && { criterion_marks: { ...answer.criterionMarks, ...marks.essays[qid] } }) })
          .eq("attempt_id", result.attempt.id)
          .eq("question_id", qid)
          .is("marks_awarded", null);
        if (error) throw new Error(error.message);
      }),
  );
  // Pages added in an earlier round count too.
  const all = mergeMarks((await getPhotoMarking(result.attempt.id))?.marks ?? marks, marks);
  const { unsure, missing } = leftToCheck(result.items, all);
  if (unsure.length || (typedOnly ? missing.filter((q) => q.item.answer.onPaper || hasTyped(q.item.answer)) : missing).length) return false;
  await confirmMarks(result.attempt.id, {}, {});
  const by = await admin.from("attempt_answers").update({ marked_by: "bro" }).eq("attempt_id", result.attempt.id).in("question_id", Object.keys(all.parts));
  if (by.error) console.error("photo marks, marked by:", by.error.message);
  return true;
}

/** One written question of an untimed set in progress, ready for markPhotos; null when it can't be marked (yet). */
export async function loadPhotoQuestion(attemptId: string, questionId: string): Promise<ToMark | null> {
  const uid = await requireUserId();
  const admin = createAdminClient();
  const [att, q, ans, before] = await Promise.all([
    admin.from("attempts").select("user_id, timed, status").eq("id", attemptId).maybeSingle(),
    admin.from("questions").select("*").eq("id", questionId).maybeSingle(),
    admin.from("attempt_answers").select("*").eq("attempt_id", attemptId).eq("question_id", questionId).maybeSingle(),
    admin.from("photo_marks").select("result").eq("attempt_id", attemptId).eq("user_id", uid).gt("pages", 0).not("result", "is", null),
  ]);
  for (const { error } of [att, q, ans]) if (error) throw new Error(error.message);
  if (att.data?.user_id !== uid || att.data.timed || att.data.status !== "in_progress" || !q.data || !ans.data) return null;
  const question = toQuestion(q.data);
  const subject = subjectById(question.subjectId);
  if (question.type !== "short" || !subject) return null;
  const answer = toAnswer(ans.data);
  // What Bro copied from an earlier photo isn't something they typed.
  const copied = (label: string, text: string) => (before.data ?? []).some((r) => (r.result as PhotoMarks).parts[questionId]?.[label]?.work === text);
  const partAnswers = Object.fromEntries(Object.entries(answer.partAnswers).filter(([label, t]) => t?.trim() && !copied(label, t)));
  const item = { question, answer: { ...answer, partAnswers, marksAwarded: null }, markscheme: toMarkscheme({ ...q.data, question_id: q.data.id }) };
  return { subject, items: [item as unknown as AttemptResult["items"][number]] };
}

export type MarkedQuestion = { parts: Record<string, PhotoPart>; tickedPoints: Record<string, number[]>; partAnswers: Record<string, string>; onPaper: boolean; markscheme: Markscheme };

/** Marks for one question, during the set: ticks in, markscheme open, as if they'd ticked it themselves. */
export async function saveQuestionMarks(id: string, attemptId: string, { items: [{ question, answer, markscheme }] }: Pick<AttemptResult, "items">, marks: PhotoMarks, usd: number): Promise<MarkedQuestion> {
  const uid = await requireUserId();
  const admin = createAdminClient();
  checkPhotos((await admin.from("photo_marks").update({ result: marks, usd }).eq("id", id).eq("user_id", uid)).error);
  const parts = marks.parts[question.id];
  const typed = answer.partAnswers;
  const got = {
    tickedPoints: withPhotoTicks({ [question.id]: answer.tickedPoints }, marks)[question.id],
    partAnswers: { ...Object.fromEntries(Object.entries(parts).map(([label, p]) => [label, p.work])), ...typed },
    onPaper: answer.onPaper || !Object.keys(typed).length,
  };
  const { error } = await admin
    .from("attempt_answers")
    .update({ ticked_points: got.tickedPoints, part_answers: got.partAnswers, on_paper: got.onPaper, revealed: true })
    .eq("attempt_id", attemptId)
    .eq("question_id", question.id)
    .is("marks_awarded", null);
  if (error) throw new Error(error.message);
  return { parts, ...got, markscheme };
}

/**
 * Around finishing a set with questions Bro marked on the way: before, ticks
 * that a closed page wrote over go back in; after, those questions say who marked them.
 */
export async function settleQuestionPhotos(attemptId: string, when: "before" | "after"): Promise<void> {
  const uid = await requireUserId();
  const admin = createAdminClient();
  const { data } = await admin.from("photo_marks").select("result").eq("attempt_id", attemptId).eq("user_id", uid).not("result", "is", null).order("created_at");
  if (!data?.length) return;
  const marks = data.map((r) => r.result as PhotoMarks).reduce(mergeMarks);
  const mine = () => admin.from("attempt_answers");
  if (when === "after") {
    await mine().update({ marked_by: "bro" }).eq("attempt_id", attemptId).in("question_id", Object.keys(marks.parts)).not("marks_awarded", "is", null);
    return;
  }
  const { data: rows } = await mine().select("*").eq("attempt_id", attemptId).in("question_id", Object.keys(marks.parts)).is("marks_awarded", null);
  const had = (rows ?? []).map(toAnswer);
  await Promise.all(
    withLostTicks(had, marks).map((a, i) =>
      a === had[i] ? null : mine().update({ ticked_points: a.tickedPoints, part_answers: a.partAnswers, on_paper: a.onPaper, revealed: true }).eq("attempt_id", attemptId).eq("question_id", a.questionId),
    ),
  );
}
