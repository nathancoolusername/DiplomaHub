import { runStudyEmails } from "@/lib/email/run";

// Once a day. Sends the study emails that are switched on (lib/email/run.ts;
// none are until STUDY_EMAILS is set). Called with `Authorization: Bearer
// $CRON_SECRET`, like the other crons.

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("unauthorized", { status: 401 });
  }
  try {
    return Response.json(await runStudyEmails());
  } catch (e) {
    console.error("emails cron", e);
    return new Response("error", { status: 500 });
  }
}
