"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy } from "lucide-react";
import { PRO_ORALS_PER_MONTH } from "@/lib/plans";
import { AskParentButton } from "./AskParentButton";

/**
 * "Why it's worth it": the case for DiplomaPro written for a parent, with one
 * button to copy it as plain text. Facts only; nothing should promise grades.
 *
 * With `payUrl` (a signed-in student while sign-up is open) the main button
 * sends a parent the student's own payment link (lib/stripe/parent-link.ts)
 * with these reasons under it. `audience="parent"` is the version on that
 * link's page, for the parent: no buttons.
 */

export type ParentPitchProps = {
  /** Price a month, e.g. "€8.99": the launch price, or the normal one after the campaign. */
  price: string;
  /** Price everyone pays once the lowest tier is reached, e.g. "€6.99". */
  lowestPrice: string;
  /** "4 January": the free trial ends and the first payment is taken. Null after the campaign: they pay on joining. */
  endDate: string | null;
  reviewsPerMonth: number;
  /** Checkout is open; otherwise it's the waitlist. */
  checkoutOpen: boolean;
  /** The student's "pay for me" link, for a parent to open without an account. */
  payUrl?: string | null;
  audience?: "student" | "parent";
  /** The student is in the MYP: the first reasons are about the MYP, not the IA, EE and TOK. */
  myp?: boolean;
};

/** For MYP students, in place of the two coursework reasons (the IA/EE/TOK ones). */
const MYP_REASONS: { title: string; text: string }[] = [
  {
    title: "Built for IB students, from the MYP on",
    text: "Hints on practice questions, weeks planned around tests and deadlines, and a study partner that knows how the IB marks, the habits that carry into the Diploma.",
  },
  {
    title: "Personal Project review is on its way",
    text: "Every MYP student finishes with a Personal Project, which the IB checks. A review that levels the report on each criterion, with what to fix first, comes to DiplomaPro next. Everything else is there today.",
  },
];

function reasons(p: ParentPitchProps): { title: string; text: string }[] {
  const all = dpReasons(p);
  // MYP: swap the coursework and oral reasons for the MYP ones.
  return p.myp ? [...MYP_REASONS, ...all.slice(3)] : all;
}

function dpReasons(p: ParentPitchProps): { title: string; text: string }[] {
  return [
    {
      title: "Coursework is a big part of the IB grade",
      text: "The IAs count for roughly 20–30% of each subject's final grade, and the Extended Essay and TOK decide up to 3 extra diploma points. These are marks you can still win before the exams.",
    },
    {
      title: "Teachers can only give feedback once",
      text: `IB rules let a teacher comment on one draft of each piece. DiplomaPro marks every draft against the official IB criteria, a mark per criterion with the reasons and comments on the exact lines to fix, ${p.reviewsPerMonth} times a month.`,
    },
    {
      title: "The language oral is one attempt",
      text: `The individual oral counts for 20 to 30% of a language grade, and it happens once. DiplomaPro runs the real thing out loud, up to ${PRO_ORALS_PER_MONTH} times a month, in English, French, Spanish or German: the student presents, an examiner asks questions, and every criterion gets a mark.`,
    },
    {
      title: "Cheaper than one hour of tutoring",
      text: `${p.price} a month${p.endDate ? ` at the launch price, dropping to as low as ${p.lowestPrice} as more students join` : ""}. Paying once until the exams is 20% cheaper${p.endDate ? " again" : ""}. A private IB tutor usually costs more than that for a single hour.`,
    },
    {
      title: "Help at 11pm, not just in class",
      text: "Stuck on a practice question at night? It sees the question, the working and the markscheme, and gives hints first so the thinking is still done by the student. Practice done on paper can be marked from a photo.",
    },
    {
      title: "It never writes the work",
      text: "It's built around academic integrity: it gives feedback and hints, never essays or answers to copy. The work handed in stays the student's own.",
    },
    {
      title: "Less last-minute cramming",
      text: "Give it the test dates and it plans study sessions on the calendar in the weeks before, each one opening the right practice set.",
    },
    {
      title: p.checkoutOpen && !p.endDate ? "No long commitment" : "No risk to try",
      text: p.checkoutOpen && !p.endDate
        ? "Monthly can be cancelled any time, in two clicks. Paying once until the exams never renews. And there are 14 days to change your mind after joining."
        : p.checkoutOpen
        ? `It's free until ${p.endDate}. Cancel before then and nothing is paid, and it can be cancelled any time after.`
        : "Joining the list costs nothing, and once it opens there's a free trial before any payment. It can be cancelled any time.",
    },
  ];
}

