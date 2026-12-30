import "server-only";

import { Resend } from "resend";
import { createAdminClient } from "@/app/lib/supabase/admin";
import { SUBJECTS, findSubtopic } from "@/lib/catalog";
import { NAME_PLACEHOLDER } from "@/lib/welcome";
import { freeReviewsOpen } from "@/lib/review/free";
import { renderStudyEmail, studyEmail, type StudyEmailInput, type StudyEmailKind } from "./study-copy";
import { makeUnsubscribeToken } from "./unsubscribe";

// The study emails' daily job (app/api/cron/emails): asks the database who is
// due one (study_emails_due), records it before sending (email_log, so nobody
// gets one twice), and sends it through Resend.
//
// OFF until STUDY_EMAILS names the emails to send, e.g.
//   STUDY_EMAILS=next-day,back-to-school
// STUDY_EMAILS_PER_DAY caps a day's sending (default 80: Resend's free plan
// allows 100 a day, and account emails need room too).

const ORIGIN = "https://www.diplomahub.org";
const REPLY_TO = "info@diplomahub.org";
const DAY = 86_400_000;
/** When back-to-school may go out, and its name in email_log (a new name next year). */
export const BACK_TO_SCHOOL = { from: "2027-01-05", to: "2027-01-15", log: "back-to-school-2027" };
const DEFAULT_PER_DAY = 80;

type DueRow = {
  user_id: string;
  email: string;
  display_name: string | null;
  ib_year: string | null;
  payload: {
    set_up: boolean;
    unfinished: { set_id: string; title: string } | null;
    weakest: { subject_id: string; code: string } | null;
    session: { label: string; first_exam_date: string } | null;
    review_unused: boolean;
  };
};

export function enabledEmails(): StudyEmailKind[] {
  const on = (process.env.STUDY_EMAILS ?? "").split(",").map((s) => s.trim());
  return (["next-day", "back-to-school"] as const).filter((k) => on.includes(k));
}

/** Their first name, or "" when it isn't a name they chose: the sign-up placeholder, or the start of their address. */
export function firstName(displayName: string | null, email: string): string {
  const full = (displayName ?? "").trim();
  const named = full && full !== NAME_PLACEHOLDER && full.toLowerCase() !== email.split("@")[0].toLowerCase();
  return named ? full.split(/\s+/)[0] : "";
}

/** What the email says, from the database's answer. */
export function emailInput(row: Pick<DueRow, "display_name" | "email" | "payload">, now: Date, reviewsOpen: boolean): StudyEmailInput {
  const p = row.payload;
  const sub = p.weakest && findSubtopic(p.weakest.subject_id, p.weakest.code);
  return {
    name: firstName(row.display_name, row.email),
    setUp: p.set_up,
    unfinished: p.unfinished && { setId: p.unfinished.set_id, title: p.unfinished.title },
    weakest: p.weakest && sub ? { subjectId: p.weakest.subject_id, subject: SUBJECTS[p.weakest.subject_id]?.shortName ?? "", code: p.weakest.code, topic: sub.shortName } : null,
    session: p.session && { label: p.session.label, days: Math.ceil((Date.parse(`${p.session.first_exam_date}T00:00:00Z`) - now.getTime()) / DAY) },
    freeReview: p.review_unused && reviewsOpen,
  };
}

export async function runStudyEmails(now = new Date()) {
  const kinds = enabledEmails();
  if (!kinds.length) return { skipped: "STUDY_EMAILS is not set" };
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) return { skipped: "RESEND_API_KEY or RESEND_FROM_EMAIL is not set" };
  const admin = createAdminClient();
  const resend = new Resend(process.env.RESEND_API_KEY);
  const today = now.toISOString().slice(0, 10);

  const set = Number(process.env.STUDY_EMAILS_PER_DAY);
  const perDay = Number.isFinite(set) && set > 0 ? Math.floor(set) : DEFAULT_PER_DAY;
  const { count, error: countError } = await admin.from("email_log").select("user_id", { count: "exact", head: true }).gte("sent_at", `${today}T00:00:00Z`);
  if (countError) throw new Error(`email_log: ${countError.message}`);
  let room = perDay - (count ?? 0);

  const reviewsOpen = await freeReviewsOpen().catch(() => false);
  const sent: Record<string, number> = {};
  for (const kind of kinds) {
    if (room <= 0) break;
    if (kind === "back-to-school" && (today < BACK_TO_SCHOOL.from || today > BACK_TO_SCHOOL.to)) continue;
    const log = kind === "back-to-school" ? BACK_TO_SCHOOL.log : kind;
    const { data, error } = await admin.rpc("study_emails_due", { p_kind: kind, p_log: log, p_now: now.toISOString(), p_limit: room });
    if (error) throw new Error(`study_emails_due: ${error.message}`);
    sent[kind] = 0;
    for (const row of (data ?? []) as DueRow[]) {
      // Recorded first: if two runs overlap, only one of them gets the row back.
      const { data: claimed, error: claimError } = await admin
        .from("email_log")
        .upsert({ user_id: row.user_id, kind: log }, { onConflict: "user_id,kind", ignoreDuplicates: true })
        .select("user_id");
      if (claimError) throw new Error(`email_log: ${claimError.message}`);
      if (!claimed?.length) continue;
      const unsubscribe = `token=${encodeURIComponent(makeUnsubscribeToken(row.user_id))}`;
      const mail = studyEmail(kind, emailInput(row, now, reviewsOpen));
      const { error: sendError } = await resend.emails.send(
        {
          from: process.env.RESEND_FROM_EMAIL,
          to: row.email,
          replyTo: REPLY_TO,
          subject: mail.subject,
          ...renderStudyEmail(mail, { origin: ORIGIN, unsubscribeUrl: `${ORIGIN}/unsubscribe?${unsubscribe}` }),
          headers: {
            "List-Unsubscribe": `<${ORIGIN}/api/unsubscribe?${unsubscribe}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        },
        { idempotencyKey: `${log}/${row.user_id}` },
      );
      if (sendError) {
        // Not sent: give it back and stop for today (a limit, or a setting that's wrong for everyone).
        await admin.from("email_log").delete().eq("user_id", row.user_id).eq("kind", log);
        console.error("study email", sendError.name, sendError.message);
        return { sent, stopped: sendError.name };
      }
      sent[kind]++;
      room--;
      await new Promise((r) => setTimeout(r, 600)); // Resend takes 2 a second
    }
  }
  return { sent };
}
