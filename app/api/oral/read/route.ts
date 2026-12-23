import { after } from "next/server";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { claimRead, keepPages, OralsNotReadyError, sweepPages } from "@/lib/data/supabase/orals";
import { sameOriginJson } from "@/lib/forty-five/request";
import { cleanPages } from "@/lib/oral/pages";
import { readPages, readWhat } from "@/lib/oral/read";
import { refuse } from "@/lib/oral/request";

export const maxDuration = 60;

/** Reads a student's text or outline from pictures of its pages. Pages of a text are kept, so they see them in the oral. */
export async function POST(req: Request) {
  if (!sameOriginJson(req)) return refuse(400);
  const uid = await getCurrentUserId();
  if (!uid) return refuse(401, "Sign in again.");
  const b = (await req.json().catch(() => null)) as { what?: unknown; pages?: unknown } | null;
  const pages = cleanPages(b?.pages);
  if (!pages) return refuse(400, "Those pictures can't be used. Try again with fewer pages.");
  const what = readWhat(b?.what);
  try {
    if (!(await claimRead())) return refuse(429, "That's all the pages we can read for you today. You can paste or type the text instead.");
    const { data } = await readPages(what, pages, req.signal);
    if (!data.found) return refuse(422, "We couldn't read that. Try a sharper photo, straight on and in good light.");
    const keys = what !== "outline" ? await keepPages(pages) : [];
    after(() => sweepPages(uid).catch((e) => console.error("oral pages sweep:", e instanceof Error ? e.message : e)));
    return Response.json({ ...data, pages: keys }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (req.signal.aborted) return refuse(499);
    if (e instanceof OralsNotReadyError) return refuse(503, "Reading photos isn't switched on yet. You can paste the text instead.");
    console.error("oral read:", e instanceof Error ? e.message : e);
    return refuse(500, "Reading it didn't work. Try again in a moment.");
  }
}
