import { photoSample } from "@/app/dev/practice/photo-sample";

/** Dev only: sample marks for /dev/practice?photo=1, whatever the photo. */
export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") return new Response(null, { status: 404 });
  await new Promise((r) => setTimeout(r, 2500));
  const part = new URL(req.url).searchParams.get("as") === "part";
  return Response.json({ ...photoSample(part).marks, done: !part });
}
