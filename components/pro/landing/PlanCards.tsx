import { Check } from "lucide-react";
import { PAY_ONCE_DISCOUNT, euros, payOnceTotal } from "@/lib/campaign";
import { ProCta, joinHref } from "./ProCta";

// The two plans side by side on /pro, each with its own button straight into
// the checkout with that plan picked. "Until your exams" is the highlighted
// one: one payment, 20% off, nothing to remember after.

export type PlanSession = { label: string; months: number; endsLabel: string };

type Props = {
  /** Monthly launch price the counter has reached (it can only go down). */
  price: number;
  /** The session the until-exams price is worked out for: the student's own, or the next one. */
  session: PlanSession | null;
  endDate: string;
  checkoutOpen: boolean;
  signedIn: boolean;
};

export function PlanCards({ price, session, endDate, checkoutOpen, signedIn }: Props) {
  const total = session ? payOnceTotal(session.months, price) : null;
  const perMonth = session && total !== null ? total / session.months : null;
  const saved = session && total !== null ? session.months * price - total : null;
  const off = `${Math.round(PAY_ONCE_DISCOUNT * 100)}%`;
  const free = checkoutOpen ? `Free until ${endDate}, then` : "After the free trial,";

  return (
    <div className="grid gap-lg md:grid-cols-2 items-stretch">
      {/* Monthly */}
      <article className="rounded-xl bg-surface-container-lowest border border-outline-variant p-lg md:p-xl flex flex-col gap-lg" aria-labelledby="plan-monthly">
        <div className="flex flex-col gap-xs">
          <h3 id="plan-monthly" className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">
            Monthly
          </h3>
          <p className="text-body-md text-on-surface-variant">Flexible. Stop whenever you like.</p>
        </div>
        <div className="flex flex-col gap-xs">
          <p className="flex items-baseline gap-xs">
            <span className="font-semibold tracking-[-0.02em] text-display-lg text-on-surface tabular-nums leading-none">{euros(price)}</span>
            <span className="text-body-lg text-on-surface-variant">/ month</span>
          </p>
          <p className="text-label-md text-on-surface-variant">{free} billed monthly. The launch price can still drop.</p>
        </div>
        <ul className="flex flex-col gap-sm flex-1">
          <Point>Everything in DiplomaPro</Point>
          <Point>Cancel any time from your plan page</Point>
          <Point>Same price every month after {endDate}</Point>
        </ul>
        <ProCta href={checkoutOpen ? joinHref(signedIn, "monthly") : "#join"} label={checkoutOpen ? "Start free, pay monthly" : "Join the list"} secondary className="w-full" />
      </article>

      {/* Until your exams */}
      <article
        className="relative rounded-xl border-2 border-primary bg-primary/5 p-lg md:p-xl flex flex-col gap-lg shadow-primary/10"
        aria-labelledby="plan-exams"
      >
        <span className="absolute -top-3.5 left-lg rounded-full bg-primary text-on-primary px-md py-xs text-label-sm font-bold">
          Best value · save {off}
        </span>
        <div className="flex flex-col gap-xs">
          <h3 id="plan-exams" className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">
            Until your exams
          </h3>
          <p className="text-body-md text-on-surface-variant">One payment that takes you all the way to your last paper.</p>
        </div>
        {session && total !== null && perMonth !== null ? (
          <div className="flex flex-col gap-xs">
            <p className="flex items-baseline gap-xs flex-wrap">
              <span className="font-semibold tracking-[-0.02em] text-display-lg text-on-surface tabular-nums leading-none">{euros(total)}</span>
              <span className="text-body-lg text-on-surface-variant">once</span>
            </p>
            <p className="text-label-md text-on-surface-variant">
              {session.months} months for {session.label}, about <strong className="text-on-surface">{euros(perMonth)} a month</strong>. {free} paid once.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-xs">
            <p className="font-semibold tracking-[-0.02em] text-display-lg text-on-surface leading-none">{off} off</p>
            <p className="text-label-md text-on-surface-variant">Every month up to your exams in one payment.</p>
          </div>
        )}
        <ul className="flex flex-col gap-sm flex-1">
          <Point>Everything in DiplomaPro</Point>
          {saved !== null && saved > 0 && (
            <Point>
              <strong className="text-on-surface">{euros(saved)} less</strong> than paying monthly
            </Point>
          )}
          <Point>{session ? `Pro until ${session.endsLabel}, after your exams` : "Pro until your exams are over"}</Point>
          <Point>No renewals, nothing to cancel</Point>
        </ul>
        <ProCta href={checkoutOpen ? joinHref(signedIn, "until_exams") : "#join"} label={checkoutOpen ? "Start free, pay once" : "Join the list"} className="w-full" />
      </article>
    </div>
  );
}

function Point({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex items-start gap-sm text-body-md text-on-surface-variant">
      <span className="shrink-0 mt-0.5 w-5 h-5 rounded-full bg-primary-fixed text-on-primary-fixed flex items-center justify-center" aria-hidden="true">
        <Check size={13} strokeWidth={3} />
      </span>
      <span>{children}</span>
    </li>
  );
}
