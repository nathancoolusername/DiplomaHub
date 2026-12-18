import { type ReactNode } from "react";
import { card, eyebrow, h2, press } from "@/components/design/kit";
import Link from "next/link";
import { CalendarDays, Crosshair, FileText, Flag, Library, Lightbulb, ListChecks, Sparkles, TrendingUp, Users } from "lucide-react";
import { WaitlistForm } from "@/components/pro/WaitlistForm";
import { PRO_COMING_SOON } from "@/lib/plans";
import { LIST_PRICE, TIERS, campaignEndLabel, campaignOpen, currentTier, euros, nextTier, payOnceTotal, showJoined } from "@/lib/campaign";
import { getCampaignJoined, getNextPayOnceSession } from "@/lib/data/supabase/campaign";
import { CRITERIA, KIND, MAX, PRIORITIES, TOTAL } from "@/components/pro/sample-review-data";
import { getHomepageStats } from "@/app/lib/actions/site-stats";
import { getFeaturedResources } from "@/app/lib/actions/resources";
import { getQuickCheckSubjects } from "@/lib/marketing/quick-check";
import { getPracticeQuestionCount } from "@/lib/marketing/stats";
import { PaperStackCheck } from "@/components/home/marked/PaperStackCheck";
import { PaperFan, type FanPaper } from "@/components/home/marked/PaperFan";
import { hand, vars } from "@/components/home/marked/pen";
import { PenCircle } from "@/components/home/marked/PenCircle";
import { FortyFiveMark } from "@/components/forty-five/FortyFiveMark";
import { Avatar } from "@/components/avatar";
import { TESTIMONIALS } from "@/components/pro/landing/testimonial-quotes";
import { getTestimonialAvatars } from "@/lib/data/supabase/testimonials";
import { getPublicAmbassadors } from "@/lib/ambassadors";
import { Face } from "./AmbassadorsSection";

// The signed-out homepage, led by practice: "Find your lost marks. Win them back." Everything here is
// the same for every visitor (the page is static), so the numbers that
// aren't real counts are labelled as samples. Wrapped is in ./WrappedSection.tsx.

// The shared design kit (components/design/kit.ts), re-exported for the other homepage sections.
export { card, eyebrow, h2, press };

