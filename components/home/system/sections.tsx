import { type ReactNode } from "react";
import Link from "next/link";
import { CalendarDays, Crosshair, FileText, Flag, Library, Lightbulb, ListChecks, Sparkles, Timer, TrendingUp, Users } from "lucide-react";
import { WaitlistForm } from "@/components/pro/WaitlistForm";
import { PRO_COMING_SOON } from "@/lib/plans";
import { LIST_PRICE, TIERS, campaignEndLabel, campaignOpen, currentTier, euros, nextTier, payOnceTotal, showJoined } from "@/lib/campaign";
import { getCampaignJoined, getNextPayOnceSession } from "@/lib/data/supabase/campaign";
import { CRITERIA, KIND, MAX, PRIORITIES, TOTAL } from "@/components/pro/sample-review-data";
import { getHomepageStats } from "@/app/lib/actions/site-stats";
import { getFeaturedResources } from "@/app/lib/actions/resources";
import { getQuickCheckSubjects } from "@/lib/marketing/quick-check";
import { getPracticeQuestionCount } from "@/lib/marketing/stats";
import { allSubjects } from "@/lib/catalog";
import { QuickCheckPicker } from "./QuickCheck";
import { SystemDemo } from "./SystemDemo";
import { CountUp } from "./CountUp";
import { FortyFiveMark } from "@/components/forty-five/FortyFiveMark";

// The signed-out homepage, led by practice: "Find your lost marks. Win them back." Everything here is
// the same for every visitor (the page is static), so the numbers that
// aren't real counts are labelled as samples. Wrapped is in ./WrappedSection.tsx.

export const eyebrow = "text-label-md font-bold uppercase tracking-[0.15em] text-primary";
export const h2 = "font-serif font-bold text-headline-lg text-on-surface";
export const card = "rounded-3xl bg-surface-container-lowest border border-outline-variant";

