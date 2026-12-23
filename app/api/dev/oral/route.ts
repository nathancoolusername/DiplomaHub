import { examinerWords } from "@/lib/oral/ask";
import type { OralAsk } from "@/lib/oral/types";

// Dev only: the examiner's words for /dev/oral, which has no sign-in, limits or saving. The real one is app/api/oral/[session].
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  return examinerWords((await request.json()) as OralAsk, request.signal);
}
