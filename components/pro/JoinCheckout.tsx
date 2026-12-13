"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { type StripeElementsOptionsMode, type StripeExpressCheckoutElementConfirmEvent } from "@stripe/stripe-js";
import { STRIPE_FONTS, stripePromise, useThemeAppearance } from "@/components/pro/stripe-theme";
import { Elements, ExpressCheckoutElement, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { Lock } from "lucide-react";
import { finishSetupAction, startSetupAction } from "@/app/pro/checkout-actions";
import { finishParentSetupAction, startParentSetupAction } from "@/app/pro/pay/actions";
import { PAY_ONCE_DISCOUNT, euros, payOnceTotal, type SignupPlan } from "@/lib/campaign";
import { Spinner } from "@/components/spinner";

// /pro/join: pick a plan, add a card or wallet, start free. Stripe's Payment
// Element and Express Checkout (Google Pay, Apple Pay, PayPal, Link) are drawn
// with DiplomaHub's own theme colours, so the form is part of the page, and
// follow the theme when it changes. Nothing is charged here: the SetupIntent
// saves the method for the automatic charge when the campaign ends.
//
// With `parent`, the same form is on /pro/pay/[token]: a parent pays for the
// student named in the signed link, without an account of their own.


export type ExamOption = { id: string; label: string; months: number; endsLabel: string };

type Props = {
  /** The monthly launch price the counter is at now (it can only go down). */
  price: number;
  endDate: string;
  /** Sessions still ahead at the campaign's end, soonest first. */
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

  const options = useMemo<StripeElementsOptionsMode | null>(
    () =>
      appearance && {
        mode: "setup",
        currency: "eur",
        appearance,
        fonts: STRIPE_FONTS,
      },
    [appearance],
  );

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
                {once !== null && session ? `One payment for ${session.months} months` : "Billed monthly"} from {endDate}
              </span>
            </div>
            <span className="font-semibold text-on-surface tabular-nums whitespace-nowrap">{euros(once ?? price)}</span>
          </div>
          {sessions.length > 0 && (
            <div className="border-t border-outline-variant bg-surface-container-low px-md py-sm flex flex-col gap-xs">
              <label className="flex items-center gap-sm cursor-pointer">
                <Toggle on={plan === "until_exams"} label={`Pay once until ${whose} exams`} onChange={(on) => setPlan(on && session ? "until_exams" : "monthly")} />
                <span className="rounded-md bg-tertiary-container text-on-tertiary-container px-xs text-label-md font-bold tabular-nums">Save {Math.round(PAY_ONCE_DISCOUNT * 100)}%</span>
                <span className="flex-1 text-label-md text-on-surface">paying once until {whose} exams</span>
                {session && <span className="text-label-md text-on-surface-variant tabular-nums whitespace-nowrap">{euros(payOnceTotal(session.months, price) / session.months)}/month</span>}
              </label>
              {sessions.length > 1 && (
                <label className="flex items-center gap-sm text-label-md text-on-surface-variant pl-[52px]">
                  Exams in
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
            <PayForm plan={plan} examSessionId={plan === "until_exams" ? sessionId : null} endDate={endDate} session={plan === "until_exams" ? session : null} email={email} parent={parent} />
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
  session,
  email,
  parent,
}: {
  plan: SignupPlan;
  examSessionId: string | null;
  endDate: string;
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
  const [error, setError] = useState<string | null>(null);
  const [wallets, setWallets] = useState(false);
  /** The method picked in the list (card, paypal, klarna, …), for the button label. */
  const [method, setMethod] = useState("card");

  /** Server SetupIntent → confirm with Stripe → record. Shared by the button and the wallets. */
  async function confirm(): Promise<string | null> {
    if (!stripe || !elements) return "Still loading. Try again in a second.";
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

  if (done) {
    return (
      <p role="status" className="inline-flex items-center gap-sm rounded-xl bg-secondary-container text-on-secondary-container px-lg py-md font-semibold">
        <Spinner size={16} /> Saved. Switching on DiplomaPro…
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
      <PaymentElement
        onChange={(e) => setMethod(e.value.type)}
        options={{
          layout: { type: "accordion", defaultCollapsed: false, radios: "always", spacedAccordionItems: true },
          // Card, then PayPal, then everything else Stripe offers. (Google Pay and Apple Pay are the buttons above.)
          paymentMethodOrder: ["card", "paypal"],
          wallets: { applePay: "never", googlePay: "never" },
        }}
      />

      <p className="text-label-md text-on-surface-variant text-center">
        {plan === "until_exams" && session
          ? `Nothing is charged today. On ${endDate} you're charged once for ${session.months} months of ${parent ? `${parent.name}'s ` : ""}Pro (until ${session.endsLabel}), 20% off the final launch price.`
          : `Nothing is charged today. On ${endDate} you're charged the final launch price${parent ? ` for ${parent.name}'s Pro` : ""}, then the same each month until ${parent ? "it's cancelled" : "you cancel"}.`}{" "}
        Cancel before {endDate} and you pay nothing.
      </p>

      {error && (
        <p role="alert" className="text-label-md text-error">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={!stripe || busy}
        className="inline-flex items-center justify-center gap-sm rounded-full bg-primary text-on-primary py-md text-body-lg font-bold hover:opacity-90 disabled:opacity-60 cursor-pointer"
      >
        {busy && <Spinner size={16} />}
        {busy ? "Saving…" : buttonLabel(method, endDate)}
      </button>
      <p className="text-label-sm text-on-surface-variant inline-flex items-center justify-center gap-xs">
        <Lock size={12} aria-hidden="true" /> Secured by Stripe. Payment details never touch DiplomaHub.
      </p>
    </form>
  );
}

export function ParentDone({ name, endDate }: { name: string; endDate: string }) {
  return (
    <div role="status" className="rounded-lg bg-secondary-container text-on-secondary-container p-lg flex flex-col gap-sm">
      <p className="font-semibold tracking-[-0.02em] text-headline-md">Thank you. {name} has DiplomaPro now.</p>
      <p className="text-body-md">
        Nothing is charged until {endDate}, and nothing at all if it&apos;s cancelled before then. {name} can cancel any time from their account (DiplomaPro → Your plan).
      </p>
    </div>
  );
}

/** Methods that leave the page say where they go next; cards and Link start the trial right here. */
const LEAVES_PAGE: Record<string, string> = { paypal: "PayPal", klarna: "Klarna", bancontact: "Bancontact", satispay: "Satispay", ideal: "iDEAL", eps: "EPS", revolut_pay: "Revolut Pay", amazon_pay: "Amazon Pay" };

function buttonLabel(method: string, endDate: string): string {
  if (method === "card" || method === "link") return `Start free until ${endDate}`;
  const name = LEAVES_PAGE[method] ?? method.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return `Continue with ${name}`;
}
