import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, BookOpenCheck, Brain, CalendarCheck, CalendarClock, Camera, Check, FileText, Lightbulb, ListChecks, Mic, Minus, MoonStar, Play, Repeat, ScrollText, Sparkles, Target, TrendingUp } from "lucide-react";
import { DiplomaBroMark } from "@/components/shared/bro/DiplomaBroIcon";
import { BroAvatar } from "@/components/shared/BroAvatar";
import { WaitlistForm } from "@/components/pro/WaitlistForm";
import { ParentPitch } from "@/components/pro/ParentPitch";
import { parentPayUrl } from "@/lib/stripe/parent-link";
import { TIERS, campaignEndLabel, campaignOpen, currentTier, euros, monthsUntilExams, payOnceTotal, trialEndsAt, untilExamsEndsAt } from "@/lib/campaign";
import { describePaymentMethod, fulfilSetup, getSignup, hasSignedUp } from "@/lib/stripe/signup";
import { fulfilPayment } from "@/lib/stripe/charge";
import { stripe } from "@/lib/stripe/server";
import { PlanSummary } from "@/components/pro/PlanSummary";
import { ApprovePayment } from "@/components/pro/ApprovePayment";
import { ManagePlan } from "@/components/pro/ManagePlan";
import { getExamSessions, getViewer } from "@/lib/data/supabase/viewer";
import type { PlanSummaryProps } from "@/components/pro/PlanSummary";
import { getUpcomingPro, type UpcomingPro } from "@/lib/data/supabase/pro";
import { DAILY_CAPS, PRO_COMING_SOON, REVIEW_CAPS } from "@/lib/plans";
import { REVIEWS_PER_MONTH } from "@/lib/review/labels";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getBroConversations, getProStatus, onProWaitlist } from "@/lib/data";
import { getTodayUsage } from "@/lib/data/supabase/usage";
import { getReviewAllowance, getReviewProjects } from "@/lib/data/supabase/reviews";
import { ProHub } from "@/components/pro/ProHub";
import { SampleReview } from "@/components/pro/SampleReview";
import { canUseFree, freeReviewsOpen, getFreeReviews } from "@/lib/review/free";
import { MyReviewsCard } from "@/components/review/MyReviewsCard";
import { LaunchCounter } from "@/components/pro/LaunchCounter";
import { getCampaignJoined } from "@/lib/data/supabase/campaign";
import { ProCta, joinHref } from "@/components/pro/landing/ProCta";
import { PlanCards, type PlanSession } from "@/components/pro/landing/PlanCards";
import { Testimonials } from "@/components/pro/landing/Testimonials";
import { ProFaq } from "@/components/pro/landing/ProFaq";
import { StickyCta } from "@/components/pro/landing/StickyCta";
import { MidnightShowcase } from "@/components/pro/landing/MidnightShowcase";
import { AccuracyProof } from "@/components/pro/landing/AccuracyProof";

export const metadata: Metadata = {
  title: "DiplomaPro",
  description:
    "Find the marks you're losing before the examiner does: IA, EE and TOK drafts marked against the official IB criteria, help on any practice question, and your test dates turned into a plan. Start free.",
  alternates: { canonical: "/pro" },
};

// Students with DiplomaPro get the Pro hub (Bro, reviews, limits, plan; the
// menu's "Pro" item). Everyone else gets this page: the form works out the
// sign-in on the client. Everything under "Everything in Pro" is built;
// "Coming next" is planned, not promised dates. Layout: outcome hero with one
// button, outcomes, demos, testimonials, the two plans (each straight into
// checkout), Free vs Pro, parents, FAQ, and the same button again at the end.

