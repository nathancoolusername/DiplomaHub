import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import type { AttemptResult } from "@/lib/data/types";
import { limitTier, photoMarkCap } from "@/lib/plans";
import { leftToCheck, withPhotoTicks, type PhotoMarks } from "@/lib/practice/photo-marks";
import { db, requireUserId } from "./client";
import { confirmMarks } from "./practice";
import { getProStatus } from "./pro";

// Photo marking (migration 20270213120000). Written with the service role only.

export class PhotoMarksNotReadyError extends Error {}
const checkPhotos = (error: { code?: string; message: string } | null) => {
  if (!error) return;
  if (["42P01", "PGRST205", "PGRST202"].includes(error.code ?? "")) throw new PhotoMarksNotReadyError("Photo marking isn't in the database yet");
  throw new Error(error.message);
};

export type PhotoAllowance = { /** null: no cap. */ left: number | null; cap: number | null };

/** What's left this month, and what Bro already read in this set. Null before the migration. */
export async function getPhotoMarking(attemptId: string): Promise<{ allowance: PhotoAllowance; marks: PhotoMarks | null } | null> {
  const [uid, pro] = await Promise.all([requireUserId(), getProStatus()]);
  const cap = photoMarkCap(limitTier(pro));
  const month = `${new Date().toISOString().slice(0, 7)}-01T00:00:00Z`;
  const sb = await db();
  const [used, last] = await Promise.all([
    sb.from("photo_marks").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("refunded", false).gte("created_at", month),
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
  const marks = all.length ? all.reduce(mergeMarks) : null;
  return { allowance: { cap, left: cap === null ? null : Math.max(0, cap - (used.count ?? 0)) }, marks };
}

export function mergeMarks(a: PhotoMarks, b: PhotoMarks): PhotoMarks {
  const parts = { ...a.parts };
  for (const [q, p] of Object.entries(b.parts)) parts[q] = { ...parts[q], ...p };
  return { parts, essays: { ...a.essays, ...b.essays } };
}

export async function claimPhotoMark(attemptId: string, pages: number): Promise<{ allowed: true; id: string } | { allowed: false; reason: "used" | "busy" | "banned" | "gone" }> {
  const [uid, pro] = await Promise.all([requireUserId(), getProStatus()]);
  const { data, error } = await createAdminClient().rpc("dp_claim_photo_mark", { p_user: uid, p_attempt: attemptId, p_pages: pages, p_cap: photoMarkCap(limitTier(pro)) });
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
export async function savePhotoMarks(id: string, result: AttemptResult, marks: PhotoMarks, usd: number): Promise<boolean> {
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
  if (unsure.length || missing.length) return false;
  await confirmMarks(result.attempt.id, {}, {});
  const by = await admin.from("attempt_answers").update({ marked_by: "bro" }).eq("attempt_id", result.attempt.id).in("question_id", Object.keys(all.parts));
  if (by.error) console.error("photo marks, marked by:", by.error.message);
  return true;
}