export async function Hero({ freeReview = false }: { freeReview?: boolean }) {
  const [subjects, statsResult, questions, ambassadors] = await Promise.all([
    getQuickCheckSubjects(),
    getHomepageStats(),
    getPracticeQuestionCount().catch(() => 0),
    getPublicAmbassadors().catch(() => []),
  ]);
  // Real student faces for "Made by IB students": ambassadors with a photo first.
  const faces = [...ambassadors].sort((a, b) => Number(!!b.avatarUrl) - Number(!!a.avatarUrl)).slice(0, 4);
  const st = statsResult.success ? statsResult.data : null;
  const facts = [
    st ? `${st.userCount.toLocaleString("en-GB")} IB students` : null,
    questions > 0 ? `${questions.toLocaleString("en-GB")} questions` : null,
    "free",
  ].filter(Boolean);
  const chip = "inline-flex items-center gap-xs text-label-md text-on-surface-variant hover:text-on-surface";
  return (
    <section className="px-md pt-16 md:pt-24 pb-20 overflow-x-clip">
      <div className="max-w-[1120px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-xl items-center">
        <div className="flex flex-col gap-lg text-center lg:text-left items-center lg:items-start">
          <a href="#home-students" className="dm-rise group inline-flex items-center gap-sm text-label-lg font-semibold text-on-surface">
            {faces.length > 0 && (
              <span className="flex -space-x-2" aria-hidden="true">
                {faces.map((a) => (
                  <Face key={a.userId} a={a} size={26} ring />
                ))}
              </span>
            )}
            <span>
              Made by IB students, <span className="text-pen">for IB students</span>
            </span>
            <span className="text-on-surface-variant transition-transform group-hover:translate-x-0.5" aria-hidden="true">
              →
            </span>
          </a>
          <h1 className="text-[clamp(2.5rem,4.8vw,3.9rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-on-surface">
            <span className="dm-rise block">
              Find your <PenCircle>lost marks.</PenCircle>
            </span>
            <span className="dm-rise block text-on-surface-variant/70" style={vars({ "--d": "120ms" })}>
              Win them back.
            </span>
          </h1>
          <p className="dm-rise text-body-lg text-on-surface-variant max-w-110" style={vars({ "--d": "220ms" })}>
            IB-style questions, marked like an examiner would. Then practice aimed at exactly what you dropped, before each test on your Hub.
          </p>
          <div className="dm-rise flex flex-wrap items-center justify-center lg:justify-start gap-lg" style={vars({ "--d": "320ms" })}>
            <Link href="/signup" className={`${press} px-lg py-2.5 text-body-md`}>
              Start practising free
            </Link>
            <a href="#try-it" className="text-body-md font-semibold text-on-surface hover:text-primary">
              Try a question →
            </a>
          </div>
          <p className="dm-rise text-label-md text-on-surface-variant/80" style={vars({ "--d": "420ms" })}>
            {facts.join(" · ")}
          </p>
          {/* The daily games, and DiplomaPro: quiet links, not buttons. */}
          <div className="dm-rise flex flex-wrap justify-center lg:justify-start gap-x-lg gap-y-xs" style={vars({ "--d": "500ms" })}>
            <Link href="/forty-five" prefetch={false} className={chip}>
              <FortyFiveMark /> Forty-Five, today&apos;s puzzle
            </Link>
            <Link href="/flags" prefetch={false} className={chip}>
              <Flag size={14} aria-hidden="true" /> Flags sprint
            </Link>
            <a href="#home-rooms" className={`${chip} !text-primary`}>
              <Users size={14} aria-hidden="true" /> Rooms, for your whole class
            </a>
            {freeReview ? (
              <Link href="/review" className={`${chip} !text-primary`}>
                <Sparkles size={14} aria-hidden="true" /> First IA review free
              </Link>
            ) : (
              <a href="#pro" className={chip}>
                <Sparkles size={14} aria-hidden="true" /> DiplomaPro,{" "}
                {PRO_COMING_SOON || !campaignOpen() ? "IA, EE and TOK reviews" : `free until ${campaignEndLabel}`}
              </a>
            )}
          </div>
        </div>
        <div id="try-it" className="scroll-mt-24 w-full max-w-[560px] mx-auto lg:max-w-none flex flex-col gap-sm">
          <PaperStackCheck subjects={subjects} />
          <p className="text-center text-label-sm text-on-surface-variant/80 pt-sm">
            Written for DiplomaHub in the style of IB papers. Not affiliated with the IB.
          </p>
        </div>
      </div>
    </section>
  );
}

/** "Every subject, marked the same way": a real question from five subjects, fanned out with sample marks. */
export async function MarkedFan() {
  const subjects = await getQuickCheckSubjects();
  const share = [1, 0.5, 0.8, 1, 0.7];
  const papers: FanPaper[] = subjects
    .filter((s) => s.questions.length > 0)
    .slice(0, 5)
    .map((s, i) => {
      // A short, worded question reads best at card size: skip maths where we can.
      const worded = (x: (typeof s.questions)[number]) => !`${x.question.stemMd} ${x.question.parts[0]?.textMd ?? ""}`.includes("$");
      const q =
        s.questions.find((x) => x.question.totalMarks > 1 && worded(x)) ?? s.questions.find(worded) ?? s.questions[0];
      const marks = q.question.totalMarks;
      const text = [q.question.stemMd, q.question.parts[0]?.textMd].filter(Boolean).join(" ");
      return { id: q.question.id, subject: s.label, topic: q.topic, text, marks, got: Math.max(0, Math.round(marks * share[i])) };
    });
  if (papers.length < 3) return null;
  return (
    <section className="overflow-hidden border-t border-outline-variant pb-8 sm:pb-16">
      <div className="max-w-[1120px] mx-auto px-md pt-20 flex flex-col items-center text-center gap-sm">
        <h2 className={h2}>Every subject, marked the same way.</h2>
        <p className="text-body-md text-on-surface-variant max-w-120">
          A mark for every point the markscheme gives, the reason for each one, and the exact place you lost them. Sample marks shown.
        </p>
      </div>
      <div className="mt-lg">
        <PaperFan papers={papers} />
      </div>
    </section>
  );
}

