"use client";

import { useMemo, useRef, useState } from "react";
import type { StripeElementsOptionsMode } from "@stripe/stripe-js";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { finishCardChangeAction, startCardChangeAction } from "@/app/pro/plan-actions";
import { STRIPE_FONTS, stripePromise, useThemeAppearance } from "@/components/pro/stripe-theme";
import { Spinner } from "@/components/spinner";
import { Dialog } from "@/components/shared/Dialog";
import { CreditCard, Lock } from "lucide-react";

/**
 * "Change card" on /pro, in a dialog: saves a new card (or PayPal) for the
 * plan's payments and removes the old one. `current` is the method being
 * replaced ("Visa ·· 4242"), `paysFor` what the new one will pay
 * ("your payment on 14 December").
 */
export function ChangeCard({ current, paysFor, onDone, onCancel }: { current: string | null; paysFor: string; onDone: () => void; onCancel: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const appearance = useThemeAppearance(box);
  const options = useMemo<StripeElementsOptionsMode | null>(
    () => (appearance ? { mode: "setup", currency: "eur", appearance, fonts: STRIPE_FONTS } : null),
    [appearance],
  );
  return (
    <Dialog title="Change your card" onClose={onCancel} width="max-w-[520px]">
      <div ref={box} className="flex flex-col gap-md">
        <p className="text-body-md text-on-surface-variant">
          Your new card pays for {paysFor}. Nothing is charged now.
        </p>
        {current && (
          <p className="rounded-xl bg-surface-container-low px-md py-sm text-label-md text-on-surface-variant flex items-center gap-sm">
            <CreditCard size={14} aria-hidden="true" />
            <span>
              Replaces <span className="font-semibold text-on-surface">{current}</span>, which is removed once the new one is saved.
            </span>
          </p>
        )}
        {!stripePromise ? null : !options ? (
          <div className="min-h-[240px] flex items-center justify-center">
            <Spinner size={18} />
          </div>
        ) : (
          <Elements stripe={stripePromise} options={options}>
            <Form onDone={onDone} onCancel={onCancel} />
          </Elements>
        )}
      </div>
    </Dialog>
  );
}

function Form({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    if (!stripe || !elements) return;
    setBusy(true);
    setError(null);
    const { error: invalid } = await elements.submit();
    if (invalid) {
      setBusy(false);
      return;
    }
    const start = await startCardChangeAction();
    if (!start.ok) {
      setError(start.error);
      setBusy(false);
      return;
    }
    const r = await stripe.confirmSetup({
      elements,
      clientSecret: start.data.clientSecret,
      confirmParams: { return_url: `${window.location.origin}/pro` },
      redirect: "if_required",
    });
    if (r.error || r.setupIntent?.status !== "succeeded") {
      setError(r.error?.message ?? "That card didn't work. Try another.");
      setBusy(false);
      return;
    }
    const done = await finishCardChangeAction(r.setupIntent.id);
    if (!done.ok) {
      setError(done.error);
      setBusy(false);
      return;
    }
    onDone();
  }

  return (
    <div className="flex flex-col gap-md">
      <PaymentElement options={{ layout: { type: "accordion", defaultCollapsed: false, radios: "always", spacedAccordionItems: true }, paymentMethodOrder: ["card", "paypal"] }} />
      {error && (
        <p role="alert" className="text-label-md text-error">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-sm pt-xs">
        <button type="button" onClick={onCancel} disabled={busy} className="rounded-full px-lg py-sm text-label-md font-semibold text-on-surface-variant hover:text-on-surface cursor-pointer">
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          disabled={busy || !stripe}
          className="inline-flex items-center justify-center gap-sm rounded-full bg-primary text-on-primary px-xl py-sm font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer"
        >
          {busy && <Spinner size={14} />} {busy ? "Saving…" : "Save new card"}
        </button>
      </div>
      <p className="text-label-sm text-on-surface-variant inline-flex items-center justify-center gap-xs">
        <Lock size={12} aria-hidden="true" /> Secured by Stripe. Card details never touch DiplomaHub.
      </p>
    </div>
  );
}
