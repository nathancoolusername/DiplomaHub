"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Send } from "lucide-react";
import { PAY_ONCE_DISCOUNT, euros, payOnceTotal, type ExamOption, type SignupPlan } from "@/lib/campaign";
import { trackPro } from "@/lib/pro-events";
import { AskParentButton } from "@/components/pro/AskParentButton";
import { ProCta, joinHref } from "./ProCta";

// The two plans on /pro. First "When are your exams?", which sets the
// until-your-exams price; then the plans, each with one button straight into
// the checkout with that plan and session picked, and "Ask a parent to pay"
// under it. The order and the highlight never change with the session
// (decided 2026-12-21: moving cards around is confusing).

type Props = {
  /** Monthly price: the launch price the counter has reached (it can only go down), or the normal one. */
  price: number;
  /** Every session still ahead, soonest first. */
  sessions: ExamOption[];
  /** The one picked to start with: the student's own, or the next one. */
  mySessionId: string | null;
  /** Free until then; null after the campaign, when joining means paying today. */
  endDate: string | null;
  checkoutOpen: boolean;
  signedIn: boolean;
  /** The student's "pay for me" link, when they're signed in. */
  payUrl?: string | null;
  myp?: boolean;
  /** Back from signing up through "Ask a parent to pay": the plan they'd picked. */
  ask?: SignupPlan | null;
};

const parentLink = "inline-flex items-center justify-center gap-xs w-full min-h-11 rounded-lg text-body-md font-semibold text-primary hover:underline cursor-pointer";