export function Loop() {
  const steps: { icon: ReactNode; name: string; body: string; link?: { href: string; label: string } }[] = [
    { icon: <CalendarDays size={16} />, name: "Plan", body: "Add your tests, mocks and IA deadlines to the Hub, with study sessions placed before each one." },
    { icon: <ListChecks size={16} />, name: "Practise", body: "Short sets on exactly the topics that test covers, not \"revise everything\". On screen or printed." },
    { icon: <Crosshair size={16} />, name: "Find", body: "Every marked set shows exactly where the marks went, and a strength map shows every topic." },
    {
      icon: <TrendingUp size={16} />,
      name: "Improve",
      body: "Log every test and mock, and watch each subject climb, with your grade and the boundaries beside it.",
      link: { href: "/progress", label: "See Progress" },
    },
  ];
  return (
    <section className="px-md py-20 bg-surface-container-low">
      <div className="max-w-[1120px] mx-auto flex flex-col gap-xl">
        <div className="text-center flex flex-col gap-sm">
          <p className={eyebrow}>How it works</p>
          <h2 className={h2}>Add a test. Practise before it. Watch the grade climb.</h2>
        </div>
        <ol className="grid md:grid-cols-2 lg:grid-cols-4 gap-x-lg gap-y-xl">
          {steps.map((s, i) => (
            <li key={s.name} className="border-t-2 border-on-surface pt-md flex flex-col gap-sm">
              <span className="flex items-center gap-sm text-label-md font-semibold text-primary tabular-nums">
                {String(i + 1).padStart(2, "0")}
                <span className="text-on-surface-variant" aria-hidden="true">
                  {s.icon}
                </span>
              </span>
              <h3 className="font-semibold tracking-[-0.01em] text-headline-md text-on-surface">{s.name}</h3>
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

const RESOURCE_TYPES = ["Subject notes", "IA exemplars", "EE exemplars", "TOK exemplars", "Guides", "Templates"];

/** The library: every subject, including the ones practice doesn't cover yet. Real counts and real featured resources. */
export async function LibrarySection() {
  const [statsResult, featuredResult] = await Promise.all([getHomepageStats(), getFeaturedResources(3)]);
  const stats = statsResult.success ? statsResult.data : null;
  const featured = featuredResult.success ? featuredResult.data : [];
  return (
    <section className="px-md py-20 bg-surface-container-low">
      <div className="max-w-[1120px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-xl items-center">
        <div className="flex flex-col gap-md">
          <p className={eyebrow}>The library</p>
          <h2 className={h2}>Practice is growing subject by subject. Resources already cover every one.</h2>
          <p className="text-body-lg text-on-surface-variant">
            {`${stats ? `${stats.resourceCount}+` : "Hundreds of"} notes, exemplar IAs, EEs and TOK essays and guides, shared by IB students across ${
              stats ? stats.subjectCount : "every"
            } subjects. And they're where you need them: open any deadline on your Hub and the matching resources are right there.`}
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
          <div className={`${card} relative p-lg pl-14 flex flex-col gap-md shadow-[0_18px_40px_-24px_rgb(12_18_34/0.25)]`}>
            <span className="absolute top-0 bottom-0 left-10 w-px bg-margin" aria-hidden="true" />
            <div className="flex items-center gap-sm">
              <span className="w-10 h-10 rounded-lg bg-on-surface text-surface flex items-center justify-center" aria-hidden="true">
                <Library size={18} />
              </span>
              <div className="flex-1">
                <p className="text-body-md font-semibold text-on-surface">Popular in the library</p>
                <p className="text-label-sm text-on-surface-variant">Shared by IB students, free to everyone</p>
              </div>
            </div>
            <ul className="flex flex-col border-t border-outline-variant">
              {featured.map((r) => (
                <li key={r.id} className="border-b border-outline-variant">
                  <Link href={`/resources/${r.id}`} className="group flex items-center gap-sm py-sm">
                    <span className="flex-1 min-w-0">
                      <span className="block text-body-md font-semibold text-on-surface truncate group-hover:text-primary">{r.title}</span>
                      <span className="block text-label-sm text-on-surface-variant">
                        {r.type_tag} · {r.subject_tag}
                      </span>
                    </span>
                    {r.download_count > 0 && <span className="text-label-sm text-on-surface-variant tabular-nums">{r.download_count} downloads</span>}
                    <span className="text-label-md font-semibold text-primary">Open →</span>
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
      <div className="max-w-[1120px] mx-auto flex flex-col gap-xl">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-xl items-center">
          <div className="flex flex-col gap-md">
            <p className={eyebrow}>{PRO_COMING_SOON ? "DiplomaPro · coming soon" : "DiplomaPro"}</p>
            <h2 className={h2}>
              Practice stays free.
              <br />
              <span className="text-primary">Pro marks your IA like a moderator would.</span>
            </h2>
            <p className="text-body-lg text-on-surface-variant">
              <span className="font-semibold text-on-surface">The most detailed coursework reviewer in the world.</span> Upload a draft of your IA, EE or TOK and get a mark for every criterion with the reasons, comments on the exact lines that cost you marks, and the three
              changes most likely to win them back. Feedback, never a rewrite: the work stays yours. Your drafts stay private too: never published, never sent to plagiarism
              checkers.
            </p>
            {freeReview ? (
              <div className="flex flex-wrap items-center gap-md">
                <Link href="/review" className={`${press} px-lg py-2.5 text-body-md`}>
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

          {/* The review as a marked paper: margin line, marks in red pen. */}
          <div className={`${card} relative p-lg pl-14 flex flex-col gap-md shadow-[0_18px_40px_-24px_rgb(12_18_34/0.25)]`}>
            <span className="absolute top-0 bottom-0 left-10 w-px bg-margin" aria-hidden="true" />
            <div className="flex items-start justify-between gap-md">
              <div className="flex flex-col gap-px min-w-0">
                <p className="text-label-sm font-semibold text-on-surface-variant">Maths AA HL IA · Draft 1</p>
                <p className="text-body-md font-semibold text-on-surface">An excerpt from a real review, shared by its author</p>
              </div>
              <p className={`shrink-0 ${hand} text-[2.75rem] leading-none text-pen -rotate-3`}>
                {TOTAL}/{MAX}
              </p>
            </div>
            <ul className="grid grid-cols-5 gap-xs" aria-label="Marks by criterion">
              {CRITERIA.map((c) => (
                <li key={c.id} className="flex flex-col items-center gap-px rounded-lg border border-outline-variant px-xs py-sm" title={c.name}>
                  <span className="text-label-sm font-semibold text-on-surface-variant">{c.id}</span>
                  <span className={`${hand} text-[1.35rem] leading-none text-pen`}>
                    {c.mark}/{c.max}
                  </span>
                </li>
              ))}
            </ul>
            {fix && (
              <div className="flex flex-col gap-xs rounded-lg border border-outline-variant p-md">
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
                    <span className="shrink-0 w-5 text-label-md font-semibold text-primary tabular-nums">{i + 1}.</span>
                    {p.title}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>

        <StudentQuotes />

        <ul className="grid grid-cols-1 md:grid-cols-3 gap-x-lg gap-y-lg">
          {perks.map(({ icon: Icon, title, body }) => (
            <li key={title} className="border-t border-outline-variant pt-md flex flex-col gap-xs">
              <Icon size={18} className="text-primary" aria-hidden="true" />
              <p className="text-body-lg font-semibold text-on-surface">{title}</p>
              <p className="text-body-md text-on-surface-variant">{body}</p>
            </li>
          ))}
        </ul>

        <div className="rounded-xl bg-primary text-on-primary p-lg md:p-xl grid grid-cols-1 md:grid-cols-[1fr_auto] gap-lg items-center">
          {checkoutOpen ? (
            <div className="flex flex-col gap-xs">
              <p className="text-label-md font-bold opacity-90">Launch price · free until {campaignEndLabel}</p>
              <p className="font-semibold tracking-[-0.01em] text-headline-md">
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
              <p className="font-semibold tracking-[-0.01em] text-headline-md">{PRO_COMING_SOON ? "Be first in on launch day" : `${euros(LIST_PRICE)} a month`}</p>
              <p className="text-body-md opacity-90">
                {PRO_COMING_SOON ? "Join the list and help bring the launch price down for everyone." : "Practice, the Hub and the games stay free."}
              </p>
            </div>
          )}
          {PRO_COMING_SOON ? (
            <div className="rounded-lg bg-surface-container-lowest p-md text-on-surface">
              <WaitlistForm source="homepage" />
            </div>
          ) : (
            // To the plans on /pro, not straight to checkout: most visitors here have no account
            // yet, and "Start free" alone would read like the sign-up button at the bottom.
            <Link
              href="/pro?ref=homepage#plans"
              className="justify-self-start md:justify-self-end inline-flex items-center rounded-lg bg-on-primary text-primary px-xl py-sm text-body-lg font-semibold shadow-[0_2px_0_rgb(0_0_0/0.28)] active:translate-y-px hover:opacity-95"
            >
              {checkoutOpen ? "Start Pro free" : "Get DiplomaPro"}
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * The real student quotes from /pro (components/pro/landing/testimonial-quotes.ts),
 * in their own words, with their current profile pictures. Placeholders never
 * show here, even in development, so this only ever shows real people.
 */
async function StudentQuotes() {
  const list = TESTIMONIALS.filter((t) => !t.placeholder).slice(0, 3);
  if (list.length === 0) return null;
  const avatars = await getTestimonialAvatars(list.flatMap((t) => (t.userId ? [t.userId] : []))).catch(() => new Map<string, string>());
  return (
    <ul className="grid grid-cols-1 md:grid-cols-3 gap-md" aria-label="What students say">
      {list.map((t) => (
        <li key={t.name}>
          <figure className={`${card} relative h-full p-lg pl-12 flex flex-col gap-md justify-between`}>
            <span className="absolute top-0 bottom-0 left-8 w-px bg-margin" aria-hidden="true" />
            <span className={`absolute left-2.5 top-md ${hand} text-[2.25rem] leading-none text-pen`} aria-hidden="true">
              &ldquo;
            </span>
            <blockquote className="text-body-lg text-on-surface leading-snug">{t.quote}</blockquote>
            <figcaption className="flex items-center gap-sm">
              <Avatar src={t.userId ? (avatars.get(t.userId) ?? null) : null} name={t.name} size={36} className="!rounded-[50%]" />
              <span className="flex flex-col min-w-0">
                <span className="text-body-md font-semibold text-on-surface truncate">{t.name}</span>
                {t.detail && <span className="text-label-sm text-on-surface-variant truncate">{t.detail}</span>}
              </span>
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}

export function FinalCta() {
  return (
    <section className="px-md py-24 text-center bg-surface-container-low">
      <div className="max-w-180 mx-auto flex flex-col gap-lg items-center">
        <h2 className="font-semibold tracking-[-0.035em] text-on-surface text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.05]">
          Your <PenCircle delay={300}>next test</PenCircle> starts here.
        </h2>
        <p className="text-body-lg text-on-surface-variant">Free practice, a Hub for every subject, and a minute to set up.</p>
        <Link href="/signup" className={`${press} px-xl py-sm text-body-lg`}>
          Start free
        </Link>
        <p className="text-label-sm text-on-surface-variant">
          Built by an IB student, for IB students. Also as an app:{" "}
          <Link href="/app" prefetch={false} className="font-semibold text-primary hover:underline">
            add it to your home screen
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