const READY = [
  {
    Icon: FileText,
    title: "IA, EE and TOK reviews",
    text: "Upload a draft and Bro marks it against the official IB criteria like a moderator would, with comments pinned to your pages and your marks tracked from draft to draft. 6 reviews a month.",
  },
  {
    Icon: BookOpenCheck,
    title: "Help on the question in front of you",
    text: "Stuck mid-set? Bro sees the question, your working and its markscheme. Hints first, the full answer only when you ask, and a second, stronger model checks when it isn't sure.",
  },
  {
    Icon: ListChecks,
    title: "Practice built for you",
    text: "“10 integration questions, exam level.” Bro builds a real set from the topics you name, or your weakest ones, ready to start, print as a PDF or share with a friend.",
  },
  {
    Icon: CalendarClock,
    title: "Your weeks, planned",
    text: "Tell Bro your test dates and it puts study sessions on your Hub calendar, each one opening the right set. Whole mock timetables in one go.",
  },
  {
    Icon: Brain,
    title: "Remembers you",
    text: "What you find hard, how you like to study, what's coming up. You can see, edit or delete everything Bro remembers.",
  },
  {
    Icon: ScrollText,
    title: "A brief that knows your week",
    text: "Home and the Hub open with what to do first, written by Bro from your calendar, practice and results.",
  },
  {
    Icon: TrendingUp,
    title: "After every set",
    text: "Talk your results through with Bro, schedule a redo of the questions you missed, and tell it your test grades to track them on Progress.",
  },
];

const LATER = [
  { Icon: Camera, title: "Grade work from a photo", text: "Photograph a paper and confirm the marks Bro proposes." },
  { Icon: Mic, title: "Talk to Bro and practise orals", text: "Speak your questions, and run a practice oral with written feedback after." },
];

const MIDNIGHT = {
  Icon: MoonStar,
  title: "Midnight and backgrounds",
  text: "The deep-navy Midnight theme, and the Dawn, Aurora and Dusk backgrounds, from the palette in the menu bar.",
};

/** The top of the page: what changes for the student, not what the features are. Facts only, no promised grades. */
const OUTCOMES = [
  { Icon: Target, title: "Know your IA mark before you hand it in", text: "A mark and the reasons for every criterion, plus the three changes worth the most marks." },
  { Icon: Repeat, title: "Feedback on every draft, not just one", text: "Your teacher can comment once. Bro marks each redraft and tracks your marks as they climb." },
  { Icon: Lightbulb, title: "Never stuck alone on a question", text: "Hints on the exact question you're on, straight from its markscheme, whenever you study." },
  { Icon: CalendarCheck, title: "A test date becomes a plan", text: "One message and the sessions are on your calendar, each opening the right practice." },
];

const bubble = "rounded-2xl px-md py-sm text-body-md max-w-[85%]";

/** Bro on a practice question: the question is attached, hints first, then it checks the student's own working. */
function SampleQuestionChat() {
  return (
    <div className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-md md:p-lg flex flex-col gap-sm" aria-label="Example: DiplomaBro helping with a practice question">
      <div className="self-end max-w-[85%] rounded-xl border border-outline-variant bg-surface-container-low p-sm flex flex-col gap-0.5">
        <p className="text-label-sm font-semibold text-on-surface-variant">Maths AA · Question 4 · 6 marks</p>
        <p className="text-body-md text-on-surface">Find the coordinates of the stationary point of y = x·e⁻ˣ and show that it is a maximum.</p>
      </div>
      <p className={`${bubble} self-end bg-primary text-on-primary`}>I don&apos;t get how to start this one</p>
      <div className="flex items-start gap-sm">
        <BroAvatar size={28} className="shrink-0 mt-0.5" />
        <div className="flex flex-col gap-sm min-w-0 flex-1">
          <p className={`${bubble} bg-surface-container text-on-surface`}>
            Stationary point means dy/dx = 0. y is a product, x times e⁻ˣ, so which rule do you need first? Try differentiating and send me what you get.
          </p>
        </div>
      </div>
      <p className={`${bubble} self-end bg-primary text-on-primary`}>product rule? dy/dx = e⁻ˣ − x·e⁻ˣ so x = 1</p>
      <div className="flex items-start gap-sm">
        <BroAvatar size={28} className="shrink-0 mt-0.5" />
        <p className={`${bubble} bg-surface-container text-on-surface`}>
          Exactly, that&apos;s your first two marks. Now the y-coordinate, and for &ldquo;show it&apos;s a maximum&rdquo; the markscheme wants the second derivative (or a sign
          change) with a clear conclusion. What&apos;s d²y/dx² at x = 1?
        </p>
      </div>
    </div>
  );
}

