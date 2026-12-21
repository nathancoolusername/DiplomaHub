"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { type StripeElementsOptionsMode, type StripeExpressCheckoutElementConfirmEvent } from "@stripe/stripe-js";
import { STRIPE_FONTS, stripePromise, useThemeAppearance } from "@/components/pro/stripe-theme";
import { Elements, ExpressCheckoutElement, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Lock } from "lucide-react";
import { finishPaymentAction, finishSetupAction, startPaymentAction, startSetupAction } from "@/app/pro/checkout-actions";
import { finishParentPaymentAction, finishParentSetupAction, startParentPaymentAction, startParentSetupAction } from "@/app/pro/pay/actions";
import { PAY_ONCE_DISCOUNT, euros, payOnceTotal, type ExamOption, type SignupPlan } from "@/lib/campaign";
import { Spinner } from "@/components/spinner";

// /pro/join: pick a plan, add a card or wallet, start free. Stripe's Payment
// Element and Express Checkout (Google Pay, Apple Pay, PayPal, Link) are drawn
// with DiplomaHub's own theme colours, so the form is part of the page, and
// follow the theme when it changes. Nothing is charged here: the SetupIntent
// saves the method for the automatic charge when the campaign ends.
//
// After the campaign (`endDate` null) the same form takes the payment today
// (a PaymentIntent, lib/stripe/join.ts) and Pro starts with full limits.
//
// With `parent`, the same form is on /pro/pay/[token]: a parent pays for the
// student named in the signed link, without an account of their own.

type Props = {
  /** The monthly price: the launch price the counter is at now (it can only go down), or the normal one. */
  price: number;
  /** "4 January": free until then. Null after the campaign: they pay today. */
  endDate: string | null;
  /** Sessions still ahead when they start paying, soonest first. */
  sessions: ExamOption[];
  /** The student's own session, when it's one of `sessions`. */
  mySessionId: string | null;
  /** A parent paying through the student's link: the token and the student's first name. */
  parent?: ParentPayer;
  /** The plan picked on /pro before coming here (?plan=…). */
  initialPlan?: SignupPlan;
};

export type ParentPayer = { token: string; name: string };

// ── The page's checkout ───────────────────────────────────────────────