function asText(p: ParentPitchProps, url: string): string {
  return [
    "Why DiplomaPro is worth it",
    "",
    ...reasons(p).flatMap((r) => [`• ${r.title}: ${r.text}`, ""]),
    `More here: ${url}`,
  ].join("\n");
}

export function ParentPitch(props: ParentPitchProps) {
  const [copied, setCopied] = useState(false);
  const list = reasons(props);
  const forParent = props.audience === "parent";
  const payUrl = forParent ? null : (props.payUrl ?? null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText(props, `${window.location.origin}/pro`));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the reasons are still on the page */
    }
  };

  return (
    <section id="parents" className="scroll-mt-24 rounded-xl bg-surface-container-low p-lg md:p-xl flex flex-col gap-lg" aria-labelledby="parents-heading">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-md">
        <div className="flex flex-col gap-xs">
          <h2 id="parents-heading" className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">
            {forParent ? "Why it\u2019s worth it" : "For your parents: why it\u2019s worth it"}
          </h2>
          {!forParent && (
            <p className="text-body-md text-on-surface-variant">
              {payUrl
                ? "No card of your own? Send a parent your link: they add their card for your Pro, no account needed, and see these reasons on the page."
                : "Asking someone else to pay? Show them this, or copy it and send it."}
            </p>
          )}
        </div>
        {!forParent && (
          <div className="self-start sm:self-auto shrink-0 flex flex-wrap gap-sm">
            {payUrl && (
              <AskParentButton
                payUrl={payUrl}
                endDate={props.endDate}
                price={props.price}
                myp={props.myp}
                className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-lg py-sm font-bold hover:opacity-90 cursor-pointer"
              />
            )}
            <button
              type="button"
              onClick={copy}
              className={`inline-flex items-center gap-xs rounded-lg px-lg py-sm font-bold cursor-pointer ${
                payUrl ? "border border-outline-variant text-on-surface hover:bg-surface-container" : "bg-primary text-on-primary hover:opacity-90"
              }`}
            >
              {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
              {copied ? "Copied" : payUrl ? "Copy just the reasons" : "Copy for your parents"}
            </button>
          </div>
        )}
      </div>
      <ReasonList list={forParent ? list : list.slice(0, 3)} from={1} />
      {/* On the student's pages: three reasons, the rest a tap away. The parent's own page shows them all. */}
      {!forParent && (
        <details className="group">
          <summary className="inline-flex items-center gap-xs min-h-11 cursor-pointer list-none text-body-md font-semibold text-primary [&::-webkit-details-marker]:hidden">
            {list.length - 3} more reasons
            <ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="pt-sm">
            <ReasonList list={list.slice(3)} from={4} />
          </div>
        </details>
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? "Copied" : ""}
      </span>
    </section>
  );
}

function ReasonList({ list, from }: { list: { title: string; text: string }[]; from: number }) {
  return (
    <ol start={from} className="grid sm:grid-cols-2 lg:grid-cols-3 gap-md">
      {list.map((r, i) => (
        <li key={r.title} className="rounded-lg bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-xs">
          <span className="font-semibold tracking-[-0.02em] text-headline-sm text-primary tabular-nums leading-none">{from + i}</span>
          <h3 className="font-semibold text-on-surface">{r.title}</h3>
          <p className="text-body-md text-on-surface-variant">{r.text}</p>
        </li>
      ))}
    </ol>
  );
}
