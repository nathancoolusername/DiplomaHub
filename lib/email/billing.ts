import "server-only";

import { Resend } from "resend";
import { createAdminClient } from "@/app/lib/supabase/admin";
import { CAMPAIGN_ENDS_AT, approveByLabel, campaignEndLabel, currentTier, euros, monthsUntilExams, payOnceTotal, trialEndsAt } from "@/lib/campaign";
import { countActiveJoins } from "@/lib/data/supabase/campaign";
import { PRO_COMING_SOON } from "@/lib/plans";
import { pushToUsers } from "@/lib/push/notify";
import { stripe } from "@/lib/stripe/server";
import { describePaymentMethod } from "@/lib/stripe/signup";
import { approvalNeeded, chargeReminder, type BillingMessage } from "./billing-copy";
import { firstName } from "./run";
import { renderStudyEmail } from "./study-copy";

// Messages about the launch campaign's charge, from the hourly cron
// (app/api/cron/reminders), each once per student by email, bell and push:
//   · the last REMIND_DAYS days before the campaign ends: everyone with a
//     saved card hears that it will be charged, how much, and how to cancel
//   · from the charge until the trial runs out: anyone whose bank declined it
//     or wants it approved (pro_signups 'action_needed')
// Only between DAY_FROM and DAY_TO UTC: the charge runs just after midnight,
// and nobody should be woken up by it.
//
// These are about the student's own money, so they don't depend on
// STUDY_EMAILS or the study email switch. email_log records each one before
// it's sent; a failed email gives the record back, so the next hour retries.

const ORIGIN = "https://www.diplomahub.org";
const REPLY_TO = "info@diplomahub.org";
const DAY = 86_400_000;
export const REMIND_DAYS = 3;
const DAY_FROM = 9;
const DAY_TO = 20;
const YEAR = CAMPAIGN_ENDS_AT.slice(0, 4);
export const REMINDER_LOG = `pro-charge-${YEAR}`;
export const APPROVAL_LOG = `pro-approval-${YEAR}`;

type Row = { user_id: string; plan: string; exam_session_id: string | null; payment_method_id: string; payment_intent_id: string | null; amount_cents: number | null };
type Result = { sent: number; failed: number };

export async function runBillingMessages(now = new Date()): Promise<{ skipped: string } | { reminders: Result } | { approvals: Result }> {
  const ends = Date.parse(CAMPAIGN_ENDS_AT);
  const t = now.getTime();
  if (PRO_COMING_SOON || t < ends - REMIND_DAYS * DAY || t >= Date.parse(trialEndsAt())) return { skipped: "not the time" };
  const hour = now.getUTCHours();
  if (hour < DAY_FROM || hour > DAY_TO) return { skipped: "night" };
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    console.error("billing messages: RESEND_API_KEY or RESEND_FROM_EMAIL is not set");
    return { skipped: "RESEND_API_KEY or RESEND_FROM_EMAIL is not set" };
  }
  return t < ends ? { reminders: await sendAll("card_saved", REMINDER_LOG, await reminderFor()) } : { approvals: await sendAll("action_needed", APPROVAL_LOG, approvalFor) };
}

type Build = (row: Row, name: string) => Promise<BillingMessage | null>;

/** What each student is told before the charge, at today's price (as on their plan card). */
async function reminderFor(): Promise<Build> {
  const price = currentTier(await countActiveJoins()).price;
  const cancelBy = new Date(Date.parse(CAMPAIGN_ENDS_AT) - 1).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Dublin" });
  return async (row, name) => {
    let months: number | null = null;
    if (row.plan === "until_exams" && row.exam_session_id) {
      const { data, error } = await createAdminClient().from("exam_sessions").select("first_exam_date").eq("id", row.exam_session_id).maybeSingle();
      if (error) throw new Error(error.message);
      months = data ? monthsUntilExams(data.first_exam_date as string, CAMPAIGN_ENDS_AT) : null;
    }
    return chargeReminder({
      name,
      amount: euros(months ? payOnceTotal(months, price) : price),
      months,
      method: await describePaymentMethod(row.payment_method_id),
      chargeDay: campaignEndLabel,
      cancelBy,
    });
  };
}

