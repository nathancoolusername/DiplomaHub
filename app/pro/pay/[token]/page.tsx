import type { Metadata } from "next";
import Link from "next/link";
import { campaignEndLabel, euros, examOptions, freeUntilLabel, joinPrice, payOnceTotal, TIERS, type SignupPlan } from "@/lib/campaign";
import { PRO_COMING_SOON, REVIEW_CAPS } from "@/lib/plans";
import { getCampaignJoined } from "@/lib/data/supabase/campaign";
import { getExamSessions } from "@/lib/data/supabase/viewer";
import { fulfilSetup, hasSignedUp } from "@/lib/stripe/signup";
import { finishJoin } from "@/lib/stripe/join";
import { LINK_DAYS, getPayStudent, readParentToken, studentHasPaidPro } from "@/lib/stripe/parent-link";
import { JoinCheckout, ParentDone, PaymentOnItsWay } from "@/components/pro/JoinCheckout";
import { ParentPitch } from "@/components/pro/ParentPitch";
import { ParentOpened } from "@/components/pro/ParentOpened";

export const metadata: Metadata = {
  title: "Pay for DiplomaPro",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// A parent opens the student's "pay for me" link (lib/stripe/parent-link.ts):
// no account, no sign-in. What it's for, the same checkout as /pro/join for
// that student, and the reasons. Only the student's first name is shown.

export default async function ParentPayPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ setup_intent?: string; payment_intent?: string; plan?: string; session?: string }> }) {
  const { token } = await params;
  const { setup_intent: setupIntent, payment_intent: paymentIntent, plan: planParam, session: sessionParam } = await searchParams;
  const userId = readParentToken(token);
  const student = userId ? await getPayStudent(userId).catch(() => null) : null;

  if (!student) {
    return (
      <Shell>
        <Notice title="This link doesn't work any more">
          Payment links last {LINK_DAYS} days. Ask for a new one, or have a look at{" "}
          <Link href="/pro" className="text-primary font-semibold hover:underline">
            DiplomaPro
          </Link>
          .
        </Notice>
      </Shell>
    );
  }

  // Back from PayPal or a bank check: Stripe adds ?setup_intent=…. Record it (the webhook does too).
  if (setupIntent && /^seti_[A-Za-z0-9]+$/.test(setupIntent)) {
    const r = await fulfilSetup(setupIntent, student.id).catch((e) => {
      console.error("parent pay return", e);
      return null;
    });
    if (r?.ok) {
      return (
        <Shell>
          <ParentDone name={student.firstName} endDate={campaignEndLabel} />
        </Shell>
      );
    }
  }

  // Back from paying today with PayPal or a bank check: ?payment_intent=….
  const paidNow = paymentIntent
    ? await finishJoin(paymentIntent, student.id).catch((e) => {
        console.error("parent join return", e);
        return "processing" as const; // paid or not, the webhook settles it
      })
    : null;
  if (paidNow === "joined" || paidNow === "processing") {
    return <Shell>{paidNow === "joined" ? <ParentDone name={student.firstName} endDate={null} /> : <PaymentOnItsWay name={student.firstName} />}</Shell>;
  }

  const [signedUp, paid] = await Promise.all([hasSignedUp(student.id).catch(() => false), studentHasPaidPro(student.id).catch(() => false)]);
  if (signedUp || paid) {
    return (
      <Shell>
        <Notice title={`${student.firstName} already has DiplomaPro`}>Nothing more to do here. Thank you!</Notice>
      </Shell>
    );
  }
  if (PRO_COMING_SOON) {
    return (
      <Shell>
        <Notice title="DiplomaPro isn't open yet">
          See{" "}
          <Link href="/pro" className="text-primary font-semibold hover:underline">
            DiplomaPro
          </Link>{" "}
          for what&apos;s next.
        </Notice>
      </Shell>
    );
  }

  const [joined, allSessions] = await Promise.all([getCampaignJoined().catch(() => 0), getExamSessions().catch(() => [])]);
  // Null after the launch campaign: the parent pays the normal price, today.
  const endDate = freeUntilLabel();
  const price = joinPrice(joined);
  const sessions = examOptions(allSessions);
  // The plan and session the student picked when they sent the link; the parent can still change both.
  const picked = sessions.find((x) => x.id === sessionParam) ?? null;
  const mySessionId = picked?.id ?? sessions.find((x) => x.id === student.examSessionId)?.id ?? null;
  const initialPlan: SignupPlan | undefined = planParam === "until_exams" && picked ? "until_exams" : planParam === "monthly" ? "monthly" : undefined;
  const cost = endDate
    ? `It's free until ${endDate}, and nothing is charged if it's cancelled before then.`
    : initialPlan === "until_exams" && picked
      ? `It's ${euros(payOnceTotal(picked.months, price))} once, until ${picked.endsLabel}, and it never renews.`
      : `It's ${euros(price)} a month and can be cancelled any time, or one payment until the exams.`;
  const name = student.firstName;

  return (
    <Shell>
      <header className="flex flex-col gap-sm max-w-[75ch]">
        <p className="text-label-md font-bold text-primary">DiplomaHub · DiplomaPro</p>
        <h1 className="font-serif font-bold text-headline-lg text-on-surface">{name} asked if you could pay for DiplomaPro</h1>
        {student.isMyp ? (
          <p className="text-body-lg text-on-surface-variant">
            DiplomaPro is the paid part of DiplomaHub, a study site for IB students. {name} is in the MYP: they get a study partner that gives hints, not answers,
            their weeks planned around tests, and coursework feedback, with a Personal Project review coming. {cost} You don&apos;t need an account.
          </p>
        ) : (
          <p className="text-body-lg text-on-surface-variant">
            DiplomaPro is the paid part of DiplomaHub, a study site for IB Diploma students: an examiner-style review of {name}&apos;s IA, EE and TOK drafts against the
            official IB criteria, and a study partner that gives hints, not answers. {cost} You don&apos;t need an account.
          </p>
        )}
      </header>

      {paidNow === "not_paid" && (
        <p role="alert" className="rounded-lg bg-error-container text-on-error-container px-lg py-md text-body-md">
          That payment didn&apos;t go through, and nothing was charged. Try again, or pick another way to pay.
        </p>
      )}

      <JoinCheckout price={price} endDate={endDate} sessions={sessions} mySessionId={mySessionId} email={null} parent={{ token, name }} initialPlan={initialPlan} />
      <ParentOpened plan={initialPlan ?? null} />

      <ParentPitch
        audience="parent"
        myp={student.isMyp}
        price={euros(price)}
        lowestPrice={euros(Math.min(...TIERS.map((t) => t.price)))}
        endDate={endDate}
        reviewsPerMonth={REVIEW_CAPS.pro}
        checkoutOpen
      />

      <p className="text-label-md text-on-surface-variant max-w-[75ch]">
        The card is used only for {name}&apos;s DiplomaPro. Questions? See our{" "}
        <Link href="/legal/terms-of-service" className="text-primary hover:underline">
          terms
        </Link>{" "}
        and{" "}
        <Link href="/legal/privacy-policy" className="text-primary hover:underline">
          privacy policy
        </Link>
        .
      </p>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="w-full max-w-[1200px] mx-auto px-md md:px-lg py-xl flex flex-col gap-lg">{children}</div>;
}

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-lg md:p-xl flex flex-col gap-sm max-w-[65ch]">
      <h1 className="font-serif font-bold text-headline-md text-on-surface">{title}</h1>
      <p className="text-body-md text-on-surface-variant">{children}</p>
    </section>
  );
}
