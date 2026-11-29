import "server-only";

import type Stripe from "stripe";
import { createAdminClient } from "@/app/lib/supabase/admin";
import { CAMPAIGN_ENDS_AT, campaignOpen, currentTier, monthsUntilExams, payOnceTotal, trialEndsAt, untilExamsEndsAt, type SignupPlan } from "@/lib/campaign";
import { stripe } from "./server";

// The launch campaign's charge (migration 20261228120000).
//
// When the campaign ends, runCampaignCharges() (daily cron, or Admin → Pro in
// the sandbox) fixes the final monthly price once, then charges every saved
// card off-session: one month for monthly, the 20%-off total for "until your
// exams". A payment that goes through gives full Pro (fulfilPayment); one the
// bank wants approved marks the sign-up 'action_needed', and /pro asks the
// student to approve it before their trial runs out (lib/campaign.ts
// trialEndsAt). After that the job cancels what's still unapproved.
//
// Monthly students then get a Stripe subscription whose first renewal is a
// month after the campaign's end; each paid renewal (invoice.paid) adds a
// month of Pro (renewFromInvoice).

/** Pro runs a few days past each paid period, so a late renewal retry doesn't cut anyone off. */
const GRACE_DAYS = 3;
const DAY = 86_400_000;

function addMonths(iso: string, n: number): Date {
  const d = new Date(iso);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d;
}

const ACTIVE = ["card_saved", "action_needed", "charged"];

/**
 * The campaign's final monthly price in cents. The first real run (after the
 * campaign ends) stores it in pro_campaign and every later call reads that.
 * A sandbox test before the end (`persist: false`) only computes it.
 */
export async function finalPriceCents({ persist }: { persist: boolean }): Promise<number> {
  const admin = createAdminClient();
  const { data: fixed, error } = await admin.from("pro_campaign").select("final_price_cents").maybeSingle();
  if (error) throw new Error(error.message);
  if (fixed) return fixed.final_price_cents as number;

  const { count, error: e2 } = await admin.from("pro_signups").select("id", { count: "exact", head: true }).in("status", ACTIVE);
  if (e2) throw new Error(e2.message);
  const cents = Math.round(currentTier(count ?? 0).price * 100);
  if (!persist) return cents;

  // Two runs at once: the primary key keeps the first; both then read it back.
  await admin.from("pro_campaign").upsert({ id: true, final_price_cents: cents, joined_at_end: count ?? 0 }, { onConflict: "id", ignoreDuplicates: true });
  const { data: again, error: e3 } = await admin.from("pro_campaign").select("final_price_cents").single();
  if (e3) throw new Error(e3.message);
  return again.final_price_cents as number;
}

type SignupRow = {
  user_id: string;
  customer_id: string;
  setup_intent_id: string;
  payment_method_id: string;
  plan: SignupPlan;
  exam_session_id: string | null;
  status: string;
};

/** Months an until-your-exams payment covers, from the sign-up's exam session (null → charge as monthly). */
async function monthsFor(examSessionId: string | null): Promise<number | null> {
  if (!examSessionId) return null;
  const { data } = await createAdminClient().from("exam_sessions").select("first_exam_date").eq("id", examSessionId).maybeSingle();
  return data ? monthsUntilExams(data.first_exam_date as string) : null;
}

export type ChargeOutcome = "paid" | "action_needed" | "processing" | "skipped" | "error";

/** Charges one saved card off-session. Safe to repeat: Stripe's idempotency key returns the same payment. */
export async function chargeSignup(row: SignupRow, priceCents: number): Promise<ChargeOutcome> {
  if (row.status !== "card_saved") return "skipped";
  const months = row.plan === "until_exams" ? await monthsFor(row.exam_session_id) : null;
  const plan: SignupPlan = months ? "until_exams" : "monthly";
  const amount = plan === "until_exams" ? Math.round(payOnceTotal(months!, priceCents / 100) * 100) : priceCents;
  const metadata = { purpose: "campaign_charge", user_id: row.user_id, plan, months: String(months ?? 1) };

  let intent: Stripe.PaymentIntent;
  try {
    intent = await stripe().paymentIntents.create(
      {
        amount,
        currency: "eur",
        customer: row.customer_id,
        payment_method: row.payment_method_id,
        off_session: true,
        confirm: true,
        description: plan === "until_exams" ? `DiplomaPro until your exams (${months} months)` : "DiplomaPro, first month",
        metadata,
      },
      { idempotencyKey: `campaign-charge-${row.setup_intent_id}` },
    );
  } catch (e) {
    // The bank wants the student (authentication_required) or the card was declined:
    // Stripe hands back the payment, which the student can approve or pay with another card.
    const pi = (e as { payment_intent?: Stripe.PaymentIntent }).payment_intent;
    if (!pi) {
      console.error("campaign charge", row.user_id, e);
      return "error";
    }
    intent = pi;
  }

  if (intent.status === "succeeded") {
    await fulfilPayment(intent);
    return "paid";
  }
  const admin = createAdminClient();
  if (intent.status === "processing") {
    // Bank debits settle later; the webhook (payment_intent.succeeded) finishes it.
    await admin.from("pro_signups").update({ payment_intent_id: intent.id, amount_cents: amount, updated_at: new Date().toISOString() }).eq("user_id", row.user_id);
    return "processing";
  }
  await admin
    .from("pro_signups")
    .update({ status: "action_needed", payment_intent_id: intent.id, amount_cents: amount, updated_at: new Date().toISOString() })
    .eq("user_id", row.user_id)
    .eq("status", "card_saved");
  return "action_needed";
}

