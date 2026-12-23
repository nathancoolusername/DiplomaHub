import { sameOriginJson } from "@/lib/forty-five/request";
import { cleanPages } from "@/lib/oral/pages";
import { readPages, readWhat } from "@/lib/oral/read";
import { refuse } from "@/lib/oral/request";

/** Dev only: the same reading, with nothing kept. */
export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") return refuse(404);
  if (!sameOriginJson(req)) return refuse(400);
  const b = (await req.json().catch(() => null)) as { what?: unknown; pages?: unknown } | null;
  const pages = cleanPages(b?.pages);
  if (!pages) return refuse(400, "Those pictures can't be used.");
  const { data, usd } = await readPages(readWhat(b?.what), pages, req.signal);
  console.info(`oral read $${usd.toFixed(4)}`);
  return data.found ? Response.json({ ...data, pages: [] }) : refuse(422, "We couldn't read that. Try a sharper photo, straight on and in good light.");
}
