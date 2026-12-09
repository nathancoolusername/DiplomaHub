import Link from "next/link";
import { ArrowRight, FileCheck2, FileUp, Gift, ListChecks } from "lucide-react";
import { SampleReview } from "@/components/pro/SampleReview";

/**
 * /review for visitors who aren't signed in: "your first review is free",
 * a real sample review, and sign-up that comes back to /review. When the
 * free budget is spent it says so and points at DiplomaPro instead.
 */
export function FreeReviewLanding({ open }: { open: boolean }) {
  const signup = `/signup?next=${encodeURIComponent("/review")}`;
  const login = `/login?next=${encodeURIComponent("/review")}`;
  const steps = [
    { icon: FileUp, title: "Upload a draft", body: "Your IA, extended essay or TOK essay, as a PDF. We check it's readable and anonymous first." },
    { icon: ListChecks, title: "Get it marked", body: "A mark for every criterion with the reasons, like a moderator would, in 2–4 minutes." },
    { icon: FileCheck2, title: "Win the marks back", body: "Comments on the exact lines that cost you marks, and the three changes most likely to gain them." },
  ];

  return (
    <div className="flex flex-col">
      <section className="bg-surface-container-low px-md pt-16 md:pt-20 pb-xl">
        <div className="max-w-[900px] mx-auto flex flex-col items-center text-center gap-lg">
          <p className="inline-flex items-center gap-xs rounded-full bg-primary text-on-primary px-md py-xs text-label-md font-bold">
            <Gift size={14} aria-hidden="true" /> {open ? "Your first review is free" : "Free reviews are all given out for now"}
          </p>
          <h1 className="font-serif font-bold text-on-surface text-[clamp(2.25rem,4.4vw,3.75rem)] leading-[1.05] tracking-tight">
            Find out what your IA is worth
            <br />
            <span className="text-primary">before your teacher does.</span>
          </h1>
          <p className="text-body-lg text-on-surface-variant max-w-[640px]">
            Upload a draft of your IA, EE or TOK essay and get it marked against the official IB criteria, with comments pinned to your pages. Feedback, never a
            rewrite: the work stays yours.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-md">
            {open ? (
              <Link href={signup} className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-lg py-sm text-body-lg font-semibold hover:bg-primary/90">
                Get my free review <ArrowRight size={18} aria-hidden="true" />
              </Link>
            ) : (
              <Link href="/pro?ref=reviewlanding" className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-lg py-sm text-body-lg font-semibold hover:bg-primary/90">
                See DiplomaPro <ArrowRight size={18} aria-hidden="true" />
              </Link>
            )}
            <Link href={login} className="text-body-md font-semibold text-primary hover:underline">
              I have an account
            </Link>
          </div>
          {open && <p className="text-label-md text-on-surface-variant">Free account, no card. Invite friends and get up to 3 more reviews.</p>}
        </div>
      </section>

      <section className="px-md py-xl">
        <ol className="max-w-[1100px] mx-auto grid grid-cols-1 md:grid-cols-3 gap-md">
          {steps.map(({ icon: Icon, title, body }, i) => (
            <li key={title} className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-sm">
              <span className="flex items-center gap-sm">
                <span className="inline-flex size-7 items-center justify-center rounded-full bg-primary text-on-primary text-label-md font-bold">{i + 1}</span>
                <Icon size={20} className="text-primary" aria-hidden="true" />
              </span>
              <p className="text-body-lg font-semibold text-on-surface">{title}</p>
              <p className="text-body-md text-on-surface-variant">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="px-md pb-xl">
        <div className="max-w-[1100px] mx-auto flex flex-col gap-md">
          <h2 className="font-serif font-bold text-headline-lg text-on-surface">What you get back</h2>
          <p className="text-body-md text-on-surface-variant">A real Maths AA HL IA review, shared by its author. Tap a criterion to see why it got its mark.</p>
          <SampleReview />
        </div>
      </section>

      <section className="px-md pb-24">
        <div className="max-w-[1100px] mx-auto rounded-3xl bg-primary text-on-primary p-lg md:p-xl grid grid-cols-1 md:grid-cols-[1fr_auto] gap-lg items-center">
          <div className="flex flex-col gap-xs">
            <p className="font-serif font-bold text-headline-md">{open ? "One free review for every student" : "6 reviews a month with DiplomaPro"}</p>
            <p className="text-body-md opacity-90">
              {open
                ? "Maths, sciences, economics, business, history, geography, CS and ESS IAs, the extended essay and TOK."
                : "Every IA, your EE and TOK, and each redraft, so you can see your marks move."}
            </p>
          </div>
          <Link
            href={open ? signup : "/pro"}
            className="justify-self-start md:justify-self-end inline-flex items-center rounded-full bg-on-primary text-primary px-xl py-sm text-body-lg font-bold hover:opacity-90"
          >
            {open ? "Start free" : "See DiplomaPro"}
          </Link>
        </div>
      </section>
    </div>
  );
}
