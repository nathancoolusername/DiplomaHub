import "server-only";

import type Stripe from "stripe";
import { createAdminClient } from "@/app/lib/supabase/admin";
import { addMonthsUtc, joinAmountCents, monthsUntilExams, untilExamsEndsAt, type SignupPlan } from "@/lib/campaign";
import { recordAmbassadorReferral } from "@/lib/ambassadors";
import { logRefEvent } from "@/lib/data/supabase/ref-events";
import { GRACE_DAYS, fulfilPayment, monthlyPrice } from "./charge";
import { paidPlanRunning } from "./signup";
import { stripe } from "./server";

// Joining DiplomaPro after the launch campaign (decided 2026-12-17): the
// student (or a parent) pays today on the same form. startJoinPayment() makes
// the PaymentIntent the form confirms; fulfilJoin() turns a paid one into Pro.
//
// fulfilJoin() runs from the webhook (payment_intent.succeeded), from the page
// once the payment goes through, and from the page a bank or PayPal sends them
// back to. It can run any number of times, at the same time, for one payment:
//   · the sign-up row is claimed with a compare-and-set on its old state
//   · Pro is an entitlement with the payment as its unique stripe_ref
//   · the subscription is looked up by the payment before it's created
// A second payment for someone whose plan is already running is refunded.
//
// It writes the same pro_signups row as the campaign, so the plan card,
// cancelling, changing the card and monthly renewals (renewFromInvoice) all
// work as they do for launch students. setup_intent_id is required and unique
// there, and holds the payment's id for these.

const PURPOSE = "pro_join";
const DAY = 86_400_000;

type Meta = { ref?: string | null; amb?: string | null; payer?: "parent" };

export type StartJoin =
  | { ok: true; clientSecret: string }
  /** `changed`: the price on their page is out of date (left open past midnight, say). */
  | { ok: false; reason: "already_paid" | "processing" | "changed" };

/**
 * The payment for joining now. `expectedCents` is what the page showed: a
 * different amount is refused, never charged. Payments they started and left
 * are cancelled first, so two tabs can't both be paid.
 */
export async function startJoinPayment(input: {
  userId: string;
  customer: string;
  email: string | null;
  plan: SignupPlan;
  session: { id: string; firstExamDate: string } | null;
  expectedCents: number;
  meta: Meta;
}): Promise<StartJoin> {
  const months = input.plan === "until_exams" && input.session ? monthsUntilExams(input.session.firstExamDate, new Date().toISOString()) : null;
  if (input.plan === "until_exams" && months === null) return { ok: false, reason: "changed" };
  const amount = joinAmountCents(input.plan, months);
  if (amount !== input.expectedCents) return { ok: false, reason: "changed" };

  const earlier = await stripe().paymentIntents.list({ customer: input.customer, limit: 20 });
  for (const pi of earlier.data) {
    if (pi.metadata?.purpose !== PURPOSE || pi.metadata.user_id !== input.userId || pi.status === "canceled") continue;
    if (pi.status === "processing") return { ok: false, reason: "processing" };
    if (pi.status === "succeeded") {
      // Paid, but Pro was never switched on (page closed, webhook late): do it now.
      // One that did give Pro is a plan that has ended, or they couldn't be joining.
      if (!(await paidUntil(pi.id)) && (await fulfilJoin(pi)) === "joined") return { ok: false, reason: "already_paid" };
      continue;
    }
    await stripe()
      .paymentIntents.cancel(pi.id)
      .catch(() => {});
  }

  const intent = await stripe().paymentIntents.create({
    amount,
    currency: "eur",
    customer: input.customer,
    automatic_payment_methods: { enabled: true },
    // Monthly needs the card for the months after; a single payment doesn't keep it.
    ...(input.plan === "monthly" ? { setup_future_usage: "off_session" as const } : {}),
    ...(input.email ? { receipt_email: input.email } : {}),
    description: input.plan === "until_exams" ? `DiplomaPro until your exams (${months} months)` : "DiplomaPro, first month",
    metadata: {
      purpose: PURPOSE,
      user_id: input.userId,
      plan: input.plan,
      months: String(months ?? 1),
      ...(input.session && input.plan === "until_exams" ? { exam_session_id: input.session.id } : {}),
      ...(input.meta.ref ? { ref: input.meta.ref } : {}),
      ...(input.meta.amb ? { amb: input.meta.amb } : {}),
      ...(input.meta.payer ? { payer: input.meta.payer } : {}),
    },
  });
  if (!intent.client_secret) throw new Error("no client secret");
  return { ok: true, clientSecret: intent.client_secret };
}

