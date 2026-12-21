"use server";

import { cookies } from "next/headers";
import { checkRateLimit } from "@/app/lib/ratelimit";
import { REF_COOKIE, cleanRef } from "@/lib/ref";
import { CAMPAIGN_ENDS_AT, campaignOpen, monthsUntilExams, type SignupPlan } from "@/lib/campaign";
import { PRO_COMING_SOON } from "@/lib/plans";
import { getExamSessions } from "@/lib/data/supabase/viewer";
import { stripe, stripeConfigured } from "@/lib/stripe/server";
import { fulfilSetup, hasSignedUp, stripeCustomerFor } from "@/lib/stripe/signup";
import { finishJoin, startJoinPayment } from "@/lib/stripe/join";
import { getPayStudent, readParentToken, studentHasPaidPro } from "@/lib/stripe/parent-link";
import type { StartSetupResult } from "@/app/pro/checkout-actions";

// /pro/pay/[token]: the same sign-up as /pro/join (app/pro/checkout-actions.ts),
// but the person paying is a parent without an account, so the student comes
// from the signed link instead of the session. The card is saved on the
// student's Stripe customer and the sign-up is the student's.

export async function startParentSetupAction(input: { token: string; plan: SignupPlan; examSessionId: string | null }): Promise<StartSetupResult> {
  const userId = readParentToken(input.token);
  if (!userId) return { ok: false, error: "This link has expired. Ask for a new one." };
  if (PRO_COMING_SOON) return { ok: false, error: "DiplomaPro isn't open yet." };
  if (!campaignOpen()) return { ok: false, error: "The launch offer has just ended. Reload the page to see today's price." };
  if (!stripeConfigured()) return { ok: false, error: "Payments aren't set up yet." };
  if (input.plan !== "monthly" && input.plan !== "until_exams") return { ok: false, error: "Pick a plan." };

  const limited = await checkRateLimit("write", `pro-signup-parent:${userId}`);
  if (!limited.allowed) return { ok: false, error: limited.error };

  try {
    const student = await getPayStudent(userId);
    if (!student) return { ok: false, error: "This link has expired. Ask for a new one." };
    let examSessionId: string | null = null;
    if (input.plan === "until_exams") {
      const session = (await getExamSessions()).find((s) => s.id === input.examSessionId);
      if (!session || monthsUntilExams(session.firstExamDate, CAMPAIGN_ENDS_AT) === null) return { ok: false, error: "Pick an exam session that's still ahead." };
      examSessionId = session.id;
    }
    if (await hasSignedUp(userId)) return { ok: false, error: `${student.firstName} already has DiplomaPro. Nothing more to do.` };
    if (await studentHasPaidPro(userId)) return { ok: false, error: `${student.firstName} already has DiplomaPro. Nothing more to do.` };

    const customer = await stripeCustomerFor(userId, student.email);
    // The parent's own tagged link if they came through one, else the pay link itself.
    const ref = cleanRef((await cookies()).get(REF_COOKIE)?.value) ?? "parentlink";
    const metadata = { purpose: "pro_signup", payer: "parent", user_id: userId, plan: input.plan, ref, ...(examSessionId ? { exam_session_id: examSessionId } : {}) };
    const intent = await stripe().setupIntents.create({
      customer,
      usage: "off_session",
      automatic_payment_methods: { enabled: true },
      metadata,
    });
    if (!intent.client_secret) throw new Error("no client secret");
    return { ok: true, clientSecret: intent.client_secret };
  } catch (e) {
    console.error("startParentSetupAction", e);
    return { ok: false, error: "Couldn't start just now. Try again in a moment." };
  }
}

export async function finishParentSetupAction(token: string, setupIntentId: string): Promise<{ ok: boolean }> {
  const userId = readParentToken(token);
  if (!userId || !/^seti_[A-Za-z0-9]+$/.test(setupIntentId)) return { ok: false };
  try {
    const r = await fulfilSetup(setupIntentId, userId);
    return { ok: r.ok };
  } catch (e) {
    console.error("finishParentSetupAction", e);
    return { ok: false };
  }
}

/** The parent pays today (after the launch campaign), like startPaymentAction. No receipt email: we only have the student's address. */
export async function startParentPaymentAction(input: { token: string; plan: SignupPlan; examSessionId: string | null; amountCents: number }): Promise<StartSetupResult> {
  const userId = readParentToken(input.token);
  if (!userId) return { ok: false, error: "This link has expired. Ask for a new one." };
  if (PRO_COMING_SOON) return { ok: false, error: "DiplomaPro isn't open yet." };
  if (campaignOpen()) return { ok: false, error: "Joining is still free right now. Reload the page." };
  if (!stripeConfigured()) return { ok: false, error: "Payments aren't set up yet." };
  if (input.plan !== "monthly" && input.plan !== "until_exams") return { ok: false, error: "Pick a plan." };

  const limited = await checkRateLimit("write", `pro-signup-parent:${userId}`);
  if (!limited.allowed) return { ok: false, error: limited.error };

  try {
    const student = await getPayStudent(userId);
    if (!student) return { ok: false, error: "This link has expired. Ask for a new one." };
    const session = input.plan === "until_exams" ? ((await getExamSessions()).find((s) => s.id === input.examSessionId) ?? null) : null;
    if (input.plan === "until_exams" && !session) return { ok: false, error: "Pick an exam session that's still ahead." };
    const already = `${student.firstName} already has DiplomaPro. Nothing more to do.`;
    if ((await hasSignedUp(userId)) || (await studentHasPaidPro(userId))) return { ok: false, error: already };

    const r = await startJoinPayment({
      userId,
      customer: await stripeCustomerFor(userId, student.email),
      email: null,
      plan: input.plan,
      session,
      expectedCents: input.amountCents,
      meta: { ref: cleanRef((await cookies()).get(REF_COOKIE)?.value) ?? "parentlink", payer: "parent" },
    });
    if (r.ok) return r;
    return {
      ok: false,
      error:
        r.reason === "already_paid"
          ? already
          : r.reason === "processing"
            ? `A payment for ${student.firstName} is still going through. Nothing more to do for now.`
            : "The price on this page is out of date. Reload it to see today's.",
    };
  } catch (e) {
    console.error("startParentPaymentAction", e);
    return { ok: false, error: "Couldn't start just now, and nothing was charged. Try again in a moment." };
  }
}

export async function finishParentPaymentAction(token: string, paymentIntentId: string): Promise<{ ok: boolean }> {
  const userId = readParentToken(token);
  if (!userId) return { ok: false };
  try {
    return { ok: (await finishJoin(paymentIntentId, userId)) === "joined" };
  } catch (e) {
    console.error("finishParentPaymentAction", e);
    return { ok: false };
  }
}
