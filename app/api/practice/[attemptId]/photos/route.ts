import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getAttemptResult } from "@/lib/data";
import { claimPhotoMark, PhotoMarksNotReadyError, refundPhotoMark, savePhotoMarks } from "@/lib/data/supabase/photo-marks";
import { sameOriginJson } from "@/lib/forty-five/request";
import { cleanPages } from "@/lib/oral/pages";
import { PHOTO_PAGES, photoQuestions } from "@/lib/practice/photo-marks";
import { markPhotos } from "@/lib/practice/photo-marks-run";

export const maxDuration = 300;

const refuse = (status: number, error: string) => Response.json({ error }, { status });
const NO = {
  used: "That's all your photo markings for this month. You can still tick your marks yourself.",
  busy: "That's a lot of pages in one day. Try again tomorrow, or tick your marks yourself.",
  banned: "Photo marking isn't available on this account.",
  gone: "This set isn't waiting to be marked any more. Reload the page.",
};

/** Marks a finished set from photos of the student's pages. The photos aren't kept. */
export async function POST(req: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  if (!sameOriginJson(req)) return refuse(400, "Bad request");
  if (!(await getCurrentUserId())) return refuse(401, "Sign in again.");
  const { attemptId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) return refuse(404, NO.gone);
  const pages = cleanPages(((await req.json().catch(() => null)) as { pages?: unknown } | null)?.pages, PHOTO_PAGES);
  if (!pages) return refuse(400, "Those pictures can't be used. Try again with fewer pages.");
  let id: string | null = null;
  try {
    const result = await getAttemptResult(attemptId);
    if (result?.attempt.status !== "marking" || !photoQuestions(result.items).length) return refuse(409, NO.gone);
    const claim = await claimPhotoMark(attemptId, pages.length);
    if (!claim.allowed) return refuse(claim.reason === "gone" ? 409 : 429, NO[claim.reason]);
    id = claim.id;
    // Not tied to the request: if they leave, it's finished and there when they come back.
    const { marks, usd } = await markPhotos(result, pages);
    if (!marks) {
      await refundPhotoMark(id, usd);
      return refuse(422, "Bro couldn't find your answers on those pages. Try sharper photos, straight on, with the question numbers showing. This one didn't count.");
    }
    const done = await savePhotoMarks(id, result, marks, usd);
    return Response.json({ ...marks, done }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (id) await refundPhotoMark(id);
    if (e instanceof PhotoMarksNotReadyError) return refuse(503, "Photo marking isn't switched on yet.");
    console.error("photo marking:", e instanceof Error ? e.message : e);
    return refuse(500, "Marking your pages didn't work. Try again in a moment. This one didn't count.");
  }
}
