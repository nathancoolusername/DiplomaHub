import { runCampaignCharges } from "@/lib/stripe/charge";

// Daily (vercel.json "crons"). Vercel sends `Authorization: Bearer $CRON_SECRET`
// when CRON_SECRET is set in the project. Does nothing until the launch
// campaign ends; then charges saved cards, and after the confirm window
// cancels payments nobody approved (lib/stripe/charge.ts).

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("unauthorized", { status: 401 });
  }
  try {
    return Response.json(await runCampaignCharges());
  } catch (e) {
    console.error("campaign charges cron", e);
    return new Response("error", { status: 500 });
  }
}
