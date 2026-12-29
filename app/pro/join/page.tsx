import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Check, Users } from "lucide-react";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getProStatus } from "@/lib/data";
import { getCampaignJoined } from "@/lib/data/supabase/campaign";
import { hasSignedUp } from "@/lib/stripe/signup";
import { type SignupPlan, LIST_PRICE, TIERS, campaignEndLabel, currentTier, euros, examOptions, freeUntilLabel, joinPrice, nextTier, showJoined } from "@/lib/campaign";
import { BRO_PER_MONTH, BRO_VOICE_MINUTES, DAILY_CAPS, ORAL_CAPS, PRO_COMING_SOON, PRO_ORALS_PER_MONTH, PRO_PHOTO_MARKS_PER_MONTH, PRO_TYPED_MARKS_PER_MONTH, REVIEW_CAPS } from "@/lib/plans";
import { JoinCheckout } from "@/components/pro/JoinCheckout";
import { joinHref } from "@/components/pro/landing/ProCta";
import { ParentPitch } from "@/components/pro/ParentPitch";
import { parentPayUrl } from "@/lib/stripe/parent-link";
import { getExamSessions, getViewer } from "@/lib/data/supabase/viewer";
import { getCurrentUser, getCurrentUserProfile } from "@/app/lib/get-current-user";
import { MypParentGate } from "@/components/pro/MypParentGate";
import { cookies } from "next/headers";
import { AmbassadorCodeBox } from "@/components/pro/AmbassadorCodeBox";
import { INVITE_COOKIE } from "@/lib/review/free";
import { ambassadorForCode, hasAmbassador, parseAmbassadorCode } from "@/lib/ambassadors";

export const metadata: Metadata = {
  title: "Join DiplomaPro",
  robots: { index: false },
};

// The checkout: what they get and when they pay on the left, Stripe's card
// form on the right. Signed-out visitors sign up (or log in) first and come back here.

const INCLUDED = [
  `${PRO_ORALS_PER_MONTH} mock orals a month, Language A or B: an examiner who listens, asks questions and marks you`,
  "DiplomaBro on every page: hints on the question in front of you, sets built for you, your weeks planned",
  "IA, EE and TOK drafts marked against the official IB criteria",
  `Practice essays and written answers marked by Bro, ${PRO_TYPED_MARKS_PER_MONTH} sets a month`,
  `Practice you did on paper, marked from a photo, ${PRO_PHOTO_MARKS_PER_MONTH} sets a month`,
  `Bro out loud, on any page, ${BRO_VOICE_MINUTES} minutes a month`,
  "A brief that knows your week, and Bro remembers how you study",
  "The Midnight theme and backgrounds",
];

