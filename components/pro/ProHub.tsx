import "@/components/design/desk.css";
import "@/components/oral/oral.css";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { DiplomaBroMark } from "@/components/shared/bro/DiplomaBroIcon";
import { hand } from "@/components/home/marked/pen";
import { Paper } from "@/components/design/Paper";
import { card, h2, md, pageTitle, press, sm } from "@/components/design/kit";
import { quiet, solid } from "@/components/oral/ui";
import { sittingState } from "@/components/oral/pages";
import type { BroConversation, ProStatus } from "@/lib/data";
import type { Oral, OralAllowance } from "@/lib/data/supabase/orals";
import type { ReviewAllowance, ReviewProject } from "@/lib/data/supabase/reviews";
import { BRO_PER_MONTH, DAILY_CAPS, ORAL_CAPS, broMonthlyCap, REVIEW_CAPS, dailyCap, limitTier, reviewCap, type UsageMetric } from "@/lib/plans";
import { LIST_PRICE, campaignEndLabel, campaignOpen, euros } from "@/lib/campaign";
import { criteriaFor } from "@/lib/review/criteria";
import { KIND_LABELS } from "@/lib/review/labels";
import { isB } from "@/lib/oral/types";
import { criteriaFor as oralCriteria, range } from "@/lib/oral/report";
import { reportTotal } from "@/lib/review/report";
import { ThemeSwitcher } from "@/components/ThemeSwitcher";
import { ProBroCard } from "./ProBroCard";

// /pro for students who have DiplomaPro, laid out as their desk: the oral
// room first, then the coursework that's been marked and Bro, then what's
// left this month and the plan. Everyone else gets the DiplomaPro page.

const PLAN_LABEL: Record<NonNullable<ProStatus["plan"]>, string> = {
  beta: "Beta",
  trial: "Trial",
  monthly: "Monthly",
  until_exams: "Until your exams",
  one_year: "One year",
  two_year: "Two years",
  unlimited: "Unlimited",
};

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** The mark on a project's latest reviewed draft, e.g. "14–16/20". */
function latestMark(p: ReviewProject): string | null {
  const draft = p.drafts.filter((d) => d.report).sort((a, b) => b.version - a.version)[0];
  if (!draft?.report) return null;
  const criteria = criteriaFor(p.kind, p.subjectId);
  const t = reportTotal(draft.report, criteria ? Object.fromEntries(criteria.criteria.map((c) => [c.id, c.max])) : undefined);
  return `${t.low === t.high ? t.low : `${t.low}–${t.high}`}${t.max ? `/${t.max}` : ""}`;
}