type Row = { status: string; payment_intent_id: string | null; subscription_id: string | null; charged_at: string | null; updated_at: string };
type Claim = { state: "new" | "same"; oldSubscription: string | null; subscription: string | null } | { state: "duplicate" } | { state: "ended" };

/** Puts this payment on the student's sign-up row, unless another plan is already running. */
async function claim(userId: string, intent: Stripe.PaymentIntent, customer: string, paymentMethod: string, plan: SignupPlan): Promise<Claim> {
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const fields = {
    customer_id: customer,
    checkout_session_id: null,
    setup_intent_id: intent.id,
    payment_method_id: paymentMethod,
    plan,
    exam_session_id: plan === "until_exams" ? (intent.metadata.exam_session_id ?? null) : null,
    status: "charged",
    trial_ends_at: now,
    payment_intent_id: intent.id,
    amount_cents: intent.amount,
    charged_at: now,
    subscription_id: null,
    updated_at: now,
  };
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await admin.from("pro_signups").select("status, payment_intent_id, subscription_id, charged_at, updated_at").eq("user_id", userId).maybeSingle();
    if (error) throw new Error(error.message);
    const row = data as Row | null;

    if (!row) {
      const { error: e } = await admin.from("pro_signups").insert({ user_id: userId, ...fields });
      if (!e) return { state: "new", oldSubscription: null, subscription: null };
      if (e.code === "23505") continue; // the other call got there first: look again
      throw new Error(e.message);
    }
    if (row.payment_intent_id === intent.id) {
      // Ours already. Cancelled since (by the admin): a late event must not bring it back.
      return row.status === "charged" ? { state: "same", oldSubscription: null, subscription: row.subscription_id } : { state: "ended" };
    }
    // A payment that already had its Pro, for a plan since replaced: not a new sign-up, and not a duplicate to refund.
    if (await paidUntil(intent.id)) return { state: "ended" };
    const running = row.status === "card_saved" || row.status === "action_needed" || (row.status === "charged" && (await paidPlanRunning(userId, row.charged_at)));
    if (running) return { state: "duplicate" };

    // Joining again after a plan that ended: reuse the row, if nobody changed it meanwhile.
    const { data: won, error: e2 } = await admin
      .from("pro_signups")
      .update(fields)
      .eq("user_id", userId)
      .eq("status", row.status)
      .eq("updated_at", row.updated_at)
      .select("user_id");
    if (e2) throw new Error(e2.message);
    if (won && won.length > 0) return { state: "new", oldSubscription: row.subscription_id, subscription: null };
  }
  throw new Error("sign-up row kept changing");
}

/** "joined": they have the Pro they paid for. "refunded": their plan was already running. "not_paid": nothing to do (yet). "ended": paid, and cancelled since. */
export type JoinResult = "joined" | "refunded" | "ended" | "not_paid";