/** The monthly price at `cents`, made once (lookup key) and reused. */
async function monthlyPrice(cents: number): Promise<string> {
  const lookup = `diplomapro_monthly_${cents}`;
  const found = await stripe().prices.list({ lookup_keys: [lookup], limit: 1 });
  if (found.data[0]) return found.data[0].id;
  const price = await stripe().prices.create(
    { currency: "eur", unit_amount: cents, recurring: { interval: "month" }, lookup_key: lookup, product_data: { name: "DiplomaPro" } },
    { idempotencyKey: `price-${lookup}` },
  );
  return price.id;
}

/**
 * A campaign payment went through (off-session, or approved by the student):
 * full Pro, the sign-up marked charged, and for monthly the subscription for
 * the following months. Safe to run twice (webhook + page).
 */
export async function fulfilPayment(intentOrId: string | Stripe.PaymentIntent): Promise<boolean> {
  const intent = await stripe().paymentIntents.retrieve(typeof intentOrId === "string" ? intentOrId : intentOrId.id);
  const meta = intent.metadata ?? {};
  if (meta.purpose !== "campaign_charge" || intent.status !== "succeeded" || !meta.user_id) return false;
  const userId = meta.user_id;
  const plan: SignupPlan = meta.plan === "until_exams" ? "until_exams" : "monthly";
  const months = Math.max(1, Number(meta.months) || 1);
  const admin = createAdminClient();
  const paymentMethod = typeof intent.payment_method === "string" ? intent.payment_method : intent.payment_method?.id;
  const customer = typeof intent.customer === "string" ? intent.customer : intent.customer?.id;

  let subscriptionId: string | null = null;
  if (plan === "monthly" && customer && paymentMethod) {
    // The first month is paid; the subscription starts billing a month after the campaign's end.
    const firstRenewal = addMonths(CAMPAIGN_ENDS_AT, 1);
    const sub = await stripe().subscriptions.create(
      {
        customer,
        items: [{ price: await monthlyPrice(intent.amount) }],
        default_payment_method: paymentMethod,
        trial_end: Math.max(Math.floor(firstRenewal.getTime() / 1000), Math.floor(Date.now() / 1000) + 3600),
        proration_behavior: "none",
        off_session: true,
        metadata: { purpose: "pro_monthly", user_id: userId },
      },
      { idempotencyKey: `campaign-sub-${intent.id}` },
    );
    subscriptionId = sub.id;
  }

  const expires =
    plan === "until_exams" ? untilExamsEndsAt(months) : new Date(addMonths(CAMPAIGN_ENDS_AT, 1).getTime() + GRACE_DAYS * DAY).toISOString();
  // stripe_ref is unique: a second run inserts nothing.
  const { error } = await admin
    .from("entitlements")
    .insert({ user_id: userId, plan, source: "stripe", starts_at: new Date().toISOString(), expires_at: expires, stripe_ref: intent.id, note: "Launch campaign: paid" });
  if (error && error.code !== "23505") throw new Error(error.message);

  const { error: e2 } = await admin
    .from("pro_signups")
    .update({
      status: "charged",
      payment_intent_id: intent.id,
      amount_cents: intent.amount,
      charged_at: new Date().toISOString(),
      ...(subscriptionId ? { subscription_id: subscriptionId } : {}),
      ...(paymentMethod ? { payment_method_id: paymentMethod } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  if (e2) throw new Error(e2.message);
  if (paymentMethod && customer) {
    await stripe().customers.update(customer, { invoice_settings: { default_payment_method: paymentMethod } }).catch(() => {});
  }
  return true;
}

/** A charge the bank declined or wants approved (webhook): show the approve screen. */
export async function markActionNeeded(intent: Stripe.PaymentIntent): Promise<void> {
  if (intent.metadata?.purpose !== "campaign_charge" || !intent.metadata.user_id) return;
  await createAdminClient()
    .from("pro_signups")
    .update({ status: "action_needed", payment_intent_id: intent.id, amount_cents: intent.amount, updated_at: new Date().toISOString() })
    .eq("user_id", intent.metadata.user_id)
    .in("status", ["card_saved", "action_needed"]);
}

/** A monthly renewal was paid (invoice.paid): another month of Pro, to the period's end plus grace. */
export async function renewFromInvoice(invoice: Stripe.Invoice): Promise<boolean> {
  const details = invoice.parent?.subscription_details;
  const subId = details ? (typeof details.subscription === "string" ? details.subscription : details.subscription.id) : null;
  if (!subId || invoice.amount_paid <= 0) return false; // the trial's €0 invoice isn't a renewal
  const userId = details?.metadata?.user_id ?? (await stripe().subscriptions.retrieve(subId)).metadata?.user_id;
  if (!userId || (details?.metadata?.purpose && details.metadata.purpose !== "pro_monthly")) return false;
  const periodEnd = Math.max(...invoice.lines.data.map((l) => l.period.end));
  const { error } = await createAdminClient()
    .from("entitlements")
    .insert({
      user_id: userId,
      plan: "monthly",
      source: "stripe",
      starts_at: new Date().toISOString(),
      expires_at: new Date(periodEnd * 1000 + GRACE_DAYS * DAY).toISOString(),
      stripe_ref: invoice.id,
      note: "Monthly renewal",
    });
  if (error && error.code !== "23505") throw new Error(error.message);
  return true;
}

/** After the confirm window: payments nobody approved are cancelled and the sign-up marked declined. */
async function expireUnapproved(): Promise<number> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("pro_signups").select("user_id, payment_intent_id").eq("status", "action_needed");
  if (error) throw new Error(error.message);
  for (const r of data ?? []) {
    if (r.payment_intent_id) await stripe().paymentIntents.cancel(r.payment_intent_id as string).catch(() => {});
    await admin.from("pro_signups").update({ status: "declined", updated_at: new Date().toISOString() }).eq("user_id", r.user_id).eq("status", "action_needed");
  }
  return data?.length ?? 0;
}

export type ChargeRun = { ran: boolean; priceCents?: number; paid: number; actionNeeded: number; processing: number; errors: number; expired: number; remaining: number };

/**
 * The daily job. Before the campaign ends it does nothing (unless `force`,
 * which Admin → Pro only allows with sandbox keys, and which then doesn't
 * store the final price). Charges up to `batch` sign-ups a run.
 */
export async function runCampaignCharges({ force = false, batch = 200 }: { force?: boolean; batch?: number } = {}): Promise<ChargeRun> {
  const ended = !campaignOpen();
  const empty: ChargeRun = { ran: false, paid: 0, actionNeeded: 0, processing: 0, errors: 0, expired: 0, remaining: 0 };
  if (!ended && !force) return empty;

  const priceCents = await finalPriceCents({ persist: ended });
  const admin = createAdminClient();
  const { data: rows, error } = await admin
    .from("pro_signups")
    .select("user_id, customer_id, setup_intent_id, payment_method_id, plan, exam_session_id, status")
    .eq("status", "card_saved")
    .is("payment_intent_id", null)
    .order("created_at")
    .limit(batch);
  if (error) throw new Error(error.message);

  const run: ChargeRun = { ...empty, ran: true, priceCents };
  for (const row of (rows ?? []) as SignupRow[]) {
    const outcome = await chargeSignup(row, priceCents).catch((e) => {
      console.error("campaign charge", row.user_id, e);
      return "error" as const;
    });
    if (outcome === "paid") run.paid++;
    else if (outcome === "action_needed") run.actionNeeded++;
    else if (outcome === "processing") run.processing++;
    else if (outcome === "error") run.errors++;
  }
  if (Date.now() >= Date.parse(trialEndsAt())) run.expired = await expireUnapproved();
  const { count } = await admin.from("pro_signups").select("id", { count: "exact", head: true }).eq("status", "card_saved").is("payment_intent_id", null);
  run.remaining = count ?? 0;
  return run;
}
