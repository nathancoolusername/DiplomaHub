import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AudioLines, BookOpenCheck, Brain, CalendarClock, Camera, ChartNoAxesColumn, Check, FileText, ListChecks, Mic, Minus, MoonStar, ScrollText, WandSparkles } from "lucide-react";
import { DiplomaBroMark } from "@/components/shared/bro/DiplomaBroIcon";
import { WaitlistForm } from "@/components/pro/WaitlistForm";
import { ParentPitch } from "@/components/pro/ParentPitch";
import { parentPayUrl } from "@/lib/stripe/parent-link";
import { CAMPAIGN_ENDS_AT, TIERS, campaignEndLabel, campaignOpen, currentTier, euros, examOptions, freeUntilLabel, joinPrice, monthsUntilExams, payOnceTotal, trialEndsAt } from "@/lib/campaign";
import { describePaymentMethod, fulfilSetup, getSignup, hasSignedUp } from "@/lib/stripe/signup";
import { fulfilPayment } from "@/lib/stripe/charge";
import { finishJoin, paidUntil } from "@/lib/stripe/join";
import { stripe } from "@/lib/stripe/server";
import { PaymentOnItsWay } from "@/components/pro/JoinCheckout";
import { PlanSummary } from "@/components/pro/PlanSummary";
import { ApprovePayment } from "@/components/pro/ApprovePayment";
import { ManagePlan } from "@/components/pro/ManagePlan";
import { getExamSessions, getViewer } from "@/lib/data/supabase/viewer";
import type { PlanSummaryProps } from "@/components/pro/PlanSummary";
import { getUpcomingPro, type UpcomingPro } from "@/lib/data/supabase/pro";
import { BRO_PER_MONTH, DAILY_CAPS, PRO_COMING_SOON, PRO_ORALS_PER_MONTH, PRO_PHOTO_MARKS_PER_MONTH, PRO_TYPED_MARKS_PER_MONTH, BRO_VOICE_MINUTES, REVIEW_CAPS } from "@/lib/plans";
import { REVIEWS_PER_MONTH } from "@/lib/review/labels";
import { getCurrentUserId, getCurrentUserProfile } from "@/app/lib/get-current-user";
import { getBroConversations, getProStatus, onProWaitlist } from "@/lib/data";
import { getBroThisMonth, getTodayUsage } from "@/lib/data/supabase/usage";
import { getOralAllowance, getOrals } from "@/lib/data/supabase/orals";
import { getReviewAllowance, getReviewProjects } from "@/lib/data/supabase/reviews";
import { ProHub } from "@/components/pro/ProHub";
import { SampleReview } from "@/components/pro/SampleReview";
import { canUseFree, freeReviewsOpen, getFreeReviews } from "@/lib/review/free";
import { MyReviewsCard } from "@/components/review/MyReviewsCard";
import { LaunchCounter } from "@/components/pro/LaunchCounter";
import { getCampaignJoined } from "@/lib/data/supabase/campaign";
import { ProCta, joinHref } from "@/components/pro/landing/ProCta";
import { PlanCards } from "@/components/pro/landing/PlanCards";
import { Testimonials } from "@/components/pro/landing/Testimonials";
import { ProFaq } from "@/components/pro/landing/ProFaq";
import { StickyCta } from "@/components/pro/landing/StickyCta";
import { MidnightShowcase } from "@/components/pro/landing/MidnightShowcase";
import { AccuracyProof } from "@/components/pro/landing/AccuracyProof";
import { eyebrow as eyebrowCls, h1, h2, lede, press, wrap } from "@/components/design/kit";
import { PenCircle } from "@/components/home/marked/PenCircle";
import { PhotoDemo, PlanDemo, QuestionDemo, VoiceDemo } from "@/components/pro/landing/BroDemos";
import { HeroPapers } from "@/components/pro/landing/HeroPapers";
import { OralExcerpt } from "@/components/oral/OralExcerpt";
import { OralShowcase } from "@/components/oral/OralShowcase";
import { ReviewExcerpt } from "@/components/design/ReviewExcerpt";

export const metadata: Metadata = {
  title: "DiplomaPro",
  description:
    "Find the marks you're losing before the examiner does: IA, EE and TOK drafts marked against the official IB criteria, mock orals out loud in English, French, Spanish and German, handwritten answers marked from a photo, and Bro to talk to on every page. Start free.",
  alternates: { canonical: "/pro" },
};

