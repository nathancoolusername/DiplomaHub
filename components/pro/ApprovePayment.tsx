"use client";

import { useRef, useState } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { ShieldCheck } from "lucide-react";
import { finishApprovalAction, startApprovalAction } from "@/app/pro/plan-actions";
import { STRIPE_FONTS, stripePromise, useThemeAppearance } from "@/components/pro/stripe-theme";
import { Spinner } from "@/components/spinner";

// /pro when the campaign charge needs the student: their bank asked to
// approve it, or declined it. Approve with the saved method (the bank's check
// opens in a pop-up) or pay with another card, before the deadline.

type Props = { amount: string; deadline: string; method: string | null; declined: boolean };

const done = async (paymentIntentId: string) => {
  await finishApprovalAction(paymentIntentId);
  window.location.assign("/pro"); // full load: Pro limits change everywhere
};

export function ApprovePayment({ amount, deadline, method, declined }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [other, setOther] = useState<string | null>(null); // client secret, once "use another card" is open

  async function approve() {
    if (!stripePromise) return;
    setBusy(true);
    setError(null);
    const start = await startApprovalAction();
    if (!start.ok) {
      setError(start.error);
      setBusy(false);
      return;
    }
    const stripe = await stripePromise;
    const r = await stripe!.confirmPayment({
      clientSecret: start.data.clientSecret,
      confirmParams: { payment_method: start.data.paymentMethodId, return_url: `${window.location.origin}/pro` },
      redirect: "if_required",
    });
    if (r.error || r.paymentIntent?.status !== "succeeded") {
      setError(r.error?.message ?? "Your bank didn't approve it. Try again, or use another card.");
      setBusy(false);
      return;
    }
    await done(r.paymentIntent.id);
  }

  async function openOther() {
    setError(null);
    const start = await startApprovalAction();
    if (start.ok) setOther(start.data.clientSecret);
    else setError(start.error);
  }

  return (
    <section className="rounded-xl border-2 border-primary bg-primary/5 p-lg md:p-xl flex flex-col gap-md" aria-labelledby="approve-heading">
      <div className="flex items-start gap-md">
        <span className="shrink-0 w-11 h-11 rounded-lg bg-primary text-on-primary flex items-center justify-center" aria-hidden="true">
          <ShieldCheck size={22} />
        </span>
        <div className="flex flex-col gap-xs">
          <h2 id="approve-heading" className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">
            {declined ? "Your payment didn't go through" : "Approve your payment"}
          </h2>
          <p className="text-body-md text-on-surface-variant">
            {declined
              ? `Your bank declined ${amount}. Try again or use another card by ${deadline} to keep DiplomaPro.`
              : `Your bank wants you to approve ${amount} for DiplomaPro. Do it by ${deadline} to keep Pro, with full limits from then on.`}
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-label-md text-error">
          {error}
        </p>
      )}

      {other && stripePromise ? (
        <OtherCard clientSecret={other} amount={amount} onCancel={() => setOther(null)} />
      ) : (
        <div className="flex flex-wrap items-center gap-sm">
          <button
            type="button"
            onClick={approve}
            disabled={busy}
            className="inline-flex items-center gap-sm rounded-full bg-primary text-on-primary px-lg py-sm font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer"
          >
            {busy && <Spinner size={16} />} {declined ? "Try again" : "Approve"} {amount}
            {method ? ` with ${method}` : ""}
          </button>
          <button type="button" onClick={openOther} disabled={busy} className="text-label-md font-semibold text-primary hover:underline cursor-pointer">
            Use another card
          </button>
        </div>
      )}
    </section>
  );
}

function OtherCard({ clientSecret, amount, onCancel }: { clientSecret: string; amount: string; onCancel: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const appearance = useThemeAppearance(box);
  return (
    <div ref={box}>
      {!appearance ? (
        <Spinner size={18} />
      ) : (
        <Elements stripe={stripePromise} options={{ clientSecret, appearance, fonts: STRIPE_FONTS }}>
          <OtherCardForm amount={amount} onCancel={onCancel} />
        </Elements>
      )}
    </div>
  );
}

function OtherCardForm({ amount, onCancel }: { amount: string; onCancel: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pay() {
    if (!stripe || !elements) return;
    setBusy(true);
    setError(null);
    const r = await stripe.confirmPayment({ elements, confirmParams: { return_url: `${window.location.origin}/pro` }, redirect: "if_required" });
    if (r.error || r.paymentIntent?.status !== "succeeded") {
      setError(r.error?.message ?? "That didn't go through. Try another card.");
      setBusy(false);
      return;
    }
    await done(r.paymentIntent.id);
  }

  return (
    <div className="flex flex-col gap-md max-w-[560px]">
      <PaymentElement options={{ layout: { type: "accordion", defaultCollapsed: false, radios: "always", spacedAccordionItems: true }, paymentMethodOrder: ["card", "paypal"] }} />
      {error && (
        <p role="alert" className="text-label-md text-error">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-sm">
        <button
          type="button"
          onClick={pay}
          disabled={busy || !stripe}
          className="inline-flex items-center gap-sm rounded-full bg-primary text-on-primary px-lg py-sm font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer"
        >
          {busy && <Spinner size={16} />} Pay {amount}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="text-label-md font-semibold text-on-surface-variant hover:underline cursor-pointer">
          Back
        </button>
      </div>
    </div>
  );
}
