import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getAttemptResult } from "@/lib/data";
import { claimPhotoMark, loadPhotoQuestion, PhotoMarksNotReadyError, refundPhotoMark, savePhotoMarks, saveQuestionMarks, typedMarkRunning } from "@/lib/data/supabase/photo-marks";
import { sameOriginJson } from "@/lib/forty-five/request";
import { cleanPages } from "@/lib/oral/pages";
import { hasTyped, PHOTO_PAGES, photoQuestions, QUESTION_PAGES } from "@/lib/practice/photo-marks";
import { markPhotos, markTyped } from "@/lib/practice/photo-marks-run";

export const maxDuration = 300;

const refuse = (status: number, error: string) => Response.json({ error }, { status });
const NO = {
  used: "Bro has marked all your sets for this month. You can still mark this one yourself.",
  busy: "That's a lot of marking in one day. Try again tomorrow, or mark it yourself.",
  full: "That's the most Bro marks in one set. Mark the rest yourself.",
  banned: "Marking by Bro isn't available on this account.",
  gone: "This set isn't waiting to be marked any more. Reload the page.",
};

/** Marks a finished set, or one `question` of a set in progress, from photos of the student's pages (not kept), or with `typed`, from what they typed. */
export async function POST(req: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  if (!sameOriginJson(req)) return refuse(400, "Bad request");
  if (!(await getCurrentUserId())) return refuse(401, "Sign in again.");
  const { attemptId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) return refuse(404, NO.gone);
  const body = (await req.json().catch(() => null)) as { pages?: unknown; question?: unknown; typed?: unknown } | null;
  const one = typeof body?.question === "string" && body.question.length <= 100 ? body.question : null;
  const typed = body?.typed === true;
  const pages = typed ? [] : cleanPages(body?.pages, one ? QUESTION_PAGES : PHOTO_PAGES);
  if (!pages) return refuse(400, "Those pictures can't be used. Try again with fewer pages.");
  let id: string | null = null;
  try {
    if (one) {
      const task = await loadPhotoQuestion(attemptId, one);
      if (!task) return refuse(409, "This question can't be marked here any more. Reload the page.");
      if (typed && !hasTyped(task.items[0].answer)) return refuse(422, "Write an answer first, then Bro can mark it.");
      const claim = await claimPhotoMark(attemptId, pages.length);
      // The set is theirs and in progress, so "gone" means the database only knows finished sets.
      if (!claim.allowed) return claim.reason === "gone" ? refuse(503, "Bro can't mark during a set yet. Finish the set and add your photos there.") : refuse(429, NO[claim.reason]);
      id = claim.id;
      const { marks, usd } = typed ? await markTyped(task) : await markPhotos(task, pages, true);
      if (!marks) {
        await refundPhotoMark(id, usd);
        return refuse(422, typed ? "Bro couldn't mark that answer. Try again, or mark it yourself." : "Bro couldn't find an answer to this question there. Try a sharper photo, straight on.");
      }
      return Response.json(await saveQuestionMarks(id, attemptId, task, marks, usd), { headers: { "Cache-Control": "no-store" } });
    }
    const result = await getAttemptResult(attemptId);
    if (result?.attempt.status !== "marking" || !photoQuestions(result.items).length) return refuse(409, NO.gone);
    // Typed answers that are waiting; the ones on paper stay for the photos.
    const items = typed ? result.items.filter((i) => i.question.type !== "mcq" && i.answer.marksAwarded === null && !i.answer.onPaper && hasTyped(i.answer)) : result.items;
    if (!items.length) return refuse(422, "There's nothing typed to mark in this set.");
    if (typed && (await typedMarkRunning(attemptId))) return Response.json({ running: true }, { status: 202 });
    const claim = await claimPhotoMark(attemptId, pages.length);
    if (!claim.allowed) return refuse(claim.reason === "gone" ? 409 : 429, NO[claim.reason]);
    id = claim.id;
    // Not tied to the request: if they leave, it's finished and there when they come back.
    const { marks, usd } = typed ? await markTyped({ subject: result.subject, items }) : await markPhotos(result, pages);
    if (!marks) {
      await refundPhotoMark(id, usd);
      return refuse(422, typed ? "Bro couldn't mark these answers. Try again, or mark them yourself." : "Bro couldn't find your answers on those pages. Try sharper photos, straight on, with the question numbers showing. This one didn't count.");
    }
    const done = await savePhotoMarks(id, result, marks, usd, typed);
    return Response.json({ ...marks, done }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (id) await refundPhotoMark(id);
    if (e instanceof PhotoMarksNotReadyError) return refuse(503, "Marking by Bro isn't switched on yet.");
    console.error("photo marking:", e instanceof Error ? e.message : e);
    return refuse(500, "Marking it didn't work. Try again in a moment. This one didn't count.");
  }
}