/** What a student is told when the charge needs them; null when it doesn't any more. */
async function approvalFor(row: Row, name: string): Promise<BillingMessage | null> {
  if (!row.payment_intent_id) return null;
  const pi = await stripe().paymentIntents.retrieve(row.payment_intent_id);
  if (["succeeded", "processing", "canceled"].includes(pi.status)) return null;
  return approvalNeeded({
    name,
    amount: euros((row.amount_cents ?? pi.amount) / 100),
    method: await describePaymentMethod(row.payment_method_id),
    // As on the plan card (app/pro/page.tsx).
    declined: !!pi.last_payment_error && pi.last_payment_error.code !== "authentication_required",
    approveBy: approveByLabel,
  });
}

async function sendAll(status: "card_saved" | "action_needed", log: string, build: Build): Promise<Result> {
  const admin = createAdminClient();
  const { data: signups, error } = await admin.from("pro_signups").select("user_id, plan, exam_session_id, payment_method_id, payment_intent_id, amount_cents").eq("status", status);
  if (error) throw new Error(`pro_signups: ${error.message}`);
  const { data: done, error: doneError } = await admin.from("email_log").select("user_id").eq("kind", log);
  if (doneError) throw new Error(`email_log: ${doneError.message}`);
  const told = new Set((done ?? []).map((d) => d.user_id as string));

  const result: Result = { sent: 0, failed: 0 };
  for (const row of ((signups ?? []) as Row[]).filter((r) => !told.has(r.user_id))) {
    // One student's problem (Stripe, a bad address) never stops the others.
    try {
      if (await sendOne(row, log, build)) result.sent++;
    } catch (e) {
      result.failed++;
      console.error("billing message", log, row.user_id, (e as Error).message);
    }
  }
  return result;
}

async function sendOne(row: Row, log: string, build: Build): Promise<boolean> {
  const admin = createAdminClient();
  const { data: user, error } = await admin.from("users").select("email, display_name").eq("id", row.user_id).maybeSingle();
  if (error) throw new Error(error.message);
  const email = (user?.email as string | null) ?? null;
  const message = await build(row, firstName((user?.display_name as string | null) ?? null, email ?? ""));
  if (!message) return false;

  // Recorded first: if two runs overlap, only one of them gets the row back.
  const { data: claimed, error: claimError } = await admin
    .from("email_log")
    .upsert({ user_id: row.user_id, kind: log }, { onConflict: "user_id,kind", ignoreDuplicates: true })
    .select("user_id");
  if (claimError) throw new Error(`email_log: ${claimError.message}`);
  if (!claimed?.length) return false;

  if (email) {
    try {
      const { error: sendError } = await new Resend(process.env.RESEND_API_KEY).emails.send(
        {
          from: process.env.RESEND_FROM_EMAIL!,
          to: email,
          replyTo: REPLY_TO,
          subject: message.email.subject,
          ...renderStudyEmail(message.email, { origin: ORIGIN, unsubscribeUrl: null }),
        },
        { idempotencyKey: `${log}/${row.user_id}` },
      );
      if (sendError) throw new Error(`${sendError.name}: ${sendError.message}`);
    } catch (e) {
      await admin.from("email_log").delete().eq("user_id", row.user_id).eq("kind", log);
      throw e;
    }
    await new Promise((r) => setTimeout(r, 600)); // Resend takes 2 a second
  }

  // The bell and their devices. The email is out, so a problem here is only logged.
  const { error: bellError } = await admin
    .from("notifications")
    .insert({ user_id: row.user_id, actor_id: null, type: "admin_pro_upgrade", message: `${message.push.title}. ${message.push.body}`, link: message.push.url });
  if (bellError) console.error("billing bell", bellError.message);
  await pushToUsers([row.user_id], "messages", message.push);
  return true;
}
