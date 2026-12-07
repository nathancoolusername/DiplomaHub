import { ImageResponse } from "next/og";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getWrapped } from "@/lib/data";
import { wrappedCards } from "@/lib/wrapped";
import { SAMPLE_THIN, SAMPLE_WRAPPED } from "@/lib/wrapped-sample";
import { wrappedFonts } from "@/lib/wrapped-fonts";
import { STORY_H, STORY_W, StoryArt } from "@/components/wrapped/StoryArt";

// One Wrapped card as a 1080 × 1920 PNG, for posting to a story.
//   /wrapped/story?year=2026&card=won&tz=Europe/Dublin
// Only ever the signed-in student's own year. ?sample=1 (the made-up year
// from the homepage) needs no sign-in.
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const sample = q.get("sample") === "1" || q.get("sample") === "thin";
  const year = Number(q.get("year"));
  const cardId = q.get("card") ?? "summary";
  const tz = (q.get("tz") ?? "UTC").slice(0, 64);

  let data = q.get("sample") === "thin" ? SAMPLE_THIN : SAMPLE_WRAPPED;
  if (!sample) {
    if (!(await getCurrentUserId())) return new Response("Sign in to see your Wrapped", { status: 401 });
    if (!Number.isInteger(year) || year < 2000 || year > 2100) return new Response("Bad year", { status: 400 });
    const mine = await getWrapped(year, tz).catch(() => null);
    if (!mine) return new Response("Wrapped isn't ready", { status: 404 });
    data = mine;
  }

  const cards = wrappedCards(data);
  const i = Math.max(0, cards.findIndex((c) => c.id === cardId));
  const fonts = await wrappedFonts();
  const has = (name: string) => fonts.some((f) => f.name === name);

  return new ImageResponse(
    <StoryArt card={cards[i]} fonts={{ serif: has("Merriweather") ? "Merriweather" : "serif", sans: has("Inter") ? "Inter" : "sans-serif" }} />,
    {
      width: STORY_W,
      height: STORY_H,
      fonts,
      headers: { "Cache-Control": sample ? "public, max-age=86400" : "private, no-store" },
    },
  );
}