/** A short, made-up exchange in the real chat style: what Bro does in one message. */
function SampleChat() {
  return (
    <div className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-md md:p-lg flex flex-col gap-sm" aria-label="Example conversation with DiplomaBro">
      <p className={`${bubble} self-end bg-primary text-on-primary`}>Chem test Thursday and I keep losing marks on rates 😬</p>
      <div className="flex items-start gap-sm">
        <BroAvatar size={28} className="shrink-0 mt-0.5" />
        <div className="flex flex-col gap-sm min-w-0 flex-1">
          <p className={`${bubble} bg-surface-container text-on-surface`}>
            Doable. Your last two sets lost most marks on rate expressions, not the graphs, so we start there. Here&apos;s 8 questions on exactly that:
          </p>
          <div className="rounded-xl border border-outline-variant bg-surface-container-low p-sm flex items-center gap-sm max-w-[85%]">
            <div className="flex-1 min-w-0">
              <p className="text-label-md font-semibold text-on-surface truncate">Chemistry · Rate expressions</p>
              <p className="text-label-sm text-on-surface-variant">8 questions · exam level · about 25 min</p>
            </div>
            <span className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-sm py-xs text-label-sm font-semibold">
              <Play size={12} aria-hidden="true" /> Start
            </span>
          </div>
          <p className={`${bubble} bg-surface-container text-on-surface`}>Want a 40-minute session on Tuesday and Wednesday evening before it?</p>
        </div>
      </div>
      <p className={`${bubble} self-end bg-primary text-on-primary`}>yes pls</p>
      <div className="flex items-start gap-sm">
        <BroAvatar size={28} className="shrink-0 mt-0.5" />
        <div className="rounded-xl border border-outline-variant bg-surface-container-low p-sm flex flex-col gap-xs max-w-[85%]">
          <p className="text-label-md font-semibold text-on-surface">Added to your Hub</p>
          <p className="text-label-sm text-on-surface-variant">Tue 18:00 · Rates practice (40 min)</p>
          <p className="text-label-sm text-on-surface-variant">Wed 18:00 · Rates practice, round 2 (40 min)</p>
        </div>
      </div>
    </div>
  );
}

