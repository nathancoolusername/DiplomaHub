import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { links } from "@/lib/practice/links";

// The questions students (and parents) ask before paying, answered on /pro.
// Facts only: nothing here should promise grades.

type Props = {
  /** Free until then; null after the launch campaign, when joining means paying today. */
  endDate: string | null;
  price: string;
  lowestPrice: string;
  reviewsPerMonth: number;
  broPerDay: number;
  trialBroPerDay: number;
  trialReviews: number;
  checkoutOpen: boolean;
};

export function ProFaq(p: Props) {
  const items: { q: string; a: React.ReactNode }[] = [
    {
      q: "When do I pay?",
      a: p.checkoutOpen && !p.endDate ? (
        <>
          Today, when you join, and DiplomaPro starts right away. Monthly is {p.price}, then the same on that day each month until you cancel. Until your exams is one
          payment and never renews. If you change your mind in the first 14 days, write to us (see section 8.6 of our{" "}
          <Link href="/legal/terms-of-service#diplomapro" className="font-semibold text-primary hover:underline">
            terms
          </Link>
          ).
        </>
      ) : p.checkoutOpen ? (
        <>
          Nothing today. On {p.endDate} you&apos;re charged the final launch price, which is never more than {p.price} a month and drops to as low as {p.lowestPrice} as
          more students join. Cancel before {p.endDate} and you pay nothing at all.
        </>
      ) : (
        <>There&apos;s a free trial before any payment, and you can cancel before it ends without paying anything.</>
      ),
    },
    {
      q: "Monthly or until my exams?",
      a: (
        <>
          Monthly is the same price each month and you can cancel any time. Until your exams is one payment for every month up to your exam session, 20% cheaper, and it
          simply ends after your exams: no renewal, nothing to cancel.
        </>
      ),
    },
    {
      q: "How do I cancel?",
      a: (
        <>
          From DiplomaPro → Your plan, in two clicks. On the monthly plan you keep Pro until the end of the month you&apos;ve paid for.
        </>
      ),
    },
    {
      q: "Will Bro write my IA or EE for me?",
      a: (
        <>
          No. Bro is built around academic integrity: it marks your drafts, explains where marks are lost and gives hints on questions, but it never writes essays or
          answers to copy. What you hand in stays your own work.
        </>
      ),
    },
    {
      q: "How good are the coursework reviews?",
      a: (
        <>
          Each draft is marked against the official IB criteria for your subject, with a mark and reasons for every criterion, usually 15 to 24 comments pinned to the exact lines, and
          the changes most likely to gain marks. On 14 samples the IB published with their examiners&apos; marks, Bro was within 1 mark on 12. It&apos;s still an estimate to help you redraft: your teacher and IB moderation decide the real mark. You get{" "}
          {p.reviewsPerMonth} reviews a month, in any mix of IA, EE and TOK.
        </>
      ),
    },
    {
      q: "Could uploading my IA get it flagged for plagiarism?",
      a: (
        <>
          No. Checkers like Turnitin only match your work against their own database: public web pages, published sources and work submitted to them. Your drafts are
          stored privately, only you can open them, and they&apos;re never published, never sent to a plagiarism checker and never used to train AI. Delete a draft and
          its file goes with it. Just don&apos;t post your own IA publicly anywhere, here or elsewhere, before you submit it.
        </>
      ),
    },
    {
      q: "What stays free?",
      a: (
        <>
          All of the practice: unlimited IB-style questions marked against the markscheme, PDFs, Progress, the Hub calendar, the resource library and the games.{" "}
          <Link href={links.practice()} className="font-semibold text-primary hover:underline">
            Start practising
          </Link>
          .
        </>
      ),
    },
    // After the campaign there's no free trial to explain.
    ...(p.endDate ? [{
      q: "Is anything limited during the free trial?",
      a: (
        <>
          Until {p.endDate} you get {p.trialBroPerDay} Bro messages a day and {p.trialReviews} coursework review. Full limits ({p.broPerDay} messages a day,{" "}
          {p.reviewsPerMonth} reviews a month) start with your first payment.
        </>
      ),
    }] : []),
    {
      q: "Can my parents pay?",
      a: (
        <>
          Yes. Tap &ldquo;Ask a parent to pay&rdquo; under either plan: it sends them your own link, where they pay for your Pro without making an account.
        </>
      ),
    },
    {
      q: "I'm in the MYP. Can I get DiplomaPro?",
      a: (
        <>
          Yes, the whole package. A parent pays: on the join page you&apos;ll be asked if a parent is okay with it, and you can send them your link. Personal
          Project and ePortfolio reviews come to Pro next; until then reviews cover the IA, EE and TOK. See{" "}
          <a href="/myp" className="font-semibold text-primary hover:underline">
            DiplomaHub for the MYP
          </a>
          .
        </>
      ),
    },
    {
      q: "What does Bro remember about me?",
      a: <>Your subjects, what you find hard, how you like to study and what&apos;s coming up. You can see, edit or delete all of it at any time.</>,
    },
  ];

  return (
    <section className="grid gap-lg lg:grid-cols-[1fr_2fr]" aria-labelledby="faq-heading">
      <div className="flex flex-col gap-xs">
        <span className="text-label-md font-medium text-on-surface-variant">FAQ</span>
        <h2 id="faq-heading" className="font-semibold tracking-[-0.02em] text-headline-lg text-on-surface">
          Questions, answered
        </h2>
        <p className="text-body-md text-on-surface-variant">
          Anything else?{" "}
          <Link href="/feedback" className="font-semibold text-primary hover:underline">
            Send us a message
          </Link>
          .
        </p>
      </div>
      <div className="flex flex-col gap-sm">
        {items.map(({ q, a }) => (
          <details
            key={q}
            className="group rounded-lg bg-surface-container-lowest border border-outline-variant open:border-primary/40 open:shadow-sm transition-colors"
          >
            <summary className="flex items-center justify-between gap-md cursor-pointer list-none px-lg py-md font-semibold text-on-surface [&::-webkit-details-marker]:hidden">
              {q}
              <ChevronDown size={18} className="shrink-0 text-on-surface-variant transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="px-lg pb-md text-body-md text-on-surface-variant">{a}</div>
          </details>
        ))}
      </div>
    </section>
  );
}
