import "server-only";

import Stripe from "stripe";

// One Stripe client for server code. The API version is the one this SDK
// was built for (stripe-node pins it), so upgrading the package is the only
// way it changes. STRIPE_SECRET_KEY is sk_test_… in the sandbox.

let client: Stripe | null = null;

export function stripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set");
  client = new Stripe(key, { appInfo: { name: "DiplomaHub" } });
  return client;
}

export function stripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY && !!process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
}