export function ProHub({
  status,
  firstName = "",
  usage,
  broMonth = 0,
  allowance,
  projects,
  chats,
  orals = null,
  oralsLeft = null,
  trial = null,
  planCard = null,
  planUrgent = false,
  campaign = null,
}: {
  /** The launch campaign plan card (saved card, approve a payment, or manage the plan). */
  planCard?: React.ReactNode;
  /** A payment is waiting for them: the plan card comes first. */
  planUrgent?: boolean;
  /** The launch campaign's live counter, while the campaign runs. */
  campaign?: React.ReactNode;
  /** On a trial: card saved (first payment date), or a code/referral trial that can still join. */
  trial?: { kind: "card"; firstPayment: string } | { kind: "other"; canJoin: boolean } | null;
  status: ProStatus;
  firstName?: string;
  usage: Record<UsageMetric, number>;
  /** Bro messages so far this month. */
  broMonth?: number;
  allowance: ReviewAllowance | null;
  projects: ReviewProject[] | null;
  chats: BroConversation[];
  /** Their mock orals, newest first; null before the migration. */
  orals?: Oral[] | null;
  oralsLeft?: OralAllowance | null;
}) {
  const unlimited = status.plan === "unlimited";
  const tier = limitTier(status);
  const month = broMonthlyCap(tier);
  const oral = orals?.[0] ?? null;
  const oralMark = oral?.sittings.find((s) => s.report);

  const left: { label: string; left: number; cap: number | null; when: string }[] = [
    ...(oralsLeft ? [{ label: "Full mock orals", left: oralsLeft.full.left ?? 0, cap: oralsLeft.full.cap, when: `until ${shortDate(oralsLeft.resetsAt)}` }] : []),
    {
      label: "Coursework reviews",
      cap: allowance ? allowance.cap : reviewCap(tier),
      left: Math.max(0, ((allowance ? allowance.cap : reviewCap(tier)) ?? 0) - (allowance?.used ?? 0)),
      when: allowance ? `until ${shortDate(allowance.resetsAt)}` : "this month",
    },
    { label: "Bro messages", cap: dailyCap("bro_message", tier), left: Math.max(0, (dailyCap("bro_message", tier) ?? 0) - usage.bro_message), when: "today" },
    ...(month !== null ? [{ label: "Bro messages", cap: month, left: Math.max(0, month - broMonth), when: "this month" }] : []),
  ];

  return (
    <div className="paper-desk min-h-full">
      <div className="max-w-[1120px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-xl">
        <header className="flex flex-wrap items-end justify-between gap-md">
          <h1 className={pageTitle}>{firstName ? `Your desk, ${firstName}` : "Your DiplomaPro desk"}</h1>
          <a href="#plan" className="text-label-lg text-on-surface-variant hover:text-on-surface">
            {trial?.kind === "card"
              ? `Free trial, first payment ${trial.firstPayment}`
              : `${status.plan ? PLAN_LABEL[status.plan] : "Pro"} plan${status.expiresAt ? ` until ${fmtDate(status.expiresAt)}` : unlimited ? ", no end date" : ""}`}
          </a>
        </header>

        {planUrgent && planCard}

        {/* The oral room */}
        <section className="oral-table overflow-hidden grid md:grid-cols-[1.25fr_1fr] gap-lg p-lg md:p-xl !pb-0" aria-labelledby="hub-oral">
          <div className="flex flex-col items-start gap-md md:pb-xl">
            <h2 id="hub-oral" className="text-[clamp(1.75rem,3.4vw,2.6rem)] leading-[1.1] font-semibold tracking-[-0.03em] text-balance">
              {oral ? oral.issue : "Your examiner is ready when you are."}
            </h2>
            <p className="text-body-lg text-[#c3c7d3] max-w-[30rem] text-pretty">
              {oral
                ? oralMark
                  ? "Marked, with notes on your own sentences. Go again and see if it moves."
                  : isB(oral.course)
                    ? "It's on the table. Four minutes from you, then a real conversation."
                    : "Your texts are on the table. Ten minutes from you, five of questions."
                : "English, French, Spanish or German, Language A or B. Add your texts or a picture, talk, answer real questions, and get it marked on every criterion."}
            </p>
            <span className="flex flex-wrap gap-sm">
              <Link href={oral ? `/oral/${oral.id}` : "/oral"} className={solid}>
                {oral ? "Sit it" : "Set up your oral"}
              </Link>
              {oral && (
                <Link href={oralMark ? `/oral/feedback/${oralMark.id}` : "/oral/new"} className={quiet}>
                  {oralMark ? "Read the feedback" : "New oral"}
                </Link>
              )}
            </span>
            {oral && (
              <Link href="/oral" className="text-label-md font-semibold text-[#c3c7d3] hover:text-white">
                All your orals
              </Link>
            )}
          </div>
          <div className="relative flex flex-col items-center gap-md min-h-[13rem]" aria-hidden="true">
            <DiplomaBroMark size={104} />
            <div className="oral-sheet w-full max-w-[19rem] flex-1 min-h-[8rem] p-md rotate-[1.5deg]">
              {oral && oralMark ? (
                <>
                  <p className="flex items-start justify-between gap-sm">
                    <span className="text-label-md text-[#596177]">Estimated mark</span>
                    <span className={`${hand} text-[#d93a2f] text-[2.6rem] leading-none -rotate-3`}>{sittingState(oralMark)}</span>
                  </p>
                  <ul className="pt-xs">
                    {oralCriteria(oral.course).map((c) => {
                      const m = oralMark.report?.criteria.find((x) => x.id === c.id);
                      return (
                        <li key={c.id} className="flex items-baseline justify-between gap-sm border-t border-[#dfdccf] py-1 text-label-lg">
                          {c.name}
                          <span className={`${hand} text-[#d93a2f] text-[1.35rem] leading-none`}>{m ? range(m.mark_low, m.mark_high) : ""}</span>
                        </li>
                      );
                    })}
                  </ul>
                </>
              ) : (
                <>
                  <p className="text-label-md text-[#596177] truncate">{oral ? oral.extracts[0].by || "Text 1" : "Wilfred Owen"}</p>
                  <p className="oral-lines pt-xs text-[0.85rem] line-clamp-5">{oral ? oral.extracts[0].text.slice(0, 260) : "Bent double, like old beggars under sacks,\nKnock-kneed, coughing like hags, we cursed through sludge"}</p>
                </>
              )}
            </div>
          </div>
        </section>

        {trial?.kind === "other" && trial.canJoin && (
          <Link href="/pro/join" className="rounded-xl border border-primary bg-primary/8 p-lg flex flex-col sm:flex-row sm:items-center gap-md hover:bg-primary/12 transition-colors">
            <span className="flex-1 flex flex-col gap-xs">
              <span className="font-semibold text-on-surface">{campaignOpen() ? "Keep Pro after your trial, with full limits" : "Keep Pro, with full limits from today"}</span>
              <span className="text-body-md text-on-surface-variant">
                {campaignOpen() ? `Join in the launch campaign: free until ${campaignEndLabel}, then the launch price.` : `From ${euros(LIST_PRICE)} a month, or once until your exams. Cancel any time.`}
              </span>
            </span>
            <span className={`${press} ${sm} self-start sm:self-center`}>
              Join Pro <ChevronRight size={16} aria-hidden="true" />
            </span>
          </Link>
        )}

        <div className="grid gap-lg lg:grid-cols-[1.15fr_1fr] items-stretch">
          {/* Coursework: the marked pile */}
          <Paper as="section" raised className="py-lg pr-lg flex flex-col gap-md" aria-labelledby="hub-review">
            <h2 id="hub-review" className={h2}>
              Coursework
            </h2>
            {projects && projects.length > 0 ? (
              <ul className="flex flex-col">
                {projects.slice(0, 4).map((p) => {
                  const mark = latestMark(p);
                  const marking = p.drafts.some((d) => d.status === "marking");
                  return (
                    <li key={p.id} className="border-b border-outline-variant last:border-0">
                      <Link href={`/review/${p.id}`} className="group flex items-center gap-md py-sm min-h-[3.75rem]">
                        <span className="flex-1 min-w-0">
                          <span className="block truncate text-body-lg font-medium text-on-surface group-hover:text-primary">{p.title}</span>
                          <span className="block text-label-md text-on-surface-variant">
                            {KIND_LABELS[p.kind]}
                            {p.drafts.length > 0 ? `, draft ${p.drafts.length}` : ""}
                          </span>
                        </span>
                        {mark ? (
                          <span className={`${hand} text-pen text-[2rem] leading-none tabular-nums shrink-0`}>{mark}</span>
                        ) : (
                          <span className="text-label-md text-on-surface-variant shrink-0">{marking ? "Being marked" : p.drafts.length ? "Not marked yet" : "Add a draft"}</span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-body-md text-on-surface-variant">Upload a draft of your IA, EE or TOK. It comes back with a mark for each criterion and comments on the exact lines.</p>
            )}
            <div className="mt-auto flex flex-wrap items-center gap-md">
              <Link href="/review/new" className={`${press} ${md}`}>
                <Plus size={17} aria-hidden="true" /> {projects?.length ? "New project" : "Upload a draft"}
              </Link>
              {!!projects?.length && (
                <Link href="/review" className="text-label-lg font-semibold text-primary hover:underline">
                  See them all
                </Link>
              )}
            </div>
          </Paper>

          <ProBroCard chats={chats.map((c) => ({ id: c.id, title: c.title || "Chat" }))} />
        </div>

        {/* What's left */}
        <section className="flex flex-col gap-md" aria-labelledby="hub-left">
          <div>
            <h2 id="hub-left" className={h2}>
              What you have left
            </h2>
            <p className="text-body-md text-on-surface-variant">Practice from the question bank never runs out.</p>
          </div>
          <dl className={`${card} grid sm:grid-cols-2 ${left.length > 3 ? "lg:grid-cols-4" : "lg:grid-cols-3"} overflow-hidden`}>
            {left.map((l, i) => (
              <div key={i} className="p-lg flex flex-col-reverse justify-end gap-0.5 shadow-[0_0_0_0.5px_var(--color-outline-variant)]">
                <dt className="text-label-lg text-on-surface-variant">
                  {l.label} {l.cap === null ? "" : l.when}
                </dt>
                <dd className={`text-[2.25rem] leading-none font-semibold tracking-[-0.03em] tabular-nums ${l.cap !== null && l.left === 0 ? "text-on-surface-variant" : "text-on-surface"}`}>
                  {l.cap === null ? "No limit" : l.left}
                  {l.cap !== null && <span className="text-body-lg font-medium text-on-surface-variant"> of {l.cap}</span>}
                </dd>
              </div>
            ))}
          </dl>
          {tier === "trial" && (
            <p className="text-body-md text-on-surface-variant max-w-[46rem]">
              These are trial limits. {trial?.kind === "card" ? `From your first payment on ${trial.firstPayment} you get ` : "Full Pro gives you "}
              <span className="font-semibold text-on-surface">
                {ORAL_CAPS.pro.full} full orals and {REVIEW_CAPS.pro} coursework reviews a month, and {DAILY_CAPS.bro_message.pro} Bro messages a day
              </span>{" "}
              (up to {BRO_PER_MONTH} a month).
            </p>
          )}
        </section>

        {/* The plan */}
        <section id="plan" className="scroll-mt-24 flex flex-col gap-md" aria-label="Your plan">
          {!planUrgent && planCard}
          {campaign}
        </section>

        {/* The menu's own picker, right here: there is no settings page. */}
        <div className="flex flex-wrap items-center gap-md">
          <ThemeSwitcher popoverAlign="left" />
          <span className="text-body-md font-semibold text-on-surface">Midnight theme and backgrounds</span>
        </div>

        <p className="flex flex-wrap items-center gap-x-lg gap-y-sm text-body-md text-on-surface-variant">
          Also yours:
          <Link href="/practice" className="font-semibold text-on-surface hover:text-primary">
            Sets you can schedule
          </Link>
          <Link href="/bro/memory" className="font-semibold text-on-surface hover:text-primary">
            What Bro remembers
          </Link>
        </p>
      </div>
    </div>
  );
}