export default async function JoinProPage({ searchParams }: { searchParams: Promise<{ plan?: string; session?: string; payment?: string }> }) {
  const { plan: planParam, session: sessionParam, payment } = await searchParams;
  // From a plan card on /pro: open with that plan picked.
  const initialPlan: SignupPlan | undefined = planParam === "until_exams" || planParam === "monthly" ? planParam : undefined;
  const uid = await getCurrentUserId();
  if (!uid) redirect(joinHref(false, initialPlan, sessionParam));
  if (PRO_COMING_SOON) redirect("/pro");
  const [status, signedUp, joined, allSessions, viewer, user, payUrl, profile] = await Promise.all([
    getProStatus().catch(() => null),
    hasSignedUp(uid).catch(() => false),
    getCampaignJoined().catch(() => 0),
    getExamSessions().catch(() => []),
    getViewer().catch(() => null),
    getCurrentUser(),
    parentPayUrl(uid).catch(() => null),
    getCurrentUserProfile().catch(() => null),
  ]);
  // MYP students: a parent pays, so they're asked first (MypParentGate).
  const isMyp = profile?.ib_year === "MYP";
  // A referral or code trial can still join; paid (or unlimited) Pro can't.
  if ((status?.isPro && status.plan !== "trial") || signedUp) redirect("/pro");

  // Null after the launch campaign: they pay the normal price, today.
  const endDate = freeUntilLabel();
  const price = joinPrice(joined);
  const tier = currentTier(joined);
  const next = nextTier(joined);
  const sorted = [...TIERS].sort((a, b) => a.at - b.at);
  // Sessions an until-your-exams payment can cover (exams after the first payment).
  const sessions = examOptions(allSessions);
  // The one picked on /pro, else their own.
  const mySessionId = sessions.find((x) => x.id === sessionParam)?.id ?? sessions.find((x) => x.id === viewer?.examSessionId)?.id ?? null;

  // Ambassador code: hidden once an ambassador already brought this student in.
  const thanked = await hasAmbassador(uid).catch(() => true);
  const ambCode = parseAmbassadorCode((await cookies()).get(INVITE_COOKIE)?.value);
  const ambassador = !thanked && ambCode ? await ambassadorForCode(ambCode).catch(() => null) : null;

  return (
    <div className="w-full max-w-[1400px] mx-auto px-md md:px-lg xl:px-xl py-xl flex flex-col gap-lg">
      <div className="flex flex-col gap-xs">
        <Link href="/pro" className="self-start inline-flex items-center gap-xs text-label-md font-semibold text-on-surface-variant hover:text-on-surface">
          <ArrowLeft size={14} aria-hidden="true" /> DiplomaPro
        </Link>
        <h1 className="sr-only">Join DiplomaPro</h1>
      </div>

      {payment === "failed" && (
        <p role="alert" className="rounded-lg bg-error-container text-on-error-container px-lg py-md text-body-md">
          That payment didn&apos;t go through, and nothing was charged. Try again, or pick another way to pay.
        </p>
      )}

      {isMyp && payUrl ? (
        <MypParentGate payUrl={payUrl} endDate={endDate} price={euros(price)}>
          <JoinCheckout price={price} endDate={endDate} sessions={sessions} mySessionId={mySessionId} email={user?.email ?? null} initialPlan={initialPlan} />
        </MypParentGate>
      ) : (
        <JoinCheckout price={price} endDate={endDate} sessions={sessions} mySessionId={mySessionId} email={user?.email ?? null} initialPlan={initialPlan} />
      )}
      {!thanked && <AmbassadorCodeBox applied={ambassador && ambassador.userId !== uid ? ambassador.displayName : null} />}
      {payUrl && !isMyp && (
        <a href="#parents" className="self-center text-label-lg font-semibold text-primary hover:underline">
          No card of your own? Ask a parent to pay ↓
        </a>
      )}

      <div className={`grid gap-md ${endDate ? "md:grid-cols-3" : "md:grid-cols-2"}`}>
        {endDate && (
        <section className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md" aria-labelledby="tiers-heading">
          <h2 id="tiers-heading" className="font-semibold text-on-surface">The launch price</h2>
          <ol className="grid grid-cols-2 gap-xs">
            {sorted.map((t) => {
              const isNow = t === tier;
              const reached = joined >= t.at;
              return (
                <li
                  key={t.at}
                  className={`rounded-xl px-sm py-xs flex flex-col ${isNow ? "bg-primary text-on-primary" : reached ? "bg-primary-fixed text-on-primary-fixed" : "bg-surface-container-low text-on-surface"}`}
                >
                  <span className="font-semibold tabular-nums">{euros(t.price)}</span>
                  <span className="text-label-sm opacity-80">{t.at === 0 ? "to start" : `${t.at} students`}</span>
                </li>
              );
            })}
          </ol>
          <p className="text-label-md text-on-surface-variant inline-flex items-start gap-xs">
            <Users size={14} className="shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {showJoined(joined)
                ? `${joined} students have joined. ${next ? `${next.at - joined} more and everyone pays ${euros(next.price)}.` : "The lowest price is unlocked."}`
                : next
                  ? `At ${next.at} students everyone pays ${euros(next.price)}, including you. Bring your friends.`
                  : "The lowest price is unlocked."}
            </span>
          </p>
        </section>
        )}

        <section className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md" aria-labelledby="when-heading">
          <h2 id="when-heading" className="font-semibold text-on-surface">What happens when</h2>
          {endDate ? (
          <ol className="flex flex-col gap-md">
            <Step when="Today" text="DiplomaPro switches on. Nothing is charged." />
            <Step when={campaignEndLabel} text="You're charged the final launch price. If your bank asks you to approve it, you have 3 days." />
            <Step when="After that" text="Monthly: the same price each month, cancel any time. Pay once: nothing more until your exams." />
          </ol>
          ) : (
          <ol className="flex flex-col gap-md">
            <Step when="Today" text="You pay, and DiplomaPro switches on with full limits." />
            <Step when="Each month" text={`Monthly: ${euros(LIST_PRICE)} on the same day. Pay once: nothing more, and it ends after your exams.`} />
            <Step when="Whenever you like" text="Cancel from your plan page in two clicks. You keep Pro to the end of the month you've paid for." />
          </ol>
          )}
        </section>

        <section className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md" aria-labelledby="included-heading">
          <h2 id="included-heading" className="font-semibold text-on-surface">Included</h2>
          <ul className="flex flex-col gap-xs">
            {INCLUDED.map((t) => (
              <li key={t} className="flex items-start gap-sm text-body-md text-on-surface-variant">
                <Check size={16} className="shrink-0 mt-1 text-primary" aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
          <p className="text-label-md text-on-surface-variant">
            {endDate
              ? `Until ${endDate}, limits are lower: ${DAILY_CAPS.bro_message.trial} Bro messages a day, ${REVIEW_CAPS.trial} coursework review and ${ORAL_CAPS.trial.full} full mock oral. Full limits start with your first payment.`
              : `${BRO_PER_MONTH} Bro messages, ${REVIEW_CAPS.pro} coursework reviews and ${PRO_ORALS_PER_MONTH} mock orals a month, from today.`}
          </p>
        </section>
      </div>

      <ParentPitch
        price={euros(price)}
        lowestPrice={euros(Math.min(...TIERS.map((t) => t.price)))}
        endDate={endDate}
        reviewsPerMonth={REVIEW_CAPS.pro}
        checkoutOpen
        payUrl={payUrl}
        myp={isMyp}
      />
    </div>
  );
}

function Step({ when, text }: { when: string; text: string }) {
  return (
    <li className="grid grid-cols-[auto_1fr] gap-md items-start">
      <span className="mt-1.5 w-2.5 h-2.5 rounded-full bg-primary" aria-hidden="true" />
      <div className="flex flex-col">
        <span className="font-semibold text-on-surface">{when}</span>
        <span className="text-body-md text-on-surface-variant">{text}</span>
      </div>
    </li>
  );
}
