import type Stripe from "stripe";
import { stripe } from "@/lib/stripe/server";
import { fulfilSetup } from "@/lib/stripe/signup";
import { markActionNeeded, renewFromInvoice } from "@/lib/stripe/charge";
import { fulfilAnyPayment } from "@/lib/stripe/join";

// Stripe → DiplomaHub. Locally: `stripe listen --events setup_intent.succeeded,payment_intent.succeeded,payment_intent.payment_failed,invoice.paid --forward-to localhost:3000/api/stripe/webhook`
// and put the whsec_… it prints in STRIPE_WEBHOOK_SECRET. In production, add
// this URL as a webhook endpoint in the Stripe dashboard with the events below.
//
// Events: setup_intent.succeeded (a card or wallet saved on /pro/join),
// payment_intent.succeeded (the campaign charge, lib/stripe/charge.ts, or
// someone joining and paying today, lib/stripe/join.ts),
// payment_intent.payment_failed (the campaign charge), invoice.paid (monthly
// renewals).

export async function POST(request: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = request.headers.get("stripe-signature");
  if (!secret || !signature) return new Response("not configured", { status: 400 });

  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await request.text(), signature, secret);
  } catch {
    return new Response("bad signature", { status: 400 });
  }

  try {
    if (event.type === "setup_intent.succeeded") {
      const intent = event.data.object as Stripe.SetupIntent;
      if (intent.metadata?.purpose === "pro_signup") {
        const r = await fulfilSetup(intent.id, null);
        if (!r.ok) console.warn("stripe webhook: sign-up not fulfilled", intent.id, r.reason);
      }
    } else if (event.type === "payment_intent.succeeded") {
      await fulfilAnyPayment(event.data.object as Stripe.PaymentIntent);
    } else if (event.type === "payment_intent.payment_failed") {
      await markActionNeeded(event.data.object as Stripe.PaymentIntent);
    } else if (event.type === "invoice.paid") {
      await renewFromInvoice(event.data.object as Stripe.Invoice);
    }
  } catch (e) {
    // 500 makes Stripe retry later (everything here is safe to run twice).
    console.error("stripe webhook", event.type, e);
    return new Response("error", { status: 500 });
  }
  return Response.json({ received: true });
}
