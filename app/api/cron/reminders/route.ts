import { runReminders } from "@/lib/push/run";

// Hourly. Sends the reminders that are due now in each student's time zone
// (lib/push/run.ts). Called with `Authorization: Bearer $CRON_SECRET`, like
// the campaign-charges cron.

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("unauthorized", { status: 401 });
  }
  try {
    return Response.json(await runReminders());
  } catch (e) {
    console.error("reminders cron", e);
    return new Response("error", { status: 500 });
  }
}