export function Hero({ freeReview = false }: { freeReview?: boolean }) {
  const subjects = allSubjects()
    .map((s) => ({ id: s.id, name: s.shortName }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <section className="bg-surface-container-low px-md pt-16 md:pt-20 pb-xl">
      <div className="max-w-[1300px] mx-auto grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-xl items-center">
        <div className="flex flex-col gap-lg text-center lg:text-left">
          <p className={eyebrow}>IB practice, marked like the markscheme</p>
          <h1 className="font-serif font-bold text-on-surface text-[clamp(2.5rem,4.6vw,4.25rem)] leading-[1.02] tracking-tight">
            Find your lost marks.
            <br />
            <span className="text-primary">Win them back.</span>
          </h1>
          <p className="text-body-lg text-on-surface-variant max-w-140 mx-auto lg:mx-0">
            IB-style questions marked like an examiner would. Add your tests to the Hub and practise the right topics before each one.
          </p>
          <div className="flex flex-wrap items-center gap-md justify-center lg:justify-start">
            <Link href="/signup" className="rounded-lg bg-primary text-on-primary px-lg py-sm text-body-lg font-semibold hover:bg-primary/90">
              Start practising free
            </Link>
            <a href="#try-it" className="text-body-md font-semibold text-primary hover:underline">
              or try 3 questions ↓
            </a>
          </div>
          {/* The two daily games, and DiplomaPro. */}
          <div className="flex flex-wrap justify-center lg:justify-start gap-sm">
            <Link
              href="/forty-five"
              prefetch={false}
              className="inline-flex items-center gap-sm rounded-full border border-outline-variant bg-surface-container-lowest px-md py-xs text-label-md text-on-surface hover:border-primary"
            >
              <FortyFiveMark />
              <span>
                <span className="font-semibold">Forty-Five</span>{" "}· today&apos;s free IB puzzle →
              </span>
            </Link>
            {freeReview ? (
              <Link
                href="/review"
                className="inline-flex items-center gap-sm rounded-full border border-primary bg-primary-fixed px-md py-xs text-label-md text-on-primary-fixed hover:bg-primary-fixed-dim"
              >
                <Sparkles size={14} className="text-primary" aria-hidden="true" />
                <span>
                  <span className="font-semibold">Free IA review</span>{" "}· your first one is on us →
                </span>
              </Link>
            ) : (
              <a
                href="#pro"
                className="inline-flex items-center gap-sm rounded-full border border-outline-variant bg-surface-container-lowest px-md py-xs text-label-md text-on-surface hover:border-primary"
              >
                <Sparkles size={14} className="text-primary" aria-hidden="true" />
                <span>
                  <span className="font-semibold">DiplomaPro</span>{" "}· {PRO_COMING_SOON || !campaignOpen() ? "IA, EE and TOK reviews" : `free until ${campaignEndLabel}`} ↓
                </span>
              </a>
            )}
            <Link
              href="/flags"
              prefetch={false}
              className="inline-flex items-center gap-sm rounded-full border border-outline-variant bg-surface-container-lowest px-md py-xs text-label-md text-on-surface hover:border-primary"
            >
              <Flag size={14} className="text-secondary" aria-hidden="true" />
              <span>
                <span className="font-semibold">Flags</span>{" "}· today&apos;s 20-flag sprint →
              </span>
            </Link>
          </div>
        </div>
        <SystemDemo subjects={subjects} />
      </div>
    </section>
  );
}

/** Real numbers, counting up when they scroll into view. */
export async function Stats() {
  const [r, questions] = await Promise.all([getHomepageStats(), getPracticeQuestionCount().catch(() => 0)]);
  const st = r.success ? r.data : null;
  if (!st) return null;
  const items = [
    ...(questions > 0 ? [{ n: questions, suffix: "+", label: "practice questions" }] : []),
    { n: st.resourceCount, suffix: "+", label: "free resources" },
    { n: st.userCount, suffix: "+", label: "IB students" },
    { n: st.subjectCount, suffix: "", label: "subjects" },
  ];
  return (
    <section className="bg-surface-container-low px-md pb-16">
      <dl className="max-w-[1100px] mx-auto grid grid-cols-2 sm:grid-cols-4 gap-y-lg gap-x-md rounded-3xl border border-outline-variant bg-surface-container-lowest px-md py-lg">
        {items.map((x) => (
          <div key={x.label} className="flex flex-col-reverse items-center text-center gap-px">
            <dt className="text-label-md text-on-surface-variant">{x.label}</dt>
            <dd className="font-serif font-bold text-primary text-[clamp(2rem,5vw,3.25rem)] leading-none">
              <CountUp to={x.n} suffix={x.suffix} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function Loop() {
  const steps: { icon: ReactNode; name: string; body: string; link?: { href: string; label: string } }[] = [
    { icon: <CalendarDays size={20} />, name: "Plan", body: "Add your tests, mocks and IA deadlines to the Hub, with study sessions placed before each one." },
    { icon: <ListChecks size={20} />, name: "Practise", body: "Short sets on exactly the topics that test covers, not \"revise everything\". On screen or printed." },
    { icon: <Crosshair size={20} />, name: "Find", body: "Every marked set shows exactly where the marks went, and a strength map shows every topic." },
    {
      icon: <TrendingUp size={20} />,
      name: "Improve",
      body: "Log every test and mock, and watch each subject climb, with your grade and the boundaries beside it.",
      link: { href: "/progress", label: "See Progress" },
    },
  ];
  return (
    <section className="px-md py-20">
      <div className="max-w-[1300px] mx-auto flex flex-col gap-xl">
        <div className="text-center flex flex-col gap-sm">
          <p className={eyebrow}>How it works</p>
          <h2 className={h2}>Add a test. Practise before it. Watch the grade climb.</h2>
        </div>
        <ol className="grid md:grid-cols-2 lg:grid-cols-4 gap-md">
          {steps.map((s, i) => (
            <li key={s.name} className={`${card} p-lg flex flex-col gap-sm relative`}>
              <span className="absolute top-md right-md font-serif font-bold text-[3.5rem] leading-none text-primary/10" aria-hidden="true">
                {i + 1}
              </span>
              <span className="w-11 h-11 rounded-2xl bg-primary text-on-primary flex items-center justify-center" aria-hidden="true">
                {s.icon}
              </span>
              <h3 className="font-serif font-bold text-headline-md text-on-surface">{s.name}</h3>
              <p className="text-body-md text-on-surface-variant">{s.body}</p>
              {s.link && (
                <Link href={s.link.href} className="mt-auto self-start text-label-lg font-semibold text-primary hover:underline">
                  {s.link.label} →
                </Link>
              )}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export async function TryIt() {
  const subjects = await getQuickCheckSubjects();
  return (
    <section id="try-it" className="px-md py-20 scroll-mt-16">
      <div className="max-w-[820px] mx-auto flex flex-col gap-lg">
        <div className="text-center flex flex-col gap-sm">
          <p className={eyebrow}>Try it now</p>
          <h2 className={h2}>See where your marks go in 3 questions.</h2>
          <p className="text-body-lg text-on-surface-variant">Pick a subject, answer, mark it like an examiner. No account needed.</p>
        </div>
        <QuickCheckPicker subjects={subjects} />
        <p className="text-center text-label-sm text-on-surface-variant">
          Questions are written for DiplomaHub in the style of IB papers. DiplomaHub is not affiliated with the International Baccalaureate.
        </p>
      </div>
    </section>
  );
}

const RESOURCE_TYPES = ["Subject notes", "IA exemplars", "EE exemplars", "TOK exemplars", "Past papers", "Guides", "Templates"];

/** The library: every subject, including the ones practice doesn't cover yet. Real counts and real featured resources. */
export async function LibrarySection() {
  const [statsResult, featuredResult] = await Promise.all([getHomepageStats(), getFeaturedResources(3)]);
  const stats = statsResult.success ? statsResult.data : null;
  const featured = featuredResult.success ? featuredResult.data : [];
  return (
    <section className="px-md py-20 bg-surface-container-low">
      <div className="max-w-[1300px] mx-auto grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-xl items-center">
        <div className="flex flex-col gap-md">
          <p className={eyebrow}>The library</p>
          <h2 className={h2}>Practice is growing subject by subject. Resources already cover every one.</h2>
          <p className="text-body-lg text-on-surface-variant">
            {stats ? `${stats.resourceCount}+` : "Hundreds of"} notes, exemplar IAs, EEs and TOK essays, guides and past papers, shared by IB
            students across {stats ? stats.subjectCount : "every"} subjects. And they&apos;re where you need them: open any deadline on your Hub
            and the matching resources are right there.
          </p>
          <div className="flex flex-wrap gap-xs">
            {RESOURCE_TYPES.map((t) => (
              <span key={t} className="rounded-full border border-outline-variant px-sm py-px text-label-md text-on-surface-variant">
                {t}
              </span>
            ))}
          </div>
          <Link href="/resources" className="self-start text-label-lg font-semibold text-primary hover:underline">
            Browse the library →
          </Link>
        </div>

        {featured.length > 0 && (
          <div className={`${card} p-lg flex flex-col gap-md shadow-xl`}>
            <div className="flex items-center gap-sm">
              <span className="w-10 h-10 rounded-xl bg-on-surface text-surface flex items-center justify-center" aria-hidden="true">
                <Library size={18} />
              </span>
              <div className="flex-1">
                <p className="text-body-md font-semibold text-on-surface">Popular in the library</p>
                <p className="text-label-sm text-on-surface-variant">Shared by IB students, free to everyone</p>
              </div>
            </div>
            <ul className="flex flex-col gap-xs">
              {featured.map((r) => (
                <li key={r.id}>
                  <Link href={`/resources/${r.id}`} className="group flex items-center gap-sm rounded-2xl bg-surface-container-low px-sm py-xs">
                    <span className="flex-1 min-w-0">
                      <span className="block text-body-md font-semibold text-on-surface truncate group-hover:text-primary">{r.title}</span>
                      <span className="block text-label-sm text-on-surface-variant">
                        {r.type_tag} · {r.subject_tag}
                      </span>
                    </span>
                    {r.download_count > 0 && <span className="text-label-sm text-on-surface-variant tabular-nums">{r.download_count} downloads</span>}
                    <span className="rounded-lg bg-primary text-on-primary px-sm py-px text-label-md font-semibold">Open</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}

/** Why come back next week: the three games and Squads, one line and one link each. */
export function StayOnTrack() {
  const items: { icon: ReactNode; iconBox?: string; name: string; body: string; href: string; cta: string }[] = [
    {
      icon: <span className="scale-[1.75]"><FortyFiveMark /></span>,
      iconBox: "bg-surface-container-high",
      name: "Forty-Five",
      body: "A free daily puzzle: 16 words from across the IB hide 4 groups of 4.",
      href: "/forty-five",
      cta: "Play today's puzzle",
    },
    {
      icon: <Flag size={20} />,
      iconBox: "bg-secondary-container text-on-secondary-container",
      name: "Flags",
      body: "Type a country and its flag fills in. 20 flags a day, the same for everyone, or all 197 against the clock.",
      href: "/flags",
      cta: "Play today's sprint",
    },
    {
      icon: <Timer size={20} />,
      iconBox: "bg-error-container text-on-error-container",
      name: "Deadline",
      body: "The IB party game: name an answer before your deadline. Share a code and play with friends.",
      href: "/play/deadline",
      cta: "Start a game",
    },
    {
      icon: <Users size={20} />,
      name: "Squads",
      body: "One code and your friends are in: a weekly board and a shared shelf. Never grades.",
      href: "/squads",
      cta: "Start a squad",
    },
  ];
  return (
    <section className="px-md py-20">
      <div className="max-w-[1300px] mx-auto flex flex-col gap-xl">
        <div className="text-center flex flex-col gap-sm">
          <p className={eyebrow}>Stay on track</p>
          <h2 className={h2}>Reasons to come back next week.</h2>
        </div>
        <ul className="grid sm:grid-cols-2 lg:grid-cols-4 gap-md">
          {items.map((x) => (
            <li key={x.name} className={`${card} p-lg flex flex-col gap-sm`}>
              <span className={`w-11 h-11 rounded-2xl flex items-center justify-center ${x.iconBox ?? "bg-primary text-on-primary"}`} aria-hidden="true">
                {x.icon}
              </span>
              <h3 className="font-serif font-bold text-headline-md text-on-surface">{x.name}</h3>
              <p className="text-body-md text-on-surface-variant flex-1">{x.body}</p>
              <Link href={x.href} prefetch={false} className="self-start text-label-lg font-semibold text-primary hover:underline">
                {x.cta} →
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * DiplomaPro, sold on what it marks: coursework reviews first (the perk nobody else
 * has), then hints mid-question and planning, then the launch offer. Sits right
 * after "Try 3 questions" so it follows a question being marked. The joined count is
 * cached with the page (ISR, hourly), which is fine for a price strip.
 */
export async function ProSection({ freeReview = false }: { freeReview?: boolean }) {
  const checkoutOpen = !PRO_COMING_SOON && campaignOpen();
  const [joined, payOnce] = await Promise.all([
    campaignOpen() ? getCampaignJoined().catch(() => null) : Promise.resolve(null),
    checkoutOpen ? getNextPayOnceSession().catch(() => null) : Promise.resolve(null),
  ]);
  const tier = joined === null ? null : currentTier(joined);
  const next = joined === null ? null : nextTier(joined);
  const lowest = Math.min(...TIERS.map((t) => t.price));
  const fix = CRITERIA.flatMap((c) => c.comments.map((m) => ({ ...m, criterion: c.id }))).find((m) => m.kind === "issue" && m.criterion === "E");
  const perks = [
    { icon: FileText, title: "6 coursework reviews a month", body: "IA, EE or TOK drafts marked against the official IB criteria, with comments pinned to your pages." },
    { icon: Lightbulb, title: "Ask Bro mid-question", body: "Hints instead of answers, and which marks your working has already earned." },
    { icon: CalendarDays, title: "Your weeks, planned", body: "Tell Bro your test dates and it puts study sessions on your calendar, each one opening the right practice." },
  ];
  return (
    <section id="pro" className="px-md py-20 bg-surface-container-low">
      <div className="max-w-[1300px] mx-auto flex flex-col gap-xl">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] gap-xl items-center">
          <div className="flex flex-col gap-md">
            <p className={eyebrow}>{PRO_COMING_SOON ? "DiplomaPro · coming soon" : "DiplomaPro"}</p>
            <h2 className={h2}>
              Practice stays free.
              <br />
              <span className="text-primary">Pro marks your IA like a moderator would.</span>
            </h2>
            <p className="text-body-lg text-on-surface-variant">
              Upload a draft of your IA, EE or TOK and get a mark for every criterion with the reasons, comments on the exact lines that cost you marks, and the three
              changes most likely to win them back. Feedback, never a rewrite: the work stays yours.
            </p>
            {freeReview ? (
              <div className="flex flex-wrap items-center gap-md">
                <Link href="/review" className="inline-flex items-center rounded-lg bg-primary text-on-primary px-lg py-sm text-body-lg font-semibold hover:bg-primary/90">
                  Get your first review free
                </Link>
                <Link href="/pro?ref=homepage" className="text-label-lg font-semibold text-primary hover:underline">
                  See everything in Pro →
                </Link>
              </div>
            ) : (
              <Link href="/pro?ref=homepage" className="self-start text-label-lg font-semibold text-primary hover:underline">
                See everything in Pro →
              </Link>
            )}
            {freeReview && <p className="text-label-md text-on-surface-variant">Free account, no card. One free review each, plus one for every friend you invite (up to 3).</p>}
          </div>

          <div className={`${card} p-lg flex flex-col gap-md shadow-xl`}>
            <div className="flex items-start justify-between gap-md">
              <div className="flex flex-col gap-px min-w-0">
                <p className="text-label-sm font-semibold text-on-surface-variant">Maths AA HL IA · Draft 1</p>
                <p className="text-body-md font-semibold text-on-surface">A real review, shared by its author</p>
              </div>
              <p className="shrink-0 font-serif font-bold text-[2.5rem] leading-none text-primary tabular-nums">
                {TOTAL}
                <span className="text-body-lg text-on-surface-variant"> / {MAX}</span>
              </p>
            </div>
            <ul className="grid grid-cols-5 gap-xs" aria-label="Marks by criterion">
              {CRITERIA.map((c) => (
                <li key={c.id} className="flex flex-col items-center gap-px rounded-xl bg-surface-container px-xs py-sm" title={c.name}>
                  <span className="text-label-sm font-bold text-on-surface-variant">{c.id}</span>
                  <span className="text-body-md font-bold text-on-surface tabular-nums">
                    {c.mark}/{c.max}
                  </span>
                </li>
              ))}
            </ul>
            {fix && (
              <div className="flex flex-col gap-xs rounded-2xl border border-outline-variant p-md">
                <div className="flex items-center gap-sm">
                  <span className={`rounded-full px-sm py-px text-label-sm font-bold ${KIND[fix.kind].className}`}>{KIND[fix.kind].label}</span>
                  <span className="text-label-sm text-on-surface-variant">
                    Criterion {fix.criterion} · page {fix.page}
                  </span>
                </div>
                <p className="text-body-md text-on-surface">
                  <mark className="bg-tertiary-container text-on-tertiary-container rounded px-xs">&ldquo;{fix.quote}&rdquo;</mark>
                </p>
                <p className="text-body-md text-on-surface-variant">{fix.comment}</p>
              </div>
            )}
            <div className="flex flex-col gap-xs">
              <p className="text-label-sm font-semibold text-on-surface-variant">Top changes to gain marks</p>
              <ol className="flex flex-col gap-xs">
                {PRIORITIES.map((p, i) => (
                  <li key={p.title} className="flex items-start gap-sm text-body-md text-on-surface">
                    <span className="shrink-0 inline-flex size-6 items-center justify-center rounded-full bg-primary text-on-primary text-label-sm font-bold">{i + 1}</span>
                    {p.title}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        <ul className="grid grid-cols-1 md:grid-cols-3 gap-md">
          {perks.map(({ icon: Icon, title, body }) => (
            <li key={title} className={`${card} p-lg flex flex-col gap-sm`}>
              <Icon size={22} className="text-primary" aria-hidden="true" />
              <p className="text-body-lg font-semibold text-on-surface">{title}</p>
              <p className="text-body-md text-on-surface-variant">{body}</p>
            </li>
          ))}
        </ul>

        <div className="rounded-3xl bg-primary text-on-primary p-lg md:p-xl grid grid-cols-1 md:grid-cols-[1fr_auto] gap-lg items-center">
          {checkoutOpen ? (
            <div className="flex flex-col gap-xs">
              <p className="text-label-md font-bold uppercase tracking-[0.15em] opacity-90">Launch price · free until {campaignEndLabel}</p>
              <p className="font-serif font-bold text-headline-md">
                {tier ? `${euros(tier.price)} a month now` : `From ${euros(lowest)} a month`}
                {next ? `, ${euros(next.price)} at ${next.at} students` : ""}
              </p>
              {tier && payOnce && (
                <p className="text-body-md font-semibold">
                  Or {euros(payOnceTotal(payOnce.months, tier.price))} once, all the way to your {payOnce.label} exams (20% off).
                </p>
              )}
              <p className="text-body-md opacity-90">
                Every student who joins brings the price down for everyone, as low as {euros(lowest)}.{" "}
                {/* A tiny number reads as nobody joining, so it only shows once it's worth showing. */}
                {showJoined(joined) ? `${joined} joined so far. ` : ""}Cancel before {campaignEndLabel} and you pay nothing.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-xs">
              <p className="font-serif font-bold text-headline-md">{PRO_COMING_SOON ? "Be first in on launch day" : `${euros(LIST_PRICE)} a month`}</p>
              <p className="text-body-md opacity-90">
                {PRO_COMING_SOON ? "Join the list and help bring the launch price down for everyone." : "Practice, the Hub and the games stay free."}
              </p>
            </div>
          )}
          {PRO_COMING_SOON ? (
            <div className="rounded-2xl bg-surface-container-lowest p-md text-on-surface">
              <WaitlistForm source="homepage" />
            </div>
          ) : (
            // To the plans on /pro, not straight to checkout: most visitors here have no account
            // yet, and "Start free" alone would read like the sign-up button at the bottom.
            <Link
              href="/pro?ref=homepage#plans"
              className="justify-self-start md:justify-self-end inline-flex items-center rounded-full bg-on-primary text-primary px-xl py-sm text-body-lg font-bold hover:opacity-90"
            >
              {checkoutOpen ? "Start Pro free" : "Get DiplomaPro"}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

export function FinalCta() {
  return (
    <section className="px-md py-24 text-center">
      <div className="max-w-180 mx-auto flex flex-col gap-lg items-center">
        <h2 className="font-serif font-bold text-on-surface text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.05]">Your next test starts here.</h2>
        <p className="text-body-lg text-on-surface-variant">Free practice, a Hub for every subject, and a minute to set up.</p>
        <Link href="/signup" className="rounded-xl bg-primary text-on-primary px-xl py-md text-body-lg font-semibold hover:bg-primary/90">
          Start free
        </Link>
        <p className="text-label-sm text-on-surface-variant">Built by an IB student, for IB students.</p>
      </div>
    </section>
  );
}