function FeatureList({ items, muted = false }: { items: { Icon: typeof Brain; title: string; text: string }[]; muted?: boolean }) {
  return (
    <ul className="grid sm:grid-cols-2 gap-md">
      {items.map(({ Icon, title, text }) => (
        <li key={title} className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-lg flex gap-md">
          <span
            className={`shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${muted ? "bg-surface-container text-on-surface-variant" : "bg-primary-fixed text-on-primary-fixed"}`}
            aria-hidden="true"
          >
            <Icon size={20} />
          </span>
          <div className="flex flex-col gap-xs">
            <h3 className="font-semibold text-on-surface">{title}</h3>
            <p className="text-body-md text-on-surface-variant">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function ProPage({ searchParams }: { searchParams: Promise<{ setup_intent?: string; payment_intent?: string }> }) {
  const uid = await getCurrentUserId();
  const joinedReady = getCampaignJoined().catch(() => 0);
  // Back from a payment method that left the page (PayPal, a bank check):
  // Stripe adds ?setup_intent=…. Record the sign-up now (the webhook does it
  // too; whichever is second does nothing).
  const { setup_intent: setupIntent } = await searchParams;
  // Back from approving a held payment with the bank or another method: ?payment_intent=….
  const { payment_intent: paymentIntent } = await searchParams;
  if (uid && paymentIntent && /^pi_[A-Za-z0-9]+$/.test(paymentIntent)) {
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
      const [usage, allowance, projects, chats, signedUp] = await Promise.all([
        getTodayUsage(),
        getReviewAllowance().catch(() => null), // null until the reviews migration has run
        getReviewProjects().catch(() => null),
        getBroConversations(3).catch(() => []),
        status.plan === "trial" ? hasSignedUp(uid).catch(() => false) : Promise.resolve(false),
      ]);
      // Card saved → the trial runs until the first payment; a code or referral trial can still join.
      const trial =
        status.plan !== "trial"
          ? null
          : signedUp
            ? ({ kind: "card", firstPayment: campaignEndLabel } as const)
            : ({ kind: "other", canJoin: !PRO_COMING_SOON && campaignOpen() } as const);
      const joined = await joinedReady;
      const planCard = await planCardFor(uid, joined).catch((e) => {
        console.error("pro plan card", e);
        return null;
      });
      // Pro students see the counter too while the campaign runs: the price they'll pay depends on it.
      const campaign = campaignOpen() ? <LaunchCounter initial={joined} /> : null;
      return <ProHub status={status} usage={usage} allowance={allowance} projects={projects} chats={chats} trial={trial} planCard={planCard} campaign={campaign} />;
    }
  }
  const joined = await joinedReady;
  const upcoming = uid ? await getUpcomingPro().catch(() => null) : null;
  // Once sign-up opens, students from the waitlist get a "you're first in" banner until they join.
  const fromWaitlist = uid && !PRO_COMING_SOON && campaignOpen() ? await onProWaitlist().catch(() => false) : false;
  const checkoutOpen = !PRO_COMING_SOON && campaignOpen();
  const endDate = campaignEndLabel;
  // "Try a review first": signed out while free reviews last, or signed in with one left.
  // Students without Pro keep their reviews (the free one, or from a trial): link back to them.
  const [freeReview, myProjects, payUrl, sessions, viewer] = await Promise.all([
    (uid ? getFreeReviews(uid).then(canUseFree) : freeReviewsOpen()).catch(() => false),
    uid ? getReviewProjects().catch(() => []) : Promise.resolve([]),
    // A parent can pay through the student's link while sign-up is open.
    uid && checkoutOpen ? parentPayUrl(uid).catch(() => null) : Promise.resolve(null),
    getExamSessions().catch(() => []),
    uid ? getViewer().catch(() => null) : Promise.resolve(null),
  ]);
  const price = currentTier(joined).price;
  const lowestPrice = Math.min(...TIERS.map((t) => t.price));
  const planSession = pickPlanSession(sessions, viewer?.examSessionId ?? null);
  const signedIn = !!uid;
  const ctaHref = checkoutOpen ? joinHref(signedIn) : "#join";
  const ctaLabel = checkoutOpen ? `Start free until ${endDate}` : "Join the list";
  const ctaNote = checkoutOpen ? `Nothing to pay today · from ${euros(price)} a month after` : "Be first in on launch day";

  return (
    <div className="w-full max-w-[1200px] mx-auto px-md md:px-lg py-xl pb-[7rem] md:pb-xl flex flex-col gap-[4.5rem] [&_p:not([class*=max-w])]:max-w-[75ch]">
      {(fromWaitlist || upcoming || myProjects.length > 0) && (
        <div className="flex flex-col gap-md">
          {fromWaitlist && <WaitlistBanner endDate={campaignEndLabel} />}
          {upcoming && <UpcomingProBanner upcoming={upcoming} />}
          {myProjects.length > 0 && <MyReviewsCard projects={myProjects} />}
        </div>
      )}

      {/* Hero: the outcome, one button, and why it's safe to press it. */}
      <header
        id="join"
        className="scroll-mt-24 relative overflow-hidden rounded-[2rem] border border-outline-variant bg-surface-container-lowest p-lg md:p-[3.5rem] grid grid-cols-1 lg:grid-cols-[1.25fr_1fr] items-center gap-xl"
      >
        <div className="pointer-events-none absolute -left-24 -top-24 w-96 h-96 rounded-full bg-primary/15 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -right-24 -bottom-32 w-[28rem] h-[28rem] rounded-full bg-tertiary/10 blur-3xl" aria-hidden="true" />
        <div className="relative flex flex-col gap-lg">
          <span className="self-start inline-flex items-center gap-xs rounded-full bg-tertiary-container text-on-tertiary-container px-sm py-px text-label-sm font-bold uppercase tracking-wide max-w-full">
            <Sparkles size={12} aria-hidden="true" />
            {checkoutOpen ? `DiplomaPro · launch price until ${endDate}` : "DiplomaPro · launching soon"}
          </span>
          <h1 className="font-serif font-bold text-headline-lg md:text-[3.25rem] md:leading-[1.15] text-on-surface text-balance">
            Find the marks you&apos;re losing, <span className="text-primary">before the examiner does.</span>
          </h1>
          <p className="text-body-lg text-on-surface-variant max-w-140">
            Your IA, EE and TOK marked against the official criteria on every draft. Help on the exact question you&apos;re stuck on. Your test dates turned into a plan.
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
                <strong className="text-on-surface">From {euros(price)} a month</strong>
                {planSession && (
                  <>
                    , or <strong className="text-on-surface">{euros(payOnceTotal(planSession.months, price))} once</strong> until your {planSession.label} exams
                  </>
                )}
                .
              </p>
              <ul className="flex flex-wrap gap-x-lg gap-y-xs text-label-md text-on-surface-variant">
                {["Nothing to pay today", "Cancel any time", "Practice stays free"].map((t) => (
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
        <HeroArt />
      </header>

      {/* Outcomes: what changes, not what it is. */}
      <section className="flex flex-col gap-lg" aria-labelledby="outcomes-heading">
        <h2 id="outcomes-heading" className="sr-only">
          What changes with DiplomaPro
        </h2>
        <ul className="grid gap-md sm:grid-cols-2 lg:grid-cols-4">
          {OUTCOMES.map(({ Icon, title, text }) => (
            <li key={title} className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-sm">
              <span className="w-11 h-11 rounded-2xl bg-primary text-on-primary flex items-center justify-center" aria-hidden="true">
                <Icon size={22} />
              </span>
              <h3 className="font-semibold text-body-lg text-on-surface leading-snug">{title}</h3>
              <p className="text-body-md text-on-surface-variant">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-lg" aria-labelledby="review-heading">
        <SectionHead eyebrow="Coursework reviews" id="review-heading" title="Your IA, marked like a moderator would">
          A mark for every criterion with the reasons, comments pinned to the exact lines, and the three changes most likely to gain marks. Your teacher can comment on one
          draft; Bro marks every one. This is a real review of a Maths IA. Tap a criterion.
        </SectionHead>
        <SampleReview />
      </section>

      <AccuracyProof />

      <section className="grid md:grid-cols-[1fr_1.1fr] gap-xl items-center" aria-labelledby="sample-heading">
        <SectionHead eyebrow="Planning" id="sample-heading" title="“Test on Thursday” becomes a plan">
          Bro already knows your subjects, your calendar and how your practice went. One message turns into the right questions and the time to do them, not a lecture.
        </SectionHead>
        <SampleChat />
      </section>

      <section className="grid md:grid-cols-[1.1fr_1fr] gap-xl items-center" aria-labelledby="question-heading">
        <SampleQuestionChat />
        <div className="order-first md:order-last">
          <SectionHead eyebrow="Help on any question" id="question-heading" title="Stuck at 11pm? Hints, not answers">
            Tap Ask Bro mid-set and it sees the question, your working and the markscheme. It nudges you to the next step and tells you which marks you&apos;ve already
            earned, so the thinking stays yours.
          </SectionHead>
        </div>
      </section>

      <MidnightShowcase ctaHref={ctaHref} ctaLabel={ctaLabel} />

      <Testimonials />

      {/* Plans: the two ways to pay, each straight into checkout. */}
      <section id="plans" className="scroll-mt-24 flex flex-col gap-lg" aria-labelledby="plans-heading">
        <div className="flex flex-col gap-xs items-center text-center">
          <span className="text-label-md font-bold uppercase tracking-wide text-primary">Pricing</span>
          <h2 id="plans-heading" className="font-serif font-bold text-headline-lg text-on-surface">
            Less than one hour of tutoring
          </h2>
          <p className="text-body-lg text-on-surface-variant">
            {checkoutOpen
              ? `Start free today and pay nothing until ${endDate}. Every student who joins brings the price down for everyone, you included.`
              : "Join the list to be first in, and help bring the launch price down."}
          </p>
        </div>
        <LaunchCounter initial={joined} />
        <PlanCards price={price} session={planSession} endDate={endDate} checkoutOpen={checkoutOpen} signedIn={signedIn} />
        <p className="text-center text-label-md text-on-surface-variant">
          Prices in euro. You&apos;re charged the price the counter reaches on {endDate}, never more than shown here.
        </p>
      </section>

      <section className="flex flex-col gap-lg" aria-labelledby="ready-heading">
        <SectionHead eyebrow="Everything in Pro" id="ready-heading" title="One subscription, all of it">
          Bro works from the markscheme and the official criteria, gives hints before answers, and never writes your work for you.
        </SectionHead>
        <FeatureList items={[...READY, MIDNIGHT]} />
        <div className="flex flex-col gap-sm">
          <p className="text-label-md font-bold uppercase tracking-wide text-on-surface-variant">Coming next, included when ready</p>
          <FeatureList items={LATER} muted />
        </div>
      </section>

      <FreeVsPro broPerDay={DAILY_CAPS.bro_message.pro ?? 0} reviews={REVIEWS_PER_MONTH} />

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
        broPerDay={DAILY_CAPS.bro_message.pro ?? 0}
        trialBroPerDay={DAILY_CAPS.bro_message.trial ?? 0}
        trialReviews={REVIEW_CAPS.trial}
        checkoutOpen={checkoutOpen}
      />

      {/* The closing ask: same button as the hero. */}
      <section
        id="final-cta"
        className="relative overflow-hidden rounded-[2rem] bg-primary text-on-primary p-lg md:p-[3.5rem] flex flex-col md:flex-row md:items-center justify-between gap-lg"
        aria-labelledby="final-heading"
      >
        <div className="pointer-events-none absolute -right-20 -top-24 w-80 h-80 rounded-full bg-on-primary/10 blur-3xl" aria-hidden="true" />
        <div className="relative flex items-center gap-lg">
          <div className="hidden sm:block shrink-0" aria-hidden="true">
            <DiplomaBroMark size={88} state="idle" />
          </div>
          <div className="flex flex-col gap-xs">
            <h2 id="final-heading" className="font-serif font-bold text-headline-md md:text-headline-lg">
              Your exams won&apos;t wait. Your coach is ready.
            </h2>
            <p className="text-body-md opacity-90">{ctaNote}. Cancel any time.</p>
          </div>
        </div>
        <Link
          href={ctaHref}
          className="relative shrink-0 inline-flex items-center justify-center gap-sm rounded-xl bg-on-primary text-primary px-xl py-md text-body-lg font-bold shadow-lg transition hover:-translate-y-px"
        >
          {ctaLabel}
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </section>

      <StickyCta href={ctaHref} label={ctaLabel} note={ctaNote} />
    </div>
  );
}

/** The session the until-exams price is shown for: the student's own, else the next one still ahead. */
function pickPlanSession(sessions: { id: string; label: string; firstExamDate: string }[], mine: string | null): PlanSession | null {
  const options = sessions.flatMap((x) => {
    const months = monthsUntilExams(x.firstExamDate);
    if (months === null) return [];
    const endsLabel = new Date(untilExamsEndsAt(months)).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Dublin" });
    return [{ id: x.id, label: x.label, months, endsLabel }];
  });
  const s = options.find((x) => x.id === mine) ?? options[0];
  return s ? { label: s.label, months: s.months, endsLabel: s.endsLabel } : null;
}

function SectionHead({ eyebrow, id, title, children }: { eyebrow: string; id: string; title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-xs max-w-160">
      <span className="text-label-md font-bold uppercase tracking-wide text-primary">{eyebrow}</span>
      <h2 id={id} className="font-serif font-bold text-headline-lg text-on-surface">
        {title}
      </h2>
      <p className="text-body-lg text-on-surface-variant">{children}</p>
    </div>
  );
}

/** Bro with three small cards of what it does, floating around it. Decorative. */
function HeroArt() {
  const chip = "absolute rounded-2xl bg-surface-container-lowest/95 border border-outline-variant shadow-lg px-md py-sm hidden sm:flex lg:hidden xl:flex items-center gap-sm whitespace-nowrap text-label-md";
  return (
    <div className="relative h-40 sm:h-64 md:h-72 lg:h-80 order-first lg:order-last w-full min-w-0 max-w-md mx-auto" aria-hidden="true">
      <div className="absolute inset-0 m-auto w-48 h-48 md:w-64 md:h-64 rounded-full bg-primary/20 blur-2xl" />
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="md:hidden">
          <DiplomaBroMark size={112} state="idle" />
        </div>
        <div className="hidden md:block">
          <DiplomaBroMark size={184} state="idle" />
        </div>
      </div>
      <div className={`${chip} left-0 top-2 md:top-6 -rotate-2`}>
        <FileText size={16} className="text-primary" />
        <span className="font-semibold text-on-surface">IA marked · every criterion</span>
      </div>
      <div className={`${chip} right-0 top-1/2 -translate-y-1/2 rotate-2`}>
        <Lightbulb size={16} className="text-primary" />
        <span className="font-semibold text-on-surface">Hint, not the answer</span>
      </div>
      <div className={`${chip} left-4 md:left-8 bottom-0 md:bottom-6 rotate-1`}>
        <CalendarClock size={16} className="text-primary" />
        <span className="font-semibold text-on-surface">Tue 18:00 · Rates practice</span>
      </div>
    </div>
  );
}

/** What's free and what Pro adds, in one table. */
function FreeVsPro({ broPerDay, reviews }: { broPerDay: number; reviews: number }) {
  const rows: [string, boolean | string, boolean | string][] = [
    ["Unlimited IB-style practice, marked against the markscheme", true, true],
    ["PDFs, Progress, strength maps and grade boundaries", true, true],
    ["Hub calendar, resource library, games and leaderboard", true, true],
    ["IA, EE and TOK reviews against the official criteria", false, `${reviews} a month`],
    ["DiplomaBro on every page: hints, sets built for you", false, `${broPerDay} messages a day`],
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
      <div className="overflow-hidden rounded-3xl border border-outline-variant bg-surface-container-lowest">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-outline-variant">
              <th className="px-md md:px-lg py-md text-label-md font-semibold text-on-surface-variant">
                <span className="sr-only">Feature</span>
              </th>
              <th className="px-sm py-md text-center text-label-md font-bold text-on-surface w-24 md:w-36">Free</th>
              <th className="px-sm py-md text-center text-label-md font-bold text-on-primary bg-primary w-28 md:w-44">Pro</th>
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
      className="relative overflow-hidden rounded-3xl border border-primary bg-primary/10 p-lg md:p-xl flex flex-col sm:flex-row sm:items-center gap-lg"
      aria-labelledby="upcoming-heading"
    >
      <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-primary/20 blur-3xl" aria-hidden="true" />
      <div className="relative shrink-0 self-center sm:self-auto">
        <DiplomaBroMark size={72} state="notification" />
      </div>
      <div className="relative flex flex-col gap-xs">
        <span className="self-start rounded-full bg-tertiary-container text-on-tertiary-container px-sm py-px text-label-sm font-bold uppercase tracking-wide">
          {upcoming.source === "referral" ? "Thanks for sharing" : "Coming up"}
        </span>
        <h2 id="upcoming-heading" className="font-serif font-bold text-headline-md md:text-headline-lg text-on-surface">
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
async function planCardFor(uid: string, joined: number): Promise<React.ReactNode> {
  const signup = await getSignup(uid);
  if (!signup || signup.status === "cancelled" || signup.status === "declined") return null;
  const method = await describePaymentMethod(signup.paymentMethodId);
  const price = currentTier(joined).price;
  const session = signup.examSessionId ? (await getExamSessions().catch(() => [])).find((x) => x.id === signup.examSessionId) : undefined;
  const months = session ? monthsUntilExams(session.firstExamDate) : null;

  if (signup.status === "card_saved") {
    const props: PlanSummaryProps =
      signup.plan === "until_exams" && session && months
        ? { planLabel: `Until your exams (${session.label})`, amount: `${euros(payOnceTotal(months, price))} once, or less`, firstPayment: campaignEndLabel, method }
        : { planLabel: "Monthly", amount: `${euros(price)} a month, or less`, firstPayment: campaignEndLabel, method };
    return <PlanSummary {...props} />;
  }

  if (signup.status === "action_needed") {
    const pi = signup.paymentIntentId ? await stripe().paymentIntents.retrieve(signup.paymentIntentId).catch(() => null) : null;
    const declined = !!pi?.last_payment_error && pi.last_payment_error.code !== "authentication_required";
    return (
      <ApprovePayment amount={euros((signup.amountCents ?? 0) / 100)} deadline={longDate(trialEndsAt())} method={method} declined={declined} />
    );
  }

  // Charged.
  if (signup.plan === "until_exams" && session && months) {
    return (
      <ManagePlan
        kind="once"
        paid={euros((signup.amountCents ?? 0) / 100)}
        until={longDate(untilExamsEndsAt(months))}
        session={session.label}
        method={method}
      />
    );
  }
  const sub = signup.subscriptionId ? await stripe().subscriptions.retrieve(signup.subscriptionId).catch(() => null) : null;
  const periodEnd = sub?.items.data[0]?.current_period_end ?? (sub?.trial_end ?? null);
  const next = periodEnd ? longDate(new Date(periodEnd * 1000).toISOString()) : "—";
  const unit = sub?.items.data[0]?.price.unit_amount ?? signup.amountCents ?? 0;
  return <ManagePlan kind="monthly" price={euros(unit / 100)} nextPayment={next} method={method} cancelsOn={sub?.cancel_at_period_end ? next : null} />;
}

/** For students who joined the waitlist, once sign-up is open: thanks, and straight to checkout. */
function WaitlistBanner({ endDate }: { endDate: string }) {
  return (
    <section
      className="relative overflow-hidden rounded-3xl border border-primary bg-primary/10 p-lg md:p-xl flex flex-col sm:flex-row sm:items-center gap-lg"
      aria-labelledby="waitlist-heading"
    >
      <div className="absolute -left-10 -bottom-12 w-56 h-56 rounded-full bg-primary/20 blur-3xl" aria-hidden="true" />
      <div className="relative shrink-0 self-center sm:self-auto">
        <DiplomaBroMark size={72} state="notification" />
      </div>
      <div className="relative flex-1 flex flex-col gap-xs">
        <span className="self-start rounded-full bg-tertiary-container text-on-tertiary-container px-sm py-px text-label-sm font-bold uppercase tracking-wide">
          You were on the list
        </span>
        <h2 id="waitlist-heading" className="font-serif font-bold text-headline-md md:text-headline-lg text-on-surface">
          DiplomaPro is open, and you&apos;re first in
        </h2>
        <p className="text-body-md text-on-surface-variant">
          Thanks for waiting. Start free until {endDate}: every student who joins brings the price down for everyone.
        </p>
      </div>
      <Link
        href="/pro/join"
        className="relative self-start sm:self-center inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-xl py-sm font-bold hover:opacity-90 shrink-0"
      >
        Join Pro
      </Link>
    </section>
  );
}
