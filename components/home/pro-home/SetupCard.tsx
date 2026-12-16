import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";
import { card, lift, press } from "@/components/design/kit";

const sheet = `${card} ${lift} p-md flex flex-col`;

/** A made-up strength map: how dark each topic's tiles are (0 = not tried yet). */
const TILES = [
  { subject: "Maths AA", shades: [85, 60, 30, 85, 45, 60] },
  { subject: "Physics", shades: [45, 30, 60, 20, 0, 45] },
  { subject: "Economics", shades: [60, 85, 45, 30, 0, 0] },
];

/**
 * Home before they've set up: what it will look like once it knows their
 * exams and subjects, and the one button that gets them there (/welcome).
 */
export function SetupCard({ exams }: { exams: { label: string; days: number } | null }) {
  return (
    <section
      className={`${card} ${lift} overflow-hidden grid lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] gap-lg lg:gap-xl items-center p-lg md:p-xl`}
      aria-labelledby="home-setup"
    >
      <div className="flex flex-col items-start gap-md">
        <h2 id="home-setup" className="font-semibold tracking-[-0.035em] leading-[1.06] text-on-surface text-balance text-[clamp(2rem,3.6vw,3rem)]">
          Your desk is one minute away.
        </h2>
        <p className="text-body-lg text-on-surface-variant max-w-[34rem]">
          Tell us when your exams are and which subjects you take. Home, Practice and the Hub then fill in around you.
        </p>
        <Link href="/welcome" prefetch={false} className={`${press} px-xl py-3 text-body-lg w-full sm:w-auto`}>
          Set up my desk <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </div>

      <figure className="flex flex-col gap-sm rounded-xl bg-surface-container p-md" aria-label="An example of Home once it's set up">
        <div className="grid grid-cols-2 gap-sm" aria-hidden="true">
          <div className={`${sheet} justify-between gap-md -rotate-1`}>
            <span className="text-label-md font-medium text-on-surface-variant">{exams ? `${exams.label} exams` : "Your exams"}</span>
            <span>
              <span className="block font-semibold tracking-[-0.04em] text-[2.75rem] leading-none text-primary">{exams?.days ?? 120}</span>
              <span className="text-label-md text-on-surface-variant">days to go</span>
            </span>
          </div>
          <div className={`${sheet} gap-sm rotate-1`}>
            <span className="text-label-md font-medium text-on-surface-variant">Where you&apos;re strong</span>
            {TILES.map((t) => (
              <span key={t.subject} className="flex flex-col gap-1">
                <span className="text-label-sm font-semibold text-on-surface">{t.subject}</span>
                <span className="grid grid-cols-6 gap-1">
                  {t.shades.map((shade, i) => (
                    <span
                      key={i}
                      className="h-3 rounded-sm"
                      style={{ background: `color-mix(in srgb, var(--color-primary) ${shade}%, var(--color-surface-container-high))` }}
                    />
                  ))}
                </span>
              </span>
            ))}
          </div>
          <div className={`${sheet} col-span-2 relative pl-12 gap-xs`}>
            <span className="absolute inset-y-0 left-9 w-px bg-margin" />
            <Check size={20} strokeWidth={3} className="absolute left-2 top-md text-pen" />
            <span className="text-label-md font-medium text-on-surface-variant">Physics test on Friday</span>
            <span className="font-semibold text-on-surface">Ten questions on kinematics first?</span>
          </div>
        </div>
        <figcaption className="text-label-sm text-on-surface-variant text-right">Example</figcaption>
      </figure>
    </section>
  );
}