// Students with DiplomaPro get the Pro hub (Bro, reviews, limits, plan; the
// menu's "Pro" item). Everyone else gets this page: the form works out the
// sign-in on the client. Everything under "Everything in Pro" is built;
// "Coming next" is planned, not promised dates. Layout (2026-12-21: show, don't
// tell, and prices early): hero with one button and two marked papers (an IA, an oral), mock orals (with an exchange to hear), a real review to tap, photo marking and talking to Bro, quotes
// drifting past, its accuracy, the plans, two Bro demos that loop, Midnight, everything in
// Pro in one line each, Free vs Pro, parents, FAQ, and the button again.

const READY = [
  { Icon: Mic, title: `${PRO_ORALS_PER_MONTH} mock orals a month`, text: "Your Language A or B oral out loud, with questions and marks by criterion." },
  { Icon: FileText, title: "6 coursework reviews a month", text: "Any mix of IA, EE and TOK drafts." },
  { Icon: Camera, title: "Handwritten work, marked", text: `Photograph a practice set you did on paper. ${PRO_PHOTO_MARKS_PER_MONTH} a month.` },
  { Icon: AudioLines, title: "Talk to Bro out loud", text: `On any page, hands free. ${BRO_VOICE_MINUTES} minutes a month.` },
  { Icon: BookOpenCheck, title: "Help on any question", text: "Type it, or send a photo or a PDF. Hints first, answers only if you ask." },
  { Icon: WandSparkles, title: "Bro does it for you", text: "Move a test, change a setting, share a set: ask, and it's done. Undo if you change your mind." },
  { Icon: ChartNoAxesColumn, title: "Your results, talked through", text: "Ask about any review, oral or practice set, and what to fix first." },
  { Icon: ListChecks, title: "Practice built for you", text: "Name a topic, or let Bro pick your weakest." },
  { Icon: CalendarClock, title: "Your weeks, planned", text: "Test dates become sessions on your Hub." },
  { Icon: Brain, title: "Remembers you", text: "Even what you said in an old chat. You can edit or delete its notes." },
  { Icon: ScrollText, title: "A daily brief", text: "What to do first, every time you open Home." },
  { Icon: MoonStar, title: "Midnight and backgrounds", text: "The deep-navy theme, only in Pro." },
];

