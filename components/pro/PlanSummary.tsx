"use client";

import { useState, useTransition } from "react";
import { CreditCard } from "lucide-react";
import { cancelMyPlanAction } from "@/app/pro/actions";
import { ChangeCard } from "@/components/pro/ChangeCard";
import { Spinner } from "@/components/spinner";

// /pro for a student who saved a card in the launch campaign: their plan,
// when the first payment is, and a Cancel that asks once before it happens.

export type PlanSummaryProps = {
  /** "Monthly" or "Until your exams (May 2027)". */
  planLabel: string;
  /** "€9.99 a month or less" / "€47.95 once or less". */
  amount: string;
  firstPayment: string;
  /** "Visa ·· 4242", or null. */
  method: string | null;
};

export function PlanSummary({
  planLabel,
  amount,
  firstPayment,
  method,
}: PlanSummaryProps) {
  const [asking, setAsking] = useState(false);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const cancel = () =>
    start(async () => {
      setError(null);
      const r = await cancelMyPlanAction();
      if (!r.ok) {
        setError(r.error ?? "Couldn't cancel. Try again.");
        return;
      }
      // Full load: Bro, the menu and the theme all need to see Pro end.
      window.location.assign("/pro");
    });

  return (
    <section
      className="rounded-xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md"
      aria-labelledby="hub-plan"
    >
      <div className="flex flex-wrap items-start justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h2
            id="hub-plan"
            className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface"
          >
            Your plan
          </h2>
          <p className="text-body-md text-on-surface">
            <span className="font-semibold">{planLabel}</span> · {amount}
          </p>
          <p className="text-body-md text-on-surface-variant">
            Free until {firstPayment}, then your first payment.
            {method && (
              <span className="inline-flex items-center gap-xs ml-sm">
                <CreditCard size={14} aria-hidden="true" /> {method}
              </span>
            )}
          </p>
        </div>
        {!asking && !changing && (
          <div className="flex flex-wrap gap-sm">
            <button
              type="button"
              onClick={() => setChanging(true)}
              className="rounded-full border border-outline-variant px-md py-xs text-label-md font-semibold text-on-surface hover:border-outline cursor-pointer"
            >
              Change card
            </button>
            <button
              type="button"
              onClick={() => setAsking(true)}
              className="rounded-full border border-outline-variant px-md py-xs text-label-md font-semibold text-on-surface-variant hover:text-on-surface hover:border-outline cursor-pointer"
            >
              Cancel plan
            </button>
          </div>
        )}
      </div>

      {changing && (
        <ChangeCard
          current={method}
          paysFor={`your first payment on ${firstPayment}`}
          onDone={() => window.location.assign("/pro")}
          onCancel={() => setChanging(false)}
        />
      )}

      {asking && (
        <div
          role="alertdialog"
          aria-labelledby="cancel-q"
          className="rounded-lg bg-surface-container-low p-md flex flex-col gap-sm"
        >
          <p id="cancel-q" className="font-semibold text-on-surface">
            Cancel your plan?
          </p>
          <p className="text-body-md text-on-surface-variant">
            You won&apos;t be charged, your saved {method ?? "payment method"}{" "}
            is removed, and your free trial ends now. You can join again any
            time before {firstPayment}.
          </p>
          {error && (
            <p role="alert" className="text-label-md text-error">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-sm">
            <button
              type="button"
              onClick={cancel}
              disabled={busy}
              className="inline-flex items-center gap-xs rounded-full bg-error text-on-error px-md py-xs text-label-md font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {busy && <Spinner size={14} />} Yes, cancel
            </button>
            <button
              type="button"
              onClick={() => setAsking(false)}
              disabled={busy}
              className="rounded-full bg-primary text-on-primary px-md py-xs text-label-md font-bold hover:opacity-90 cursor-pointer"
            >
              Keep my plan
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
