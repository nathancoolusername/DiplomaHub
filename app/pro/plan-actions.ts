"use server";

import { revalidatePath } from "next/cache";
import type Stripe from "stripe";
import { getCurrentUser } from "@/app/lib/get-current-user";
import { createAdminClient } from "@/app/lib/supabase/admin";
import { fulfilPayment } from "@/lib/stripe/charge";
import { stripe } from "@/lib/stripe/server";

// The plan card on /pro after sign-up (components/pro/ApprovePayment.tsx,
// ManagePlan.tsx): approve a payment the bank held, cancel or resume a
// monthly plan, change the card. Every action checks the Stripe object
// belongs to the signed-in student before touching it.

type Result<T = null> = { ok: true; data: T } | { ok: false; error: string };

async function mySignup() {
  const user = await getCurrentUser();
  if (!user) return null;
  const { data } = await createAdminClient()
    .from("pro_signups")
    .select("user_id, customer_id, status, payment_intent_id, payment_method_id, subscription_id")
    .eq("user_id", user.id)
    .maybeSingle();
  return data ? { ...data, userId: user.id } : null;
}

// ── Approving a held payment ─────────────────────────────────────────

/** The held payment's client secret and the saved method, to approve it in the page. */
export async function startApprovalAction(): Promise<Result<{ clientSecret: string; paymentMethodId: string }>> {
  const s = await mySignup();
  if (!s || s.status !== "action_needed" || !s.payment_intent_id) return { ok: false, error: "There's no payment waiting for you." };
  try {
    const pi = await stripe().paymentIntents.retrieve(s.payment_intent_id as string);
    if (pi.metadata?.user_id !== s.userId) return { ok: false, error: "There's no payment waiting for you." };
    if (pi.status === "succeeded") {
      await fulfilPayment(pi);
      return { ok: false, error: "Already paid. Reload the page." };
    }
    if (!pi.client_secret || pi.status === "canceled") return { ok: false, error: "This payment can't be approved any more." };
    return { ok: true, data: { clientSecret: pi.client_secret, paymentMethodId: s.payment_method_id as string } };
  } catch (e) {
    console.error("startApprovalAction", e);
    return { ok: false, error: "Couldn't load the payment. Try again in a moment." };
  }
}

/** After the student approved it in the page (or came back from their bank). */
export async function finishApprovalAction(paymentIntentId: string): Promise<{ ok: boolean }> {
  const user = await getCurrentUser();
  if (!user || !/^pi_[A-Za-z0-9]+$/.test(paymentIntentId)) return { ok: false };
  try {
    const pi = await stripe().paymentIntents.retrieve(paymentIntentId);
    if (pi.metadata?.user_id !== user.id) return { ok: false };
    const ok = await fulfilPayment(pi);
    revalidatePath("/", "layout");
    return { ok };
  } catch (e) {
    console.error("finishApprovalAction", e);
    return { ok: false };
  }
}

// ── Monthly plan: cancel / resume ────────────────────────────────────

async function mySubscription(): Promise<Stripe.Subscription | null> {
  const s = await mySignup();
  if (!s || s.status !== "charged" || !s.subscription_id) return null;
  const sub = await stripe().subscriptions.retrieve(s.subscription_id as string);
  return sub.metadata?.user_id === s.userId ? sub : null;
}

/** Stops renewals; Pro runs to the end of the month already paid. */
export async function cancelSubscriptionAction(): Promise<Result> {
  try {
    const sub = await mySubscription();
    if (!sub) return { ok: false, error: "There's no monthly plan to cancel." };
    await stripe().subscriptions.update(sub.id, { cancel_at_period_end: true });
    revalidatePath("/pro");
    return { ok: true, data: null };
  } catch (e) {
    console.error("cancelSubscriptionAction", e);
    return { ok: false, error: "Couldn't cancel just now. Try again in a moment." };
  }
}

/** Undoes a cancel before the month ends. */
export async function resumeSubscriptionAction(): Promise<Result> {
  try {
    const sub = await mySubscription();
    if (!sub || sub.status === "canceled") return { ok: false, error: "This plan has already ended. Join again from the Pro page." };
    await stripe().subscriptions.update(sub.id, { cancel_at_period_end: false });
    revalidatePath("/pro");
    return { ok: true, data: null };
  } catch (e) {
    console.error("resumeSubscriptionAction", e);
    return { ok: false, error: "Couldn't resume just now. Try again in a moment." };
  }
}

// ── Changing the card ────────────────────────────────────────────────

/** A SetupIntent for the new card (confirmed in the page with the Payment Element). */
export async function startCardChangeAction(): Promise<Result<{ clientSecret: string }>> {
  const s = await mySignup();
  if (!s || !["card_saved", "charged"].includes(s.status as string)) return { ok: false, error: "There's no plan to change the card for." };
  try {
    const intent = await stripe().setupIntents.create({
      customer: s.customer_id as string,
      usage: "off_session",
      automatic_payment_methods: { enabled: true },
      metadata: { purpose: "card_change", user_id: s.userId },
    });
    return intent.client_secret ? { ok: true, data: { clientSecret: intent.client_secret } } : { ok: false, error: "Couldn't start. Try again." };
  } catch (e) {
    console.error("startCardChangeAction", e);
    return { ok: false, error: "Couldn't start. Try again in a moment." };
  }
}

/** The new card is saved: it pays from now on (campaign charge, renewals), and the old one is removed. */
export async function finishCardChangeAction(setupIntentId: string): Promise<Result> {
  const s = await mySignup();
  if (!s || !/^seti_[A-Za-z0-9]+$/.test(setupIntentId)) return { ok: false, error: "Couldn't save the card." };
  try {
    const intent = await stripe().setupIntents.retrieve(setupIntentId);
    if (intent.metadata?.purpose !== "card_change" || intent.metadata.user_id !== s.userId || intent.status !== "succeeded" || !intent.payment_method) {
      return { ok: false, error: "Couldn't save the card." };
    }
    const pm = typeof intent.payment_method === "string" ? intent.payment_method : intent.payment_method.id;
    await stripe().customers.update(s.customer_id as string, { invoice_settings: { default_payment_method: pm } });
    if (s.subscription_id) await stripe().subscriptions.update(s.subscription_id as string, { default_payment_method: pm });
    await createAdminClient().from("pro_signups").update({ payment_method_id: pm, updated_at: new Date().toISOString() }).eq("user_id", s.userId);
    if (s.payment_method_id && s.payment_method_id !== pm) {
      await stripe().paymentMethods.detach(s.payment_method_id as string).catch(() => {});
    }
    revalidatePath("/pro");
    return { ok: true, data: null };
  } catch (e) {
    console.error("finishCardChangeAction", e);
    return { ok: false, error: "Couldn't save the card. Try again." };
  }
}