export function PlanCards({ price, sessions, mySessionId, endDate, checkoutOpen, signedIn, payUrl = null, myp = false, ask = null }: Props) {
  const [sessionId, setSessionId] = useState<string | null>(mySessionId ?? sessions[0]?.id ?? null);
  const session = sessions.find((s) => s.id === sessionId) ?? sessions[0] ?? null;
  const root = useRef<HTMLDivElement>(null);

  // Counted once per visit, when the plans are really on screen.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        trackPro("plans_view", null, true);
        io.disconnect();
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // They came back to send the link: show them the button.
  const asking = !!ask && !!payUrl;
  useEffect(() => {
    if (asking) root.current?.scrollIntoView({ block: "start" });
  }, [asking]);

  const total = session ? payOnceTotal(session.months, price) : null;
  const saved = session && total !== null ? session.months * price - total : null;
  const off = `${Math.round(PAY_ONCE_DISCOUNT * 100)}%`;
  const when = !checkoutOpen ? "After the free trial" : endDate ? `Free until ${endDate}` : null;
  const detail = (plan: SignupPlan) => (plan === "until_exams" && session ? `until_exams ${session.label}` : plan);

  const parent = (plan: SignupPlan, className: string, label?: string) => {
    if (!checkoutOpen) return null;
    if (payUrl)
      return (
        <AskParentButton
          payUrl={payUrl}
          endDate={endDate}
          price={euros(price)}
          myp={myp}
          label={label}
          className={className}
          choice={plan === "until_exams" && session && total !== null ? { plan, sessionId: session.id, sessionLabel: session.label, total: euros(total) } : { plan: "monthly" }}
        />
      );
    if (signedIn) return null;
    // Their link needs an account. Sign up, then straight back here to send it.
    const back = new URLSearchParams({ ask: plan, ...(plan === "until_exams" && session ? { session: session.id } : {}) });
    return (
      <Link href={`/signup?next=${encodeURIComponent(`/pro?${back}`)}`} onClick={() => trackPro("parent_click", detail(plan))} className={className}>
        <Send size={16} aria-hidden="true" /> Ask a parent to pay
      </Link>
    );
  };

  return (
    <div ref={root} className="scroll-mt-24 flex flex-col gap-lg">
      {asking && (
        <div className="rounded-xl border border-primary bg-primary/10 p-lg flex flex-col sm:flex-row sm:items-center gap-md" role="status">
          <p className="flex-1 text-body-lg text-on-surface">
            <strong>Your link is ready.</strong> Send it to a parent: they see what Pro does and pay on that page, without an account.
          </p>
          {parent(ask, "inline-flex items-center justify-center gap-xs whitespace-nowrap rounded-lg bg-primary text-on-primary px-lg py-2.5 font-semibold cursor-pointer", "Send the link")}
        </div>
      )}

      {sessions.length > 1 && (
        <fieldset className="flex flex-col items-center gap-sm">
          <legend className="mx-auto mb-sm text-body-lg font-semibold text-on-surface">When are your exams?</legend>
          <div className="grid grid-cols-2 sm:flex gap-xs w-full sm:w-auto rounded-xl bg-surface-container p-xs">
            {sessions.map((s) => (
              <label
                key={s.id}
                className="cursor-pointer rounded-lg px-md min-h-11 flex items-center justify-center text-body-md font-semibold whitespace-nowrap text-on-surface-variant transition-colors hover:text-on-surface has-checked:bg-primary has-checked:text-on-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
              >
                <input type="radio" name="exam-session" value={s.id} checked={s.id === session?.id} onChange={() => setSessionId(s.id)} className="sr-only" />
                {s.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="grid gap-lg md:grid-cols-2 items-stretch pt-sm">
        {/* Until your exams: first, also on a phone. */}
        <article className="relative rounded-xl border-2 border-primary bg-primary/5 p-lg md:p-xl flex flex-col gap-lg" aria-labelledby="plan-exams">
          <span className="absolute -top-3.5 left-lg rounded-full bg-primary text-on-primary px-md py-xs text-label-sm font-bold">Best value · save {off}</span>
          <h3 id="plan-exams" className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">
            Until your exams
          </h3>
          {session && total !== null ? (
            <div className="flex flex-col gap-xs" aria-live="polite">
              <p className="flex items-baseline gap-xs flex-wrap">
                <span className="font-semibold tracking-[-0.02em] text-display-lg text-on-surface tabular-nums leading-none">{euros(total)}</span>
                <span className="text-body-lg text-on-surface-variant">once</span>
              </p>
              <p className="text-body-md text-on-surface-variant">
                {when ? `${when}, then paid once. ` : ""}
                <strong className="text-on-surface">{euros(total / session.months)} a month</strong> for {session.months} {session.months === 1 ? "month" : "months"}.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-xs">
              <p className="font-semibold tracking-[-0.02em] text-display-lg text-on-surface leading-none">{off} off</p>
              <p className="text-body-md text-on-surface-variant">Every month up to your exams in one payment.</p>
            </div>
          )}
          <ul className="flex flex-col gap-sm flex-1">
            {saved !== null && saved > 0 && (
              <Point>
                <strong className="text-on-surface">{euros(saved)} less</strong> than paying monthly
              </Point>
            )}
            <Point>{session ? `Pro until ${session.endsLabel}, after your last exam` : "Pro until your exams are over"}</Point>
            <Point>Never renews, nothing to cancel</Point>
          </ul>
          <div className="flex flex-col gap-xs">
            <ProCta
              href={checkoutOpen ? joinHref(signedIn, "until_exams", session?.id) : "#join"}
              label={!checkoutOpen ? "Join the list" : endDate ? "Start free, pay once" : session ? `Get Pro until ${session.label}` : "Get Pro until my exams"}
              onClick={() => trackPro("plan_click", detail("until_exams"))}
              className="w-full"
            />
            {parent("until_exams", parentLink)}
          </div>
        </article>

        {/* Monthly */}
        <article className="rounded-xl bg-surface-container-lowest border border-outline-variant p-lg md:p-xl flex flex-col gap-lg" aria-labelledby="plan-monthly">
          <h3 id="plan-monthly" className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">
            Monthly
          </h3>
          <div className="flex flex-col gap-xs">
            <p className="flex items-baseline gap-xs">
              <span className="font-semibold tracking-[-0.02em] text-display-lg text-on-surface tabular-nums leading-none">{euros(price)}</span>
              <span className="text-body-lg text-on-surface-variant">a month</span>
            </p>
            <p className="text-body-md text-on-surface-variant">{when ? `${when}, then billed monthly.${endDate ? " The launch price can still drop." : ""}` : "First payment today."}</p>
          </div>
          <ul className="flex flex-col gap-sm flex-1">
            <Point>Everything in DiplomaPro</Point>
            <Point>Cancel any time, in two clicks</Point>
            <Point>{endDate ? `Same price every month after ${endDate}` : "Full limits from the first minute"}</Point>
          </ul>
          <div className="flex flex-col gap-xs">
            <ProCta
              href={checkoutOpen ? joinHref(signedIn, "monthly") : "#join"}
              label={!checkoutOpen ? "Join the list" : endDate ? "Start free, pay monthly" : "Get Pro monthly"}
              onClick={() => trackPro("plan_click", "monthly")}
              secondary
              className="w-full"
            />
            {parent("monthly", parentLink)}
          </div>
        </article>
      </div>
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