/** What's in Pro at a glance: one line each. */
function FeatureList({ items }: { items: { Icon: typeof Brain; title: string; text: string }[] }) {
  return (
    <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-x-lg gap-y-lg">
      {items.map(({ Icon, title, text }) => (
        <li key={title} className="flex sm:flex-col gap-md sm:gap-sm">
          <Icon size={22} className="shrink-0 mt-0.5 text-primary" aria-hidden="true" />
          <div className="flex flex-col gap-0.5">
            <h3 className="font-semibold text-on-surface">{title}</h3>
            <p className="text-body-md text-on-surface-variant">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function ProPage({ searchParams }: { searchParams: Promise<{ setup_intent?: string; payment_intent?: string; payment?: string; ask?: string; session?: string }> }) {
  const uid = await getCurrentUserId();
  const joinedReady = getCampaignJoined().catch(() => 0);
  // Back from a payment method that left the page (PayPal, a bank check):
  // Stripe adds ?setup_intent=…. Record the sign-up now (the webhook does it
  // too; whichever is second does nothing).
  const { setup_intent: setupIntent, payment, ask: askParam, session: sessionParam } = await searchParams;
  // Back from approving a held payment with the bank or another method: ?payment_intent=….
  const { payment_intent: paymentIntent } = await searchParams;
  if (uid && paymentIntent && /^pi_[A-Za-z0-9]+$/.test(paymentIntent)) {
    // Or from paying to join (after the campaign): Pro on, or say what happened to the payment.
    const joinedNow = await finishJoin(paymentIntent, uid).catch((e) => {
      console.error("pro join return", e);
      return "processing" as const; // paid or not, the webhook settles it
    });
    if (joinedNow === "joined") redirect(`/pro/welcome?paid=${paymentIntent}`);
    if (joinedNow === "processing") redirect("/pro?payment=processing");
    if (joinedNow === "not_paid") redirect("/pro/join?payment=failed");
    if (joinedNow) redirect("/pro");
    const pi = await stripe().paymentIntents.retrieve(paymentIntent).catch(() => null);
    if (pi?.metadata?.user_id === uid) await fulfilPayment(pi).catch((e) => console.error("pro approval return", e));
    redirect("/pro");
  }
  if (uid && setupIntent && /^seti_[A-Za-z0-9]+$/.test(setupIntent)) {
    const r = await fulfilSetup(setupIntent, uid).catch((e) => {
      console.error("pro signup return", e);
      return null;
    });
    if (r?.ok) redirect("/pro/welcome");
  }
  if (uid) {
    const status = await getProStatus().catch(() => null);
    if (status?.isPro) {
      const [usage, broMonth, allowance, projects, chats, signedUp, orals, oralsLeft, me] = await Promise.all([
        getTodayUsage(),
        getBroThisMonth(),
        getReviewAllowance().catch(() => null), // null until the reviews migration has run
        getReviewProjects().catch(() => null),
        getBroConversations(3).catch(() => []),
        status.plan === "trial" ? hasSignedUp(uid).catch(() => false) : Promise.resolve(false),
        getOrals().catch(() => null), // null until the orals migration has run
        getOralAllowance().catch(() => null),
        getViewer().catch(() => null),
      ]);
      // Card saved → the trial runs until the first payment; a code or referral trial can still join.
      const trial =
        status.plan !== "trial"
          ? null
          : signedUp
            ? ({ kind: "card", firstPayment: campaignEndLabel } as const)
            : ({ kind: "other", canJoin: !PRO_COMING_SOON } as const);
      const joined = await joinedReady;
      const plan = await planCardFor(uid, joined).catch((e) => {
        console.error("pro plan card", e);
        return null;
      });
      // Pro students see the counter too while the campaign runs: the price they'll pay depends on it.
      const campaign = campaignOpen() ? <LaunchCounter initial={joined} /> : null;
      return <ProHub status={status} usage={usage} broMonth={broMonth} allowance={allowance} projects={projects} chats={chats} orals={orals} oralsLeft={oralsLeft} firstName={me?.firstName ?? ""} trial={trial} planCard={plan?.card} planUrgent={plan?.urgent} campaign={campaign} />;
    }
  }
  const joined = await joinedReady;
  const upcoming = uid ? await getUpcomingPro().catch(() => null) : null;
  // Once sign-up opens, students from the waitlist get a "you're first in" banner until they join.
  const fromWaitlist = uid && !PRO_COMING_SOON ? await onProWaitlist().catch(() => false) : false;
  // Sign-up stays open after the campaign: endDate is then null, and joining means paying today.
  const checkoutOpen = !PRO_COMING_SOON;
  const endDate = freeUntilLabel();
  // "Try a review first": signed out while free reviews last, or signed in with one left.
  // Students without Pro keep their reviews (the free one, or from a trial): link back to them.
  const [freeReview, myProjects, payUrl, allSessions, viewer, profile] = await Promise.all([
    (uid ? getFreeReviews(uid).then(canUseFree) : freeReviewsOpen()).catch(() => false),
    uid ? getReviewProjects().catch(() => []) : Promise.resolve([]),
    // A parent can pay through the student's link while sign-up is open.
    uid && checkoutOpen ? parentPayUrl(uid).catch(() => null) : Promise.resolve(null),
    getExamSessions().catch(() => []),
    uid ? getViewer().catch(() => null) : Promise.resolve(null),
    uid ? getCurrentUserProfile().catch(() => null) : Promise.resolve(null),
  ]);
  const price = joinPrice(joined);
  const lowestPrice = Math.min(...TIERS.map((t) => t.price));
  // The until-your-exams price is worked out for one session: the one they'd picked before signing up, their own, or the next.
  const sessions = examOptions(allSessions);
  const planSession = sessions.find((x) => x.id === sessionParam) ?? sessions.find((x) => x.id === viewer?.examSessionId) ?? sessions[0] ?? null;
  const ask = askParam === "until_exams" || askParam === "monthly" ? askParam : null;
  const isMyp = profile?.ib_year === "MYP";
  const signedIn = !!uid;
  const ctaHref = checkoutOpen ? joinHref(signedIn) : "#join";
  const ctaLabel = !checkoutOpen ? "Join the list" : endDate ? `Start free until ${endDate}` : "Get DiplomaPro";
  const ctaNote = !checkoutOpen ? "Be first in on launch day" : endDate ? `Nothing to pay today · from ${euros(price)} a month after` : `${euros(price)} a month, or less paid once until your exams`;

  return (
    <div className={`w-full ${wrap} px-md md:px-lg py-xl pb-[7rem] md:pb-xl flex flex-col gap-[5.5rem] [&_p:not([class*=max-w])]:max-w-[75ch]`}>
      {(payment === "processing" || fromWaitlist || upcoming || myProjects.length > 0) && (
        <div className="flex flex-col gap-md">
          {payment === "processing" && <PaymentOnItsWay />}
          {fromWaitlist && <WaitlistBanner endDate={endDate} />}
          {upcoming && <UpcomingProBanner upcoming={upcoming} />}
          {myProjects.length > 0 && <MyReviewsCard projects={myProjects} />}
        </div>
      )}

      {/* Hero: the outcome, one button, and why it's safe to press it. */}
      <header id="join" className="scroll-mt-24 grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] items-center gap-xl lg:gap-[4rem] pt-md">
        <div className="relative flex flex-col gap-lg">
          <p className={`${eyebrowCls} inline-flex items-center gap-xs`}>
            <span className="w-1.5 h-1.5 rounded-[50%] bg-pen" aria-hidden="true" />
            {!checkoutOpen ? "DiplomaPro · launching soon" : endDate ? `DiplomaPro · launch price until ${endDate}` : "DiplomaPro"}
          </p>
          <h1 className={`${h1} text-balance`}>
            Find the marks you&apos;re <span className="whitespace-nowrap"><PenCircle>losing</PenCircle>,</span> <span className="text-on-surface-variant">before the examiner does.</span>
          </h1>
          <p className={`${lede} max-w-140`}>
            Your IA, EE and TOK marked on every draft. {isMyp ? "" : "Your language oral, sat out loud with an examiner who asks back. "}Your handwritten answers marked from a photo. And Bro to talk to when you&apos;re stuck.
            Practice stays free; Pro is the coach on top.
          </p>
          {checkoutOpen ? (
            <div className="flex flex-col gap-md">
              <div className="flex flex-col sm:flex-row gap-sm">
                <ProCta href={ctaHref} label={ctaLabel} className="w-full sm:w-auto" />
                <ProCta href="#plans" label="See the plans" secondary className="w-full sm:w-auto" />
              </div>
              {/* The price up front, from the live counter, so nobody has to hunt for it. */}
              <p className="text-body-md text-on-surface-variant">
                <strong className="text-on-surface">{endDate ? "From " : ""}{euros(price)} a month</strong>
                {planSession && (
                  <>
                    , or <strong className="text-on-surface">{euros(payOnceTotal(planSession.months, price))} once</strong> until your {planSession.label} exams
                  </>
                )}
                .
              </p>
              <ul className="flex flex-wrap gap-x-lg gap-y-xs text-label-md text-on-surface-variant">
                {[endDate ? "Nothing to pay today" : "Starts right away", "Cancel any time", "Practice stays free"].map((t) => (
                  <li key={t} className="inline-flex items-center gap-xs">
                    <Check size={14} strokeWidth={3} className="text-primary" aria-hidden="true" /> {t}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <WaitlistForm />
          )}
          {freeReview && (
            <Link href="/review" className="self-start text-label-md font-semibold text-primary hover:underline">
              Not sure yet? Get your first IA, EE or TOK review free{uid ? "" : ", no card"} →
            </Link>
          )}
        </div>
        {isMyp ? (
          <ReviewExcerpt />
        ) : (
          <HeroPapers
            papers={[
              { id: "ia", label: "Your IA, marked", paper: <ReviewExcerpt /> },
              { id: "oral", label: "Your oral, examined", paper: <OralExcerpt /> },
            ]}
          />
        )}
      </header>

      {!isMyp && <OralShowcase perMonth={PRO_ORALS_PER_MONTH} />}

      <section className="flex flex-col gap-lg" aria-labelledby="review-heading">
        <SectionHead eyebrow="Coursework reviews" id="review-heading" title="Feedback on the exact lines that cost you marks">
          This is what one 17-page IA got back. Tap a criterion, then a highlighted line.
        </SectionHead>
        <SampleReview />
      </section>

      <section className="grid lg:grid-cols-2 gap-x-xl gap-y-[4rem] items-start" aria-label="New in Pro">
        <div className="flex flex-col gap-lg">
          <SectionHead eyebrow="New · Photo marking" id="photo-heading" title="Do it on paper. Get it marked anyway.">
            Photograph your pages. Bro reads your handwriting, gives the marks, and shows where the others went.
          </SectionHead>
          <PhotoDemo />
        </div>
        <div className="flex flex-col gap-lg">
          <SectionHead eyebrow="New · Talk to Bro" id="voice-heading" title="Say it, and it's done">
            Ask about a question, get quizzed, or have Bro sort out your week, out loud, while your page stays in view.
          </SectionHead>
          <VoiceDemo />
        </div>
      </section>

      <Testimonials />

      <AccuracyProof />

      {/* Plans: the two ways to pay, each straight into checkout. */}
      <section id="plans" className="scroll-mt-24 flex flex-col gap-lg" aria-labelledby="plans-heading">
        <div className="flex flex-col gap-xs items-center text-center">
          <p className={eyebrowCls}>Pricing</p>
          <h2 id="plans-heading" className={h2}>
            A month costs less than an hour of tutoring
          </h2>
          <p className={lede}>
            {checkoutOpen && !endDate
              ? "Everything in Pro, two ways to pay."
              : checkoutOpen
              ? `Start free today and pay nothing until ${endDate}. Every student who joins brings the price down for everyone, you included.`
              : "Join the list to be first in, and help bring the launch price down."}
          </p>
        </div>
        {campaignOpen() && <LaunchCounter initial={joined} />}
        <PlanCards
          price={price}
          sessions={sessions}
          mySessionId={planSession?.id ?? null}
          endDate={endDate}
          checkoutOpen={checkoutOpen}
          signedIn={signedIn}
          payUrl={payUrl}
          myp={isMyp}
          ask={ask}
        />
        <p className="mx-auto text-center text-label-md text-on-surface-variant">
          Prices in euro. {endDate ? `You're charged the price the counter reaches on ${endDate}, never more than shown here.` : "What you see is what you pay. Practice stays free either way."}
        </p>
      </section>

      <section className="grid md:grid-cols-[1fr_1.1fr] gap-xl items-center" aria-labelledby="sample-heading">
        <SectionHead eyebrow="Planning" id="sample-heading" title="A test date becomes a plan">
          One message, and the right practice is on your calendar.
        </SectionHead>
        <PlanDemo />
      </section>

      <section className="grid md:grid-cols-[1.1fr_1fr] gap-xl items-center" aria-labelledby="question-heading">
        <QuestionDemo />
        <div className="order-first md:order-last">
          <SectionHead eyebrow="Help on any question" id="question-heading" title="Never stuck alone on a question">
            Bro sees the question, your working and the markscheme. You get hints, not answers.
          </SectionHead>
        </div>
      </section>

      <MidnightShowcase ctaHref={ctaHref} ctaLabel={ctaLabel} />

      <section className="flex flex-col gap-lg" aria-labelledby="ready-heading">
        <SectionHead eyebrow="Everything in Pro" id="ready-heading" title="One subscription, all of it" />
        <FeatureList items={READY} />
      </section>

      <FreeVsPro broPerMonth={BRO_PER_MONTH} reviews={REVIEWS_PER_MONTH} />

      <ParentPitch
        price={euros(price)}
        lowestPrice={euros(lowestPrice)}
        endDate={endDate}
        reviewsPerMonth={REVIEWS_PER_MONTH}
        checkoutOpen={checkoutOpen}
        payUrl={payUrl}
      />

      <ProFaq
        endDate={endDate}
        price={euros(price)}
        lowestPrice={euros(lowestPrice)}
        reviewsPerMonth={REVIEWS_PER_MONTH}
        broPerMonth={BRO_PER_MONTH}
        broPerDay={DAILY_CAPS.bro_message.pro ?? 0}
        trialBroPerDay={DAILY_CAPS.bro_message.trial ?? 0}
        trialReviews={REVIEW_CAPS.trial}
        checkoutOpen={checkoutOpen}
      />

      {/* The closing ask: same button as the hero. */}
      <section id="final-cta" className="flex flex-col items-center text-center gap-md py-xl border-t border-outline-variant" aria-labelledby="final-heading">
        <h2 id="final-heading" className={`${h2} md:text-[2.75rem] md:leading-[1.1] text-balance`}>
          Your exams won&apos;t wait. <PenCircle delay={300}>Your coach</PenCircle> is ready.
        </h2>
        <p className={lede}>{ctaNote}. Cancel any time.</p>
        <ProCta href={ctaHref} label={ctaLabel} className="w-full sm:w-auto" />
      </section>

      <StickyCta href={ctaHref} label={ctaLabel} note={ctaNote} />
    </div>
  );
}

function SectionHead({ eyebrow, id, title, children }: { eyebrow: string; id: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-sm max-w-160">
      <p className={eyebrowCls}>{eyebrow}</p>
      <h2 id={id} className={h2}>
        {title}
      </h2>
      {children && <p className={lede}>{children}</p>}
    </div>
  );
}

/** What's free and what Pro adds, in one table. */
function FreeVsPro({ broPerMonth, reviews }: { broPerMonth: number; reviews: number }) {
  const rows: [string, boolean | string, boolean | string][] = [
    ["Unlimited IB-style practice, marked against the markscheme", true, true],
    ["PDFs, Progress, strength maps and grade boundaries", true, true],
    ["Hub calendar, resource library, games and leaderboard", true, true],
    ["IA, EE and TOK reviews against the official criteria", false, `${reviews} a month`],
    ["Mock orals for Language A and B, with marks by criterion", "1 warm-up", `${PRO_ORALS_PER_MONTH} a month`],
    ["Practice essays and written answers, marked by Bro", false, `${PRO_TYPED_MARKS_PER_MONTH} sets a month`],
    ["Practice done on paper, marked from a photo", false, `${PRO_PHOTO_MARKS_PER_MONTH} a month`],
    ["Talk to Bro out loud, on any page", false, `${BRO_VOICE_MINUTES} minutes a month`],
    ["DiplomaBro on every page: hints, photos of your work, sets built for you", false, `${broPerMonth} messages a month`],
    ["Bro does things for you: moves tests, changes settings, talks through your results", false, true],
    ["Study sessions planned around your tests", false, true],
    ["A daily brief, and Bro remembers how you study", false, true],
    ["Midnight theme and backgrounds", false, true],
  ];
  const cell = (v: boolean | string) =>
    v === true ? (
      <Check size={18} strokeWidth={3} className="mx-auto text-primary" aria-label="Included" />
    ) : v === false ? (
      <Minus size={18} className="mx-auto text-outline" aria-label="Not included" />
    ) : (
      <span className="text-label-md font-semibold text-on-surface">{v}</span>
    );
  return (
    <section className="flex flex-col gap-lg" aria-labelledby="compare-heading">
      <SectionHead eyebrow="Free vs Pro" id="compare-heading" title="Practice stays free. Pro adds the coach.">
        Everything you use today keeps working, with or without Pro.
      </SectionHead>
      <div className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-outline-variant">
              <th className="px-md md:px-lg py-md text-label-md font-semibold text-on-surface-variant">
                <span className="sr-only">Feature</span>
              </th>
              <th className="px-sm py-md text-center text-label-md font-bold text-on-surface w-24 md:w-36">Free</th>
              <th className="px-sm py-md text-center text-label-md font-bold text-primary bg-primary/6 w-28 md:w-44">Pro</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, free, pro]) => (
              <tr key={label} className="border-b border-outline-variant last:border-0">
                <td className="px-md md:px-lg py-sm text-body-md text-on-surface">{label}</td>
                <td className="px-sm py-sm text-center">{cell(free)}</td>
                <td className="px-sm py-sm text-center bg-primary/5">{cell(pro)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

const longDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/Dublin" });

/** Pro booked for later (e.g. a referral week waiting for launch day): say when it starts. */
function UpcomingProBanner({ upcoming }: { upcoming: UpcomingPro }) {
  return (
    <section
      className="relative overflow-hidden rounded-xl border border-primary bg-primary/10 p-lg md:p-xl flex flex-col sm:flex-row sm:items-center gap-lg"
      aria-labelledby="upcoming-heading"
    >
      <div className="relative shrink-0 self-center sm:self-auto">
        <DiplomaBroMark size={72} state="notification" />
      </div>
      <div className="relative flex flex-col gap-xs">
        <span className="self-start text-label-md font-semibold text-pen">
          {upcoming.source === "referral" ? "Thanks for sharing" : "Coming up"}
        </span>
        <h2 id="upcoming-heading" className="font-semibold tracking-[-0.02em] text-headline-md md:text-headline-lg text-on-surface">
          Your {upcoming.source === "referral" ? "week of " : ""}DiplomaPro starts {longDate(upcoming.startsAt)}
        </h2>
        <p className="text-body-md text-on-surface-variant">
          It switches on by itself that day and runs until {longDate(upcoming.expiresAt)}. Nothing to do, and nothing to pay.
        </p>
      </div>
    </section>
  );
}

/** The plan card on /pro for the student's campaign sign-up, by its state. */
/** The plan card, and whether it asks them for something now. */
async function planCardFor(uid: string, joined: number): Promise<{ card: React.ReactNode; urgent: boolean } | null> {
  const signup = await getSignup(uid);
  if (!signup || signup.status === "cancelled" || signup.status === "declined") return null;
  const method = await describePaymentMethod(signup.paymentMethodId);
  const price = currentTier(joined).price;
  const session = signup.examSessionId ? (await getExamSessions().catch(() => [])).find((x) => x.id === signup.examSessionId) : undefined;
  // Counted from the campaign's end: only used for a saved card, which pays then.
  const months = session ? monthsUntilExams(session.firstExamDate, CAMPAIGN_ENDS_AT) : null;

  if (signup.status === "card_saved") {
    const props: PlanSummaryProps =
      signup.plan === "until_exams" && session && months
        ? { planLabel: `Until your exams (${session.label})`, amount: `${euros(payOnceTotal(months, price))} once, or less`, firstPayment: campaignEndLabel, method }
        : { planLabel: "Monthly", amount: `${euros(price)} a month, or less`, firstPayment: campaignEndLabel, method };
    return { card: <PlanSummary {...props} />, urgent: false };
  }

  if (signup.status === "action_needed") {
    const pi = signup.paymentIntentId ? await stripe().paymentIntents.retrieve(signup.paymentIntentId).catch(() => null) : null;
    const declined = !!pi?.last_payment_error && pi.last_payment_error.code !== "authentication_required";
    return {
      card: <ApprovePayment amount={euros((signup.amountCents ?? 0) / 100)} deadline={longDate(trialEndsAt())} method={method} declined={declined} />,
      urgent: true,
    };
  }

  // Charged.
  if (signup.plan === "until_exams" && session) {
    const until = signup.paymentIntentId ? await paidUntil(signup.paymentIntentId) : null;
    return {
      card: (
        <ManagePlan
          kind="once"
          paid={euros((signup.amountCents ?? 0) / 100)}
          until={until ? longDate(until) : "your exams are over"}
          session={session.label}
          method={method}
        />
      ),
      urgent: false,
    };
  }
  const sub = signup.subscriptionId ? await stripe().subscriptions.retrieve(signup.subscriptionId).catch(() => null) : null;
  const periodEnd = sub?.items.data[0]?.current_period_end ?? (sub?.trial_end ?? null);
  const next = periodEnd ? longDate(new Date(periodEnd * 1000).toISOString()) : "—";
  const unit = sub?.items.data[0]?.price.unit_amount ?? signup.amountCents ?? 0;
  return { card: <ManagePlan kind="monthly" price={euros(unit / 100)} nextPayment={next} method={method} cancelsOn={sub?.cancel_at_period_end ? next : null} />, urgent: false };
}

/** For students who joined the waitlist, once sign-up is open: thanks, and straight to checkout. */
function WaitlistBanner({ endDate }: { endDate: string | null }) {
  return (
    <section
      className="relative overflow-hidden rounded-xl border border-primary bg-primary/10 p-lg md:p-xl flex flex-col sm:flex-row sm:items-center gap-lg"
      aria-labelledby="waitlist-heading"
    >
      <div className="relative shrink-0 self-center sm:self-auto">
        <DiplomaBroMark size={72} state="notification" />
      </div>
      <div className="relative flex-1 flex flex-col gap-xs">
        <span className="self-start text-label-md font-semibold text-pen">
          You were on the list
        </span>
        <h2 id="waitlist-heading" className="font-semibold tracking-[-0.02em] text-headline-md md:text-headline-lg text-on-surface">
          DiplomaPro is open{endDate ? ", and you're first in" : ""}
        </h2>
        <p className="text-body-md text-on-surface-variant">
          Thanks for waiting.{" "}
          {endDate
            ? `Start free until ${endDate}: every student who joins brings the price down for everyone.`
            : "Your IA, EE and TOK drafts marked against the official criteria, and help on any question you're stuck on."}
        </p>
      </div>
      <Link
        href="/pro/join"
        className={`${press} relative self-start sm:self-center px-xl py-sm shrink-0`}
      >
        Join Pro
      </Link>
    </section>
  );
}
