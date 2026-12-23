import type { CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { press, pressQuiet } from "@/components/design/kit";
import { hand } from "@/components/home/marked/pen";
import { DiplomaBroMark } from "@/components/shared/bro/DiplomaBroIcon";
import { MakeItYours } from "@/components/pro/MakeItYours";
import "@/components/design/desk.css";
import "@/components/welcome/welcome.css";
import "./youre-in.css";

// The moment after joining Pro: full screen on the desk, like the student
// Welcome (components/welcome). One thing to do first, one other, the theme,
// and a way out. Preview: /dev/pro-welcome.

const order = (i: number) => ({ "--i": i }) as CSSProperties;

export function YoureIn({
  firstName,
  freeUntil,
  draftFirst,
}: {
  /** Null while they haven't told us their name. */
  firstName: string | null;
  /** "4 January" while nothing has been charged yet; null when they just paid. */
  freeUntil: string | null;
  /** Lead with a coursework review: they have one left this month and coursework to upload. */
  draftFirst: boolean;
}) {
  return (
    <div className="youre-in fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-labelledby="in-title">
      <div className="wf paper-desk h-full overflow-y-auto overscroll-contain">
        <div className="wf-in min-h-full w-full max-w-[44rem] mx-auto px-md pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+1.5rem)] flex flex-col items-center justify-center text-center gap-lg">
          <header className="w-full flex flex-col items-center gap-md">
            <h1 id="in-title" className="font-semibold tracking-[-0.045em] text-on-surface text-[clamp(2.75rem,10vw,5.5rem)] leading-[1.02] max-w-full [overflow-wrap:anywhere]">
              You&apos;re in{firstName && ", "}
              <span className="relative inline-block max-w-full">
                {firstName}.
                {firstName && (
                  <svg className="wf-underline pointer-events-none absolute left-0 -bottom-[0.14em] w-full h-[0.2em] overflow-visible" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
                    <path d="M3 8 C 40 2, 92 3, 128 6 S 182 9, 197 3" fill="none" stroke="var(--color-pen)" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  </svg>
                )}
              </span>
            </h1>
            <p className="text-body-lg text-on-surface-variant text-balance max-w-[34rem]">
              {freeUntil ? (
                <>
                  DiplomaPro is on. <span className="font-semibold text-on-surface">Nothing is charged until <span className="whitespace-nowrap">{freeUntil}</span></span>, and you can cancel any time before then.
                </>
              ) : (
                <>
                  <span className="font-semibold text-on-surface">Your payment went through</span>, and DiplomaPro is on with full limits.
                </>
              )}
            </p>
          </header>

          <div className="w-full" style={order(3)}>{draftFirst ? <Draft /> : <Bro />}</div>

          {draftFirst && (
            <p className="text-body-md text-on-surface-variant" style={order(5)}>
              No draft yet?{" "}
              <Link href="/bro" className="font-semibold text-primary hover:underline">
                Tell Bro your next test
              </Link>{" "}
              and it plans your week, or{" "}
              <Link href="/oral" className="font-semibold text-primary hover:underline">
                sit a mock oral
              </Link>
              .
            </p>
          )}

          <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-md sm:gap-lg" style={order(6)}>
            <MakeItYours />
            {/* A full load isn't needed: joining already did one. */}
            <Link href="/" className={`${pressQuiet} px-lg py-2.5 text-body-md`}>
              Go to my desk
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

const sheet = "relative w-full rounded-xl border border-outline-variant bg-surface-container-lowest text-left p-md sm:p-lg flex items-center gap-md sm:gap-lg";

function Draft() {
  return (
    <section aria-labelledby="first-title" className={sheet}>
      <MarkedPage />
      <div className="flex-1 min-w-0 flex flex-col items-start gap-sm">
        <h2 id="first-title" className="font-semibold text-headline-md tracking-[-0.02em] text-on-surface">
          Get a draft marked
        </h2>
        <p className="text-body-md text-on-surface-variant">Your IA, EE or TOK, with a mark for every criterion and comments on the exact lines to fix.</p>
        <Link href="/review/new" className={`${press} mt-xs px-lg py-2.5 text-body-md`}>
          Upload a draft <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

function Bro() {
  return (
    <section aria-labelledby="first-title" className={sheet}>
      <div className="shrink-0 self-start sm:self-center">
        <DiplomaBroMark size={72} state="done" />
      </div>
      <div className="flex-1 min-w-0 flex flex-col items-start gap-sm">
        <h2 id="first-title" className="font-semibold text-headline-md tracking-[-0.02em] text-on-surface">
          Tell Bro your next test
        </h2>
        <p className="text-body-md text-on-surface-variant">It plans your week around it, and builds practice on the topics you find hardest.</p>
        <Link href="/bro" className={`${press} mt-xs px-lg py-2.5 text-body-md`}>
          Open Bro <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </section>
  );
}

/** A small page of a draft with the examiner's pen on it. A picture, not anyone's marks. */
function MarkedPage() {
  const pen = { fill: "none", stroke: "var(--color-pen)", strokeWidth: 2.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <div className="youre-in-page relative shrink-0 w-[5.5rem] sm:w-[8.5rem] aspect-[3/4] rounded-md border border-outline-variant" aria-hidden="true">
      <svg viewBox="0 0 120 160" className="absolute inset-0 w-full h-full">
        <line x1="24" y1="0" x2="24" y2="160" stroke="var(--color-margin)" strokeWidth="1" />
        <g fill="var(--color-on-surface-variant)" opacity="0.4">
          <rect x="34" y="18" width="52" height="6" rx="2" />
          {[36, 46, 56, 76, 86, 96, 116, 126].map((y, i) => (
            <rect key={y} x="34" y={y} width={[72, 68, 44, 72, 60, 70, 72, 38][i]} height="3.5" rx="1.5" />
          ))}
        </g>
        <path className="dm-draw" pathLength={1} d="M34 93 C 44 90, 50 96, 60 93 S 78 90, 94 93" {...pen} />
        <path className="dm-draw" pathLength={1} d="M6 48 L11 54 L20 40" {...pen} />
        <path className="dm-draw" pathLength={1} d="M6 122 L11 128 L20 114" {...pen} />
      </svg>
      <span className={`${hand} absolute left-[34%] bottom-[5%] text-pen text-[0.95rem] sm:text-[1.35rem] leading-none -rotate-3`}>say why</span>
    </div>
  );
}
