import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Testimonials } from "@/components/pro/landing/Testimonials";
import { SampleReview } from "@/components/pro/SampleReview";
import { ReviewExcerpt } from "@/components/design/ReviewExcerpt";
import { h1, h2, kicker, lede, md, press, tint, wrap } from "@/components/design/kit";
import { hand } from "@/components/home/marked/pen";
import { PenCircle } from "@/components/home/marked/PenCircle";

/**
 * /review for visitors who aren't signed in: "your first review is free",
 * a real sample review, and sign-up that comes back to /review. When the
 * free budget is spent it says so and points at DiplomaPro instead.
 */
export function FreeReviewLanding({ open }: { open: boolean }) {
  const signup = `/signup?next=${encodeURIComponent("/review")}`;
  const login = `/login?next=${encodeURIComponent("/review")}`;
  const steps = [
    {
      title: "Upload a draft",
      body: "Your IA, extended essay or TOK essay, as a PDF. We check it's readable and anonymous first. Only you can see it: it's never published or sent to plagiarism checkers like Turnitin.",
    },
    { title: "Get it marked", body: "A mark for every criterion with the reasons, like a moderator would, in 2–4 minutes." },
    { title: "Win the marks back", body: "Comments on the exact lines that cost you marks, and the three changes most likely to gain them." },
  ];
  const cta = open ? { href: signup, label: "Get my free review" } : { href: "/pro?ref=reviewlanding", label: "See DiplomaPro" };

  return (
    <div className="flex flex-col">
      <section className="px-md pt-16 md:pt-24 pb-20">
        <div className={`${wrap} grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-xl lg:gap-[4rem] items-center`}>
          <div className="flex flex-col gap-lg">
            <p className={`${kicker} inline-flex items-center gap-xs`}>
              <span className="w-1.5 h-1.5 rounded-[50%] bg-pen" aria-hidden="true" />
              {open ? "Your first review is free" : "Free reviews are all given out for now"}
            </p>
            <h1 className={`${h1} text-balance`}>
              Find out what your <PenCircle>IA</PenCircle> is worth <span className="text-on-surface-variant">before your teacher does.</span>
            </h1>
            <p className={`${lede} max-w-140`}>
              Upload a draft of your IA, EE or TOK essay and get it marked against the official IB criteria, with comments pinned to your pages. Feedback, never a
              rewrite: the work stays yours.
            </p>
            <div className="flex flex-wrap items-center gap-lg">
              <Link href={cta.href} className={`${press} ${md}`}>
                {cta.label} <ArrowRight size={18} aria-hidden="true" />
              </Link>
              <Link href={login} className="text-body-md font-semibold text-on-surface hover:text-primary">
                I have an account →
              </Link>
            </div>
            {open && <p className="text-label-md text-on-surface-variant">Free account, no card. Invite friends and get up to 3 more reviews.</p>}
          </div>
          <ReviewExcerpt />
        </div>
      </section>

      <section className={`px-md py-20 ${tint}`} aria-labelledby="review-how">
        <div className={`${wrap} flex flex-col gap-xl`}>
          <h2 id="review-how" className={h2}>
            Three steps, a few minutes.
          </h2>
          <ol className="grid grid-cols-1 md:grid-cols-3 gap-x-xl gap-y-lg border-t border-outline-variant pt-lg">
            {steps.map(({ title, body }, i) => (
              <li key={title} className="flex flex-col gap-xs">
                <span className={`${hand} text-pen text-[1.75rem] leading-none`} aria-hidden="true">
                  {i + 1}
                </span>
                <p className="text-body-lg font-semibold text-on-surface">{title}</p>
                <p className="text-body-md text-on-surface-variant">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-md py-20" aria-labelledby="review-sample">
        <div className={`${wrap} flex flex-col gap-lg`}>
          <div className="flex flex-col gap-sm max-w-160">
            <p className={kicker}>A real review</p>
            <h2 id="review-sample" className={h2}>
              What you get back
            </h2>
            <p className={lede}>A Maths AA HL IA, shared by its author. Tap a criterion, then a highlighted line.</p>
          </div>
          <SampleReview />
          <Testimonials />
        </div>
      </section>

      <section className={`px-md py-24 ${tint}`} aria-labelledby="review-final">
        <div className={`${wrap} flex flex-col items-center text-center gap-md`}>
          <h2 id="review-final" className={`${h2} md:text-[2.75rem] md:leading-[1.1] text-balance`}>
            {open ? (
              <>
                One <PenCircle delay={300}>free</PenCircle> review for every student.
              </>
            ) : (
              "6 reviews a month with DiplomaPro."
            )}
          </h2>
          <p className={`${lede} max-w-150`}>
            {open
              ? "Maths, sciences, economics, business, history, geography, CS and ESS IAs, the extended essay and TOK."
              : "Every IA, your EE and TOK, and each redraft, so you can see your marks move."}
          </p>
          <Link href={open ? signup : "/pro"} className={`${press} ${md}`}>
            {open ? "Start free" : "See DiplomaPro"}
          </Link>
        </div>
      </section>
    </div>
  );
}
