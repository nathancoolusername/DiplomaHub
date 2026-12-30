import { runBillingMessages } from "@/lib/email/billing";
import { runReminders } from "@/lib/push/run";

// Hourly. Sends the reminders that are due now in each student's time zone
// (lib/push/run.ts). Called with `Authorization: Bearer $CRON_SECRET`, like
// the campaign-charges cron. Also the messages about the launch campaign's
// charge (lib/email/billing.ts); neither job stops the other.

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("unauthorized", { status: 401 });
  }
  const billing = await runBillingMessages().catch((e) => {
    console.error("billing messages cron", e);
    return null;
  });
  try {
    const reminders = await runReminders();
    return Response.json({ ...reminders, billing }, { status: billing ? 200 : 500 });
  } catch (e) {
    console.error("reminders cron", e);
    return new Response("error", { status: 500 });
  }
}
