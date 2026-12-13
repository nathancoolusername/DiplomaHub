"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CreditCard } from "lucide-react";
import {
  cancelSubscriptionAction,
  resumeSubscriptionAction,
} from "@/app/pro/plan-actions";
import { ChangeCard } from "@/components/pro/ChangeCard";
import { Spinner } from "@/components/spinner";

// /pro after the first payment. Monthly: next payment, card, Change card,
// Cancel (Pro to the end of the paid month) and Resume. Pay once: what was
// paid and until when; nothing more to manage.

export type ManagePlanProps =
  | {
      kind: "monthly";
      price: string;
      nextPayment: string;
      method: string | null;
      cancelsOn: string | null;
    }
  | {
      kind: "once";
      paid: string;
      until: string;
      session: string;
      method: string | null;
    };

const ghost =
  "rounded-full border border-outline-variant px-md py-xs text-label-md font-semibold text-on-surface hover:border-outline cursor-pointer disabled:opacity-60";

export function ManagePlan(props: ManagePlanProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "card" | "cancel">("idle");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  const run = (action: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      setError(null);
      const r = await action();
      if (!r.ok) setError(r.error ?? "That didn't work. Try again.");
      else {
        setMode("idle");
        router.refresh();
      }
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
          {props.kind === "monthly" ? (
            <>
              <p className="text-body-md text-on-surface">
                <span className="font-semibold">Monthly</span> · {props.price} a
                month
              </p>
              <p className="text-body-md text-on-surface-variant">
                {props.cancelsOn
                  ? `Cancelled. DiplomaPro runs until ${props.cancelsOn}, and you won't be charged again.`
                  : `Next payment on ${props.nextPayment}.`}
              </p>
            </>
          ) : (
            <>
              <p className="text-body-md text-on-surface">
                <span className="font-semibold">
                  Until your exams ({props.session})
                </span>{" "}
                · paid {props.paid}
              </p>
              <p className="text-body-md text-on-surface-variant">
                DiplomaPro until {props.until}. Nothing more to pay.
              </p>
            </>
          )}
          {props.method && (
            <p className="text-label-md text-on-surface-variant inline-flex items-center gap-xs">
              <CreditCard size={14} aria-hidden="true" /> {props.method}
            </p>
          )}
        </div>

        {props.kind === "monthly" && mode === "idle" && (
          <div className="flex flex-wrap gap-sm">
            <button
              type="button"
              onClick={() => setMode("card")}
              className={ghost}
            >
              Change card
            </button>
            {props.cancelsOn ? (
              <button
                type="button"
                onClick={() => run(resumeSubscriptionAction)}
                disabled={busy}
                className={`${ghost} inline-flex items-center gap-xs`}
              >
                {busy && <Spinner size={14} />} Resume plan
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setMode("cancel")}
                className={`${ghost} text-on-surface-variant`}
              >
                Cancel plan
              </button>
            )}
          </div>
        )}
      </div>

      {mode === "card" && (
        <ChangeCard
          current={props.method}
          paysFor={props.kind === "monthly" ? `your monthly payments, next on ${props.nextPayment}` : "DiplomaPro from now on"}
          onDone={() => {
            setMode("idle");
            router.refresh();
          }}
          onCancel={() => setMode("idle")}
        />
      )}

      {mode === "cancel" && props.kind === "monthly" && (
        <div
          role="alertdialog"
          aria-labelledby="cancel-sub-q"
          className="rounded-lg bg-surface-container-low p-md flex flex-col gap-sm"
        >
          <p id="cancel-sub-q" className="font-semibold text-on-surface">
            Cancel your monthly plan?
          </p>
          <p className="text-body-md text-on-surface-variant">
            You won&apos;t be charged again. You keep DiplomaPro until{" "}
            {props.nextPayment}, and you can resume any time before then.
          </p>
          <div className="flex flex-wrap gap-sm">
            <button
              type="button"
              onClick={() => run(cancelSubscriptionAction)}
              disabled={busy}
              className="inline-flex items-center gap-xs rounded-full bg-error text-on-error px-md py-xs text-label-md font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {busy && <Spinner size={14} />} Yes, cancel
            </button>
            <button
              type="button"
              onClick={() => setMode("idle")}
              disabled={busy}
              className="rounded-full bg-primary text-on-primary px-md py-xs text-label-md font-bold hover:opacity-90 cursor-pointer"
            >
              Keep my plan
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-label-md text-error">
          {error}
        </p>
      )}
    </section>
  );
}