export function JoinCheckout({ price, endDate, sessions, mySessionId, email, parent, initialPlan }: Props & { email: string | null }) {
  const router = useRouter();
  // Have the welcome step ready the moment the card is saved.
  useEffect(() => {
    if (!parent) router.prefetch("/pro/welcome");
  }, [router, parent]);
  const whose = parent ? `${parent.name}'s` : "your";
  const [plan, setPlan] = useState<SignupPlan>(initialPlan === "until_exams" && sessions.length > 0 ? "until_exams" : "monthly");
  const [sessionId, setSessionId] = useState<string | null>(mySessionId ?? sessions[0]?.id ?? null);
  const payBox = useRef<HTMLElement>(null);
  const appearance = useThemeAppearance(payBox);
  const session = sessions.find((s) => s.id === sessionId) ?? null;
  const once = plan === "until_exams" && session ? payOnceTotal(session.months, price) : null;
  const payNow = endDate === null;
  const amountCents = Math.round((once ?? price) * 100);

  const options = useMemo<StripeElementsOptionsMode | null>(() => {
    if (!appearance) return null;
    // Our own loading message stays up until the form is ready (PayForm), so Stripe's placeholder is off.
    const look = { currency: "eur", appearance, fonts: STRIPE_FONTS, loader: "never" as const };
    // Paying today: the amount, and whether the card is kept for the next months, must match the server's payment.
    return payNow
      ? { ...look, mode: "payment", amount: amountCents, setupFutureUsage: plan === "monthly" ? "off_session" : null }
      : { ...look, mode: "setup" };
  }, [appearance, payNow, amountCents, plan]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 rounded-xl border border-outline-variant overflow-hidden">
      {/* Summary: the plan and what's due */}
      <section className="bg-surface-container-low p-lg md:p-xl flex flex-col gap-lg" aria-labelledby="summary-heading">
        <div className="flex flex-col gap-xs">
          <h2 id="summary-heading" className="text-body-lg text-on-surface-variant">
            {parent ? `DiplomaPro for ${parent.name}` : "Join DiplomaPro"}
          </h2>
          <p className="flex items-end gap-sm">
            <span className="font-semibold tracking-[-0.02em] text-display-lg text-on-surface tabular-nums leading-none">{euros(once ?? price)}</span>
            <span className="text-body-md text-on-surface-variant leading-tight pb-1">
              {once !== null && session ? (
                <>
                  once, until
                  <br />
                  {session.endsLabel}
                </>
              ) : (
                <>
                  per
                  <br />
                  month
                </>
              )}
            </span>
          </p>
        </div>

        <div className="rounded-lg border border-outline-variant bg-surface-container-lowest overflow-hidden">
          <div className="p-md flex justify-between gap-md">
            <div className="flex flex-col">
              <span className="font-semibold text-on-surface">DiplomaPro</span>
              <span className="text-label-md text-on-surface-variant">Bro on every page, IA, EE and TOK reviews</span>
              <span className="text-label-md text-on-surface-variant">
                {once !== null && session ? `One payment for ${session.months} month${session.months === 1 ? "" : "s"}` : "Billed monthly"}
                {payNow ? ", starting today" : ` from ${endDate}`}
              </span>
            </div>
            <span className="font-semibold text-on-surface tabular-nums whitespace-nowrap">{euros(once ?? price)}</span>
          </div>
          {sessions.length > 0 && (
            <div className="border-t border-outline-variant bg-surface-container-low px-md py-sm flex flex-col gap-xs">
              <label className="flex items-center gap-sm cursor-pointer">
                <Toggle on={plan === "until_exams"} label={`Pay once until ${whose} exams`} onChange={(on) => setPlan(on && session ? "until_exams" : "monthly")} />
                {/* On a phone: the saving and the price on one line, what it is underneath. */}
                <span className="flex-1 min-w-0 flex flex-wrap items-center gap-x-sm gap-y-xs">
                  <span className="rounded-md bg-tertiary-container text-on-tertiary-container px-xs text-label-md font-bold tabular-nums whitespace-nowrap">Save {Math.round(PAY_ONCE_DISCOUNT * 100)}%</span>
                  <span className="order-last sm:order-none basis-full sm:basis-auto text-label-md text-on-surface">paying once until {whose} exams</span>
                  {session && <span className="ml-auto text-label-md text-on-surface-variant tabular-nums whitespace-nowrap">{euros(payOnceTotal(session.months, price) / session.months)}/month</span>}
                </span>
              </label>
              {sessions.length > 1 && (
                <label className="flex items-center gap-sm text-label-md text-on-surface-variant pl-[52px]">
                  <span className="whitespace-nowrap">Exams in</span>
                  <select
                    value={sessionId ?? ""}
                    onChange={(e) => setSessionId(e.target.value)}
                    className="rounded-md border border-outline-variant bg-surface-container-lowest px-xs py-px text-on-surface"
                  >
                    {sessions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
        </div>

        {payNow ? (
          <>
            <dl className="flex flex-col gap-sm border-t border-outline-variant pt-md">
              <div className="flex justify-between gap-md">
                <dt className="font-semibold text-on-surface">Total due today</dt>
                <dd className="font-bold text-headline-md text-on-surface tabular-nums">{euros(once ?? price)}</dd>
              </div>
            </dl>
            <p className="text-label-sm text-on-surface-variant">
              {once !== null && session
                ? `${parent ? `${parent.name} has` : "You have"} DiplomaPro until ${session.endsLabel}. It doesn't renew, so there's nothing to cancel.`
                : `Then ${euros(price)} on the same day each month. Cancel any time, and ${parent ? `${parent.name} keeps` : "you keep"} Pro to the end of the month that's paid.`}
            </p>
          </>
        ) : (
          <>
        <dl className="flex flex-col gap-sm border-t border-outline-variant pt-md">
          <div className="flex justify-between gap-md text-body-md">
            <dt className="text-on-surface">Free until {endDate}</dt>
            <dd className="text-on-surface tabular-nums">{euros(0)}</dd>
          </div>
          <div className="flex justify-between gap-md text-body-md">
            <dt className="text-on-surface-variant">On {endDate}</dt>
            <dd className="text-on-surface-variant tabular-nums">{euros(once ?? price)} or less</dd>
          </div>
          <div className="flex justify-between gap-md border-t border-outline-variant pt-sm">
            <dt className="font-semibold text-on-surface">Total due today</dt>
            <dd className="font-bold text-headline-md text-on-surface tabular-nums">{euros(0)}</dd>
          </div>
        </dl>
        <p className="text-label-sm text-on-surface-variant">
          &ldquo;Or less&rdquo;: the price drops for everyone as more students join, and you pay what the counter reaches by {endDate}
          {once !== null ? `, with ${Math.round(PAY_ONCE_DISCOUNT * 100)}% off` : ""}.
        </p>
          </>
        )}
      </section>

      {/* Payment */}
      <section ref={payBox} className="bg-surface-container-lowest p-lg md:p-xl flex flex-col gap-md" aria-label="Payment">
        {!stripePromise ? (
          <p className="text-body-md text-on-surface-variant">Sign-up opens soon.</p>
        ) : !options ? (
          <div className="min-h-[420px] flex items-center justify-center">
            <Spinner size={20} />
          </div>
        ) : (
          <Elements stripe={stripePromise} options={options}>
            <PayForm plan={plan} examSessionId={plan === "until_exams" ? sessionId : null} endDate={endDate} amountCents={amountCents} session={plan === "until_exams" ? session : null} email={email} parent={parent} />
          </Elements>
        )}
      </section>
    </div>
  );
}

function Toggle({ on, label, onChange }: { on: boolean; label: string; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative shrink-0 w-10 h-6 rounded-full transition-colors cursor-pointer ${on ? "bg-primary" : "bg-outline-variant"}`}
    >
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-4" : ""}`} />
    </button>
  );
}

function PayForm({
  plan,
  examSessionId,
  endDate,
  amountCents,
  session,
  email,
  parent,
}: {
  plan: SignupPlan;
  examSessionId: string | null;
  endDate: string | null;
  /** What's due today when `endDate` is null; the server refuses any other amount. */
  amountCents: number;
  session: ExamOption | null;
  email: string | null;
  parent?: ParentPayer;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  /** A parent's card is saved: they stay on this page and see that it worked. */
  const [parentDone, setParentDone] = useState(false);
  /** Paid with something that takes days to arrive (a bank debit): Pro switches on when it does. */
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wallets, setWallets] = useState(false);
  /** Stripe's card form takes a few seconds on a slow connection: say so until it's there, or say it failed. */
  const [form, setForm] = useState<"loading" | "ready" | "failed">("loading");
  /** The method picked in the list (card, paypal, klarna, …), for the button label. */
  const [method, setMethod] = useState("card");

  /** Server SetupIntent → confirm with Stripe → record. Shared by the button and the wallets. */
  async function confirm(): Promise<string | null> {
    if (!stripe || !elements) return "Still loading. Try again in a second.";
    if (endDate === null) return pay();
    const res = parent ? await startParentSetupAction({ token: parent.token, plan, examSessionId }) : await startSetupAction({ plan, examSessionId });
    if (!res.ok) return res.error;
    const { error: err, setupIntent } = await stripe.confirmSetup({
      elements,
      clientSecret: res.clientSecret,
      // PayPal and some bank checks leave the page and come back here (/pro records it).
      // (A parent's link page records it the same way.)
      confirmParams: { return_url: parent ? `${window.location.origin}/pro/pay/${parent.token}` : `${window.location.origin}/pro` },
      redirect: "if_required",
    });
    if (err) return err.message ?? "That didn't work. Try another card.";
    if (setupIntent?.status !== "succeeded") return "Your bank didn't confirm it. Try again or use another card.";
    if (parent) {
      const r = await finishParentSetupAction(parent.token, setupIntent.id);
      // The webhook records it too, so a failed call here still ends well.
      if (!r.ok) console.warn("parent sign-up not recorded yet; the webhook will");
      setParentDone(true);
      return null;
    }
    setDone(true);
    await finishSetupAction(setupIntent.id);
    // Full load: the menu, Bro and the welcome step all need the new Pro status.
    window.location.assign("/pro/welcome");
    return null;
  }

  /** Paying today: server PaymentIntent → confirm with Stripe → switch Pro on. */
  async function pay(): Promise<string | null> {
    if (!stripe || !elements) return "Still loading. Try again in a second.";
    const res = parent ? await startParentPaymentAction({ token: parent.token, plan, examSessionId, amountCents }) : await startPaymentAction({ plan, examSessionId, amountCents });
    if (!res.ok) return res.error;
    const { error: err, paymentIntent } = await stripe.confirmPayment({
      elements,
      clientSecret: res.clientSecret,
      confirmParams: { return_url: parent ? `${window.location.origin}/pro/pay/${parent.token}` : `${window.location.origin}/pro` },
      redirect: "if_required",
    });
    if (err) return `${err.message ?? "That didn't work."} Nothing was charged.`;
    if (paymentIntent?.status === "processing") {
      setProcessing(true);
      return null;
    }
    if (paymentIntent?.status !== "succeeded") return "Your bank didn't confirm it, and nothing was charged. Try again or use another card.";
    if (!parent) setDone(true);
    // The webhook does this too, so a failed call here still ends well.
    const r = await (parent ? finishParentPaymentAction(parent.token, paymentIntent.id) : finishPaymentAction(paymentIntent.id)).catch(() => ({ ok: false }));
    if (!r.ok) console.warn("payment not recorded yet; the webhook will");
    if (parent) setParentDone(true);
    // Full load: the menu, Bro and the welcome step all need the new Pro status.
    else window.location.assign(`/pro/welcome?paid=${paymentIntent.id}`);
    return null;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!elements || busy) return;
    setBusy(true);
    setError(null);
    const { error: invalid } = await elements.submit();
    const msg = invalid ? null : await confirm();
    if (msg) setError(msg);
    setBusy(false);
  }

  async function onWallet(event: StripeExpressCheckoutElementConfirmEvent) {
    setError(null);
    const msg = await confirm();
    if (msg) {
      event.paymentFailed({ reason: "fail" });
      setError(msg);
    }
  }

  if (parentDone && parent) return <ParentDone name={parent.name} endDate={endDate} />;

  if (processing) return <PaymentOnItsWay name={parent?.name} />;

  if (done) {
    return (
      <p role="status" className="inline-flex items-center gap-sm rounded-xl bg-secondary-container text-on-secondary-container px-lg py-md font-semibold">
        <Spinner size={16} /> {endDate === null ? "Paid, thank you." : "Saved."} Switching on DiplomaPro…
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-md">
      <ExpressCheckoutElement
        onConfirm={onWallet}
        onReady={(e) => setWallets(!!e.availablePaymentMethods && Object.values(e.availablePaymentMethods).some(Boolean))}
        options={{
          buttonHeight: 44,
          buttonType: { googlePay: "plain", applePay: "plain", paypal: "paypal" },
          // Google Pay and PayPal side by side on top, then Apple Pay, Link and the rest.
          // Google Pay (and PayPal, where Stripe offers it as a button) first, then Apple Pay and Link.
          paymentMethodOrder: ["google_pay", "paypal", "apple_pay", "link"],
          // Google Pay shows in Chrome even before a card is saved in it; the others where available.
          paymentMethods: { googlePay: "always", amazonPay: "never", klarna: "never" },
          layout: { maxColumns: 2, overflow: "never" },
        }}
      />
      {wallets && (
        <div className="flex items-center gap-sm" role="separator">
          <div className="flex-1 h-px bg-outline-variant" />
          <span className="text-label-md text-on-surface-variant">OR</span>
          <div className="flex-1 h-px bg-outline-variant" />
        </div>
      )}
      {email && (
        <div className="flex flex-col gap-xs">
          <h3 className="font-semibold text-on-surface">Contact information</h3>
          <p className="rounded-[10px] border border-outline-variant bg-surface-container-low px-md py-sm flex justify-between gap-md text-body-md">
            <span className="text-on-surface-variant">Email</span>
            <span className="text-on-surface truncate">{email}</span>
          </p>
        </div>
      )}
      <h3 className="font-semibold text-on-surface">Payment method</h3>
      {form === "loading" && (
        <p role="status" className="rounded-[10px] border border-outline-variant bg-surface-container-low min-h-[180px] flex items-center justify-center gap-sm text-body-md text-on-surface-variant">
          <Spinner size={18} /> Loading the secure payment form…
        </p>
      )}
      {form === "failed" && (
        <p role="alert" className="rounded-[10px] border border-outline-variant bg-surface-container-low p-md text-body-md text-on-surface">
          The payment form didn&apos;t load. Reload the page, and if it still doesn&apos;t, an ad blocker or the school&apos;s network may be blocking Stripe.
        </p>
      )}
      <PaymentElement
        onReady={() => setForm("ready")}
        onLoadError={() => setForm("failed")}
        onChange={(e) => setMethod(e.value.type)}
        options={{
          layout: { type: "accordion", defaultCollapsed: false, radios: "always", spacedAccordionItems: true },
          // Card, then PayPal, then everything else Stripe offers. (Google Pay and Apple Pay are the buttons above.)
          paymentMethodOrder: ["card", "paypal"],
          wallets: { applePay: "never", googlePay: "never" },
        }}
      />

      {endDate === null ? (
        <p className="text-label-md text-on-surface-variant text-center">
          {plan === "until_exams" && session
            ? `You pay ${euros(amountCents / 100)} once, today, for ${parent ? `${parent.name}'s ` : ""}DiplomaPro until ${session.endsLabel}.`
            : `You pay ${euros(amountCents / 100)} today, then the same each month until ${parent ? "it's cancelled" : "you cancel"}.`}{" "}
          DiplomaPro starts right away, at your request. You can change your mind within 14 days (
          <a href="/legal/terms-of-service#diplomapro" target="_blank" rel="noopener" className="text-primary hover:underline">
            terms, section 8.6
          </a>
          ).
        </p>
      ) : (
      <p className="text-label-md text-on-surface-variant text-center">
        {plan === "until_exams" && session
          ? `Nothing is charged today. On ${endDate} you're charged once for ${session.months} months of ${parent ? `${parent.name}'s ` : ""}Pro (until ${session.endsLabel}), 20% off the final launch price.`
          : `Nothing is charged today. On ${endDate} you're charged the final launch price${parent ? ` for ${parent.name}'s Pro` : ""}, then the same each month until ${parent ? "it's cancelled" : "you cancel"}.`}{" "}
        Cancel before {endDate} and you pay nothing.
      </p>
      )}

      {error && (
        <p role="alert" className="text-label-md text-error">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={!stripe || busy || form !== "ready"}
        className="inline-flex items-center justify-center gap-sm rounded-full bg-primary text-on-primary py-md text-body-lg font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer"
      >
        {busy && <Spinner size={16} />}
        {busy ? (endDate === null ? "Paying…" : "Saving…") : buttonLabel(method, endDate, amountCents)}
      </button>
      <p className="text-label-sm text-on-surface-variant inline-flex items-center justify-center gap-xs">
        <Lock size={12} aria-hidden="true" /> Secured by Stripe. Payment details never touch DiplomaHub.
      </p>
    </form>
  );
}

/** A payment that takes a few days to arrive. */
export function PaymentOnItsWay({ name }: { name?: string }) {
  return (
    <div role="status" className="rounded-lg bg-secondary-container text-on-secondary-container p-lg flex flex-col gap-sm">
      <p className="font-semibold tracking-[-0.02em] text-headline-md">Your payment is on its way</p>
      <p className="text-body-md">
        This way of paying can take a few days. {name ? `${name}'s DiplomaPro` : "DiplomaPro"}{" "}
        switches on by itself the moment it arrives. Please don&apos;t pay again.
      </p>
    </div>
  );
}

/** `endDate` null: they paid today rather than saving a card. */
export function ParentDone({ name, endDate }: { name: string; endDate: string | null }) {
  return (
    <div role="status" className="rounded-lg bg-secondary-container text-on-secondary-container p-lg flex flex-col gap-sm">
      <p className="font-semibold tracking-[-0.02em] text-headline-md">Thank you. {name} has DiplomaPro now.</p>
      <p className="text-body-md">
        {endDate === null ? "The payment went through. " : `Nothing is charged until ${endDate}, and nothing at all if it's cancelled before then. `}
        {name} can cancel any time from their account (DiplomaPro → Your plan).
      </p>
    </div>
  );
}

/** Methods that leave the page say where they go next; cards and Link start the trial right here. */
const LEAVES_PAGE: Record<string, string> = { paypal: "PayPal", klarna: "Klarna", bancontact: "Bancontact", satispay: "Satispay", ideal: "iDEAL", eps: "EPS", revolut_pay: "Revolut Pay", amazon_pay: "Amazon Pay" };

function buttonLabel(method: string, endDate: string | null, amountCents: number): string {
  // After the campaign the button itself says it costs money, and how much (§ 312j BGB).
  if (method === "card" || method === "link") return endDate === null ? `Pay ${euros(amountCents / 100)} now` : `Start free until ${endDate}`;
  const name = LEAVES_PAGE[method] ?? method.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return endDate === null ? `Pay ${euros(amountCents / 100)} with ${name}` : `Continue with ${name}`;
}