export async function fulfilJoin(intentOrId: string | Stripe.PaymentIntent): Promise<JoinResult> {
  // Always re-read from Stripe: the status must come from Stripe, not the caller.
  const intent = await stripe().paymentIntents.retrieve(typeof intentOrId === "string" ? intentOrId : intentOrId.id, { expand: ["latest_charge"] });
  const meta = intent.metadata ?? {};
  if (meta.purpose !== PURPOSE || !meta.user_id || intent.status !== "succeeded") return "not_paid";
  // Money already sent back (a duplicate, or by hand in Stripe): it can't buy Pro.
  if (typeof intent.latest_charge === "object" && intent.latest_charge?.refunded) return "refunded";
  const userId = meta.user_id;
  const plan: SignupPlan = meta.plan === "until_exams" ? "until_exams" : "monthly";
  const months = Math.max(1, Number(meta.months) || 1);
  const paymentMethod = typeof intent.payment_method === "string" ? intent.payment_method : intent.payment_method?.id;
  const customer = typeof intent.customer === "string" ? intent.customer : intent.customer?.id;
  if (!paymentMethod || !customer) throw new Error(`join payment ${intent.id} has no customer or method`);

  const claimed = await claim(userId, intent, customer, paymentMethod, plan);
  if (claimed.state === "ended") return "ended";
  if (claimed.state === "duplicate") {
    console.warn("pro join: plan already running, refunding", intent.id);
    await stripe()
      .refunds.create({ payment_intent: intent.id, reason: "duplicate" }, { idempotencyKey: `join-duplicate-${intent.id}` })
      .catch((e: { code?: string }) => {
        if (e.code !== "charge_already_refunded") throw e;
      });
    return "refunded";
  }

  // Counted from the payment's own date, so every run works out the same dates.
  const paidFrom = new Date(intent.created * 1000).toISOString();
  const nextPayment = addMonthsUtc(paidFrom, 1);

  // Pro first: if anything after this fails, they already have what they paid for, and Stripe retries the rest.
  const { error } = await createAdminClient()
    .from("entitlements")
    .insert({
      user_id: userId,
      plan,
      source: "stripe",
      starts_at: new Date().toISOString(),
      expires_at: plan === "until_exams" ? untilExamsEndsAt(months, paidFrom) : new Date(nextPayment.getTime() + GRACE_DAYS * DAY).toISOString(),
      stripe_ref: intent.id,
      note: "Joined and paid",
    });
  if (error && error.code !== "23505") throw new Error(error.message);

  if (plan === "monthly" && !claimed.subscription) {
    const subscription = await subscriptionFor(intent, userId, customer, paymentMethod, nextPayment);
    const { error: e2 } = await createAdminClient()
      .from("pro_signups")
      .update({ subscription_id: subscription })
      .eq("user_id", userId)
      .eq("payment_intent_id", intent.id);
    if (e2) throw new Error(e2.message);
    await stripe()
      .customers.update(customer, { invoice_settings: { default_payment_method: paymentMethod } })
      .catch((e) => console.error("default card", e));
  }

  if (claimed.state === "new") {
    // An old plan Stripe was still retrying: it must not charge next to the new one.
    if (claimed.oldSubscription) {
      await stripe()
        .subscriptions.cancel(claimed.oldSubscription)
        .catch(() => {});
    }
    // Neither of these throws.
    if (meta.ref) await logRefEvent({ ref: meta.ref, kind: "signup", userId });
    if (meta.amb) await recordAmbassadorReferral(userId, meta.amb, "pro", false);
  }
  return "joined";
}

/** The subscription for the months after the one just paid: one per payment, however often this runs. */
async function subscriptionFor(intent: Stripe.PaymentIntent, userId: string, customer: string, paymentMethod: string, nextPayment: Date): Promise<string> {
  // Stripe forgets idempotency keys after a day, and retries webhooks for three.
  const existing = await stripe().subscriptions.list({ customer, status: "all", limit: 100 });
  const mine = existing.data.find((s) => s.metadata?.join_payment === intent.id);
  if (mine) return mine.id;
  const sub = await stripe().subscriptions.create(
    {
      customer,
      items: [{ price: await monthlyPrice(intent.amount) }],
      default_payment_method: paymentMethod,
      trial_end: Math.floor(nextPayment.getTime() / 1000),
      proration_behavior: "none",
      off_session: true,
      metadata: { purpose: "pro_monthly", user_id: userId, join_payment: intent.id },
    },
    { idempotencyKey: `join-sub-${intent.id}` },
  );
  return sub.id;
}

/** A succeeded payment of either kind: the campaign's charge or someone joining now. For the webhook. */
export async function fulfilAnyPayment(intent: Stripe.PaymentIntent): Promise<void> {
  if (intent.metadata?.purpose === PURPOSE) await fulfilJoin(intent);
  else await fulfilPayment(intent);
}

/** The student's own join payment by id (they're back from PayPal or their bank), or null when it isn't one. */
export async function finishJoin(paymentIntentId: string, userId: string): Promise<JoinResult | "processing" | null> {
  if (!/^pi_[A-Za-z0-9]+$/.test(paymentIntentId)) return null;
  const intent = await stripe().paymentIntents.retrieve(paymentIntentId);
  if (intent.metadata?.purpose !== PURPOSE || intent.metadata.user_id !== userId) return null;
  if (intent.status === "processing") return "processing";
  return fulfilJoin(intent);
}

/** When the Pro bought with this payment ends (ISO), or null. */
export async function paidUntil(paymentIntentId: string): Promise<string | null> {
  const { data, error } = await createAdminClient().from("entitlements").select("expires_at").eq("stripe_ref", paymentIntentId).maybeSingle();
  if (error) throw new Error(error.message);
  return (data?.expires_at as string | undefined) ?? null;
}
