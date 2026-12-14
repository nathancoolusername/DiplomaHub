import Link from "next/link";
import { CalendarClock, FileCheck2, Library, ListChecks } from "lucide-react";
import { card, eyebrow, h2, h3, lede, lift, md, press, section, tint, wrap } from "@/components/design/kit";
import { Paper } from "@/components/design/Paper";
import { PenCircle } from "@/components/home/marked/PenCircle";
import { PenMark, PenScore, hand, vars } from "@/components/home/marked/pen";
import { BecomeMypButton } from "./BecomeMypButton";

const SIGNUP = "/signup?year=MYP&next=%2Fmyp";

/** Sample marks for the hero's paper: made up, and labelled so. */
const SAMPLE = [
  { letter: "A", name: "Planning", score: 6 },
  { letter: "B", name: "Applying skills", score: 5 },
  { letter: "C", name: "Reflecting", score: 7 },
];

/** Sign up, or (signed in, not MYP yet) switch to MYP. */
function Cta({ signedIn, big = false }: { signedIn: boolean; big?: boolean }) {
  if (signedIn) return <BecomeMypButton />;
  return (
    <Link href={SIGNUP} className={`${press} ${big ? "px-xl py-sm text-body-lg" : md}`}>
      Sign up as an MYP student
    </Link>
  );
}

/**
 * /myp for everyone who isn't an MYP student yet, in the homepage's style:
 * the hero with a marked paper, what's here, what Pro adds, then the CTA.
 */
export function MypLanding({ signedIn }: { signedIn: boolean }) {
  const total = SAMPLE.reduce((n, c) => n + c.score, 0);
  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="px-md pt-16 md:pt-24 pb-20 overflow-x-clip">
        <div className={`${wrap} grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-xl items-center`}>
          <div className="flex flex-col gap-lg text-center lg:text-left items-center lg:items-start">
            <p className="dm-rise text-label-lg font-semibold text-on-surface">
              DiplomaHub <span className="text-pen">for the MYP</span>
            </p>
            <h1 className="text-[clamp(2.5rem,4.8vw,3.9rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-on-surface">
              <span className="dm-rise block">
                Your <PenCircle>Personal Project,</PenCircle>
              </span>
              <span className="dm-rise block text-on-surface-variant/70" style={vars({ "--d": "120ms" })}>
                on time and on track.
              </span>
            </h1>
            <p className="dm-rise text-body-lg text-on-surface-variant max-w-110" style={vars({ "--d": "220ms" })}>
              A countdown to your report, MYP resources shared by students, and coursework reviews that mark your Personal Project and ePortfolio criterion by criterion.
            </p>
            <div className="dm-rise flex flex-wrap items-center justify-center lg:justify-start gap-lg" style={vars({ "--d": "320ms" })}>
              <Cta signedIn={signedIn} />
              {!signedIn && (
                <Link href="/login?next=%2Fmyp" className="text-body-md font-semibold text-on-surface hover:text-primary">
                  Log in →
                </Link>
              )}
            </div>
            <p className="dm-rise text-label-md text-on-surface-variant/80" style={vars({ "--d": "420ms" })}>
              Free to join · reviews with DiplomaPro
            </p>
          </div>

          <figure className="w-full max-w-[520px] mx-auto lg:max-w-none flex flex-col gap-sm">
            <Paper raised className="p-lg pr-lg flex flex-col gap-md">
              <div className="flex items-baseline justify-between gap-sm">
                <p className={eyebrow}>Personal Project · report</p>
                <PenScore delay={1100} className="text-[2rem]">
                  {total}/24
                </PenScore>
              </div>
              <ul className="flex flex-col divide-y divide-outline-variant">
                {SAMPLE.map((c, i) => (
                  <li key={c.letter} className="flex items-center justify-between gap-md py-sm">
                    <span className="flex items-baseline gap-sm">
                      <span className={`${hand} text-pen text-[1.4rem] leading-none`}>{c.letter}</span>
                      <span className="text-body-lg font-semibold text-on-surface">{c.name}</span>
                    </span>
                    <span className="flex items-center gap-xs">
                      <PenMark right size={22} />
                      <PenScore delay={400 + i * 200} className="text-[1.5rem]">
                        {c.score}/8
                      </PenScore>
                    </span>
                  </li>
                ))}
              </ul>
              <p className={`${hand} text-pen text-[1.3rem] leading-snug`}>Planning: say how your interest led to your learning goal. That&apos;s the next band.</p>
            </Paper>
            <figcaption className="text-center text-label-sm text-on-surface-variant/80 pt-sm">Sample marks, for illustration. Not affiliated with the IB.</figcaption>
          </figure>
        </div>
      </section>

      {/* What's here now */}
      <section className={`${section} ${tint}`}>
        <div className={`${wrap} flex flex-col gap-xl`}>
          <div className="flex flex-col gap-sm max-w-[42rem]">
            <h2 className={h2}>Made for the MYP</h2>
            <p className={lede}>Everything DP students use, plus a page of your own for the Personal Project and your MYP subjects.</p>
          </div>
          <div className="grid gap-md md:grid-cols-3">
            {[
              { Icon: CalendarClock, title: "Personal Project countdown", body: "Set your report date once. It goes on your Hub, with a countdown on Home." },
              { Icon: Library, title: "MYP resources", body: "Notes, exemplars and guides for every MYP subject group, shared by students." },
              { Icon: ListChecks, title: "Hub, games, streaks", body: "Plan tests and deadlines, play the daily games, keep a streak with friends." },
            ].map(({ Icon, title, body }) => (
              <div key={title} className={`${card} p-lg flex flex-col gap-sm`}>
                <Icon size={22} className="text-primary" aria-hidden="true" />
                <h3 className={h3}>{title}</h3>
                <p className="text-body-md text-on-surface-variant">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pro */}
      <section className={section}>
        <div className={`${wrap} grid gap-xl lg:grid-cols-[1fr_1.1fr] items-center`}>
          <div className="flex flex-col gap-sm">
            <p className={eyebrow}>With DiplomaPro, coming soon</p>
            <h2 className={h2}>Coursework, marked like a moderator would</h2>
            <p className={lede}>
              The review DP students use for their IA, built for the MYP: a mark for each criterion, and what to fix first to move up a band. An MYP question bank comes after.
            </p>
          </div>
          <div className="grid gap-md sm:grid-cols-2">
            {[
              { title: "Personal Project review", body: "Your report, checked against Planning, Applying skills and Reflecting." },
              { title: "ePortfolio review", body: "Your Arts, Design or PHE ePortfolio, checked against the subject's criteria." },
            ].map((r) => (
              <div key={r.title} className={`${card} ${lift} p-lg flex flex-col gap-sm`}>
                <FileCheck2 size={22} className="text-primary" aria-hidden="true" />
                <h3 className={h3}>{r.title}</h3>
                <p className="text-body-md text-on-surface-variant">{r.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="px-md py-24 text-center bg-surface-container-low">
        <div className="max-w-180 mx-auto flex flex-col gap-lg items-center">
          <h2 className="font-semibold tracking-[-0.035em] text-on-surface text-[clamp(2.25rem,5vw,3.75rem)] leading-[1.05]">
            Start your <PenCircle delay={300}>Personal Project</PenCircle> right.
          </h2>
          <p className="text-body-lg text-on-surface-variant">Free to join, and a minute to set up.</p>
          <Cta signedIn={signedIn} big />
          <p className="text-label-sm text-on-surface-variant">Built by an IB student, for IB students.</p>
        </div>
      </section>
    </div>
  );
}
