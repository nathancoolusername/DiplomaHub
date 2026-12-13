import Image from "next/image";
import Link from "next/link";
import { Ticket } from "lucide-react";
import { initialsFor } from "@/app/lib/initials";
import { getPublicAmbassadors, type PublicAmbassador } from "@/lib/ambassadors";
import { getHomepageStats } from "@/app/lib/actions/site-stats";
import { Paper } from "@/components/design/Paper";
import { eyebrow, h2, lede, md, press, pressQuiet, wrap } from "@/components/design/kit";
import { hand } from "@/components/home/marked/pen";
import { PenCircle } from "@/components/home/marked/PenCircle";

// Signed-out homepage: "Made by IB students, for IB students." The founder's
// note (the same words as on /about), real counts, and the ambassadors who
// bring it to their schools. The page is ISR, so this reads no cookies; the
// ambassador list is public.
export async function AmbassadorsSection() {
  const [ambassadors, statsResult] = await Promise.all([getPublicAmbassadors().catch(() => []), getHomepageStats()]);
  const st = statsResult.success ? statsResult.data : null;
  const shown = ambassadors.slice(0, 8);
  const countries = new Set(ambassadors.map((a) => a.country).filter(Boolean)).size;

  const counts = [
    st && { n: st.userCount.toLocaleString("en-GB"), what: "IB students use it" },
    st && { n: `${st.resourceCount}+`, what: "resources shared by students, free to everyone" },
    ambassadors.length >= 5 && {
      n: String(ambassadors.length),
      what: `student ambassadors${countries > 1 ? ` in ${countries} countries` : ""}`,
    },
  ].filter((c): c is { n: string; what: string } => !!c);

  return (
    <section className="px-md py-24" aria-labelledby="home-students">
      <div className={`${wrap} flex flex-col gap-[3.5rem]`}>
        <h2 id="home-students" className={`${h2} text-[clamp(2.25rem,5vw,4rem)] leading-[1.05] tracking-[-0.035em] text-center text-balance`}>
          Made by IB students.
          <br />
          <span className="text-on-surface-variant">
            <PenCircle delay={250}>For</PenCircle> IB students.
          </span>
        </h2>

        <div className="grid lg:grid-cols-[1.1fr_1fr] gap-xl lg:gap-[4rem] items-center">
          <Paper raised as="figure" className="pr-lg py-xl flex flex-col gap-md">
            <blockquote className="text-[1.35rem] leading-snug font-medium text-on-surface text-balance">
              &ldquo;I was a DP1 student with no idea what I was doing. DiplomaHub is what I wish existed then.&rdquo;
            </blockquote>
            <figcaption className="flex items-end justify-between gap-md">
              <span className="flex flex-col">
                <span className={`${hand} text-pen text-[2rem] leading-none -rotate-2 origin-left`}>Nathan</span>
                <span className="text-label-md text-on-surface-variant pt-xs">Founder · built it as an IB student</span>
              </span>
              <Link href="/about" className="text-label-lg font-semibold text-primary hover:underline shrink-0">
                Our story →
              </Link>
            </figcaption>
          </Paper>

          <div className="flex flex-col gap-lg">
            {counts.length > 0 && (
              <ul className="border-t border-outline-variant">
                {counts.map((c) => (
                  <li key={c.what} className="flex items-baseline gap-md py-sm border-b border-outline-variant">
                    <span className="text-headline-lg font-semibold tracking-[-0.02em] text-on-surface tabular-nums min-w-[4.5ch]">{c.n}</span>
                    <span className="text-body-md text-on-surface-variant">{c.what}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className={lede}>
              The resources come from students, ambassadors bring it to their schools, and what gets built next comes from what you ask for. Got a code from an
              ambassador? Use it when you sign up for an extra IA, EE or TOK review.
            </p>
            <div className="flex flex-wrap gap-sm">
              <Link href="/codes" className={`${press} ${md}`}>
                <Ticket size={18} aria-hidden="true" /> I have a code
              </Link>
              <Link href="/ambassadors#join" className={`${pressQuiet} ${md}`}>
                Become an ambassador
              </Link>
            </div>
          </div>
        </div>

        {shown.length > 0 && (
          <div className="flex flex-col items-center gap-md">
            <p className={eyebrow}>Our ambassadors</p>
            <ul className="flex flex-wrap justify-center gap-sm">
              {shown.map((a) => (
                <li key={a.userId} className="min-w-0 max-w-full">
                  <Link
                    href={`/profile/${a.userId}`}
                    className="flex items-center gap-sm rounded-[999px] bg-surface-container-lowest border border-outline-variant py-xs pl-xs pr-md hover:border-on-surface-variant transition-colors max-w-full"
                  >
                    <Face a={a} size={36} />
                    <span className="flex flex-col min-w-0">
                      <span className="text-label-lg font-semibold text-on-surface truncate">{a.displayName}</span>
                      {a.country && <span className="text-label-sm text-on-surface-variant truncate">{a.country}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="text-label-md text-on-surface-variant text-center">
              Ambassadors get DiplomaPro free, something to log for CAS, and leadership for their uni applications.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}

/** An ambassador's photo, or their initials. */
export function Face({ a, size, ring = false }: { a: PublicAmbassador; size: number; ring?: boolean }) {
  const cls = `shrink-0 rounded-[50%] ${ring ? "ring-2 ring-surface" : ""}`;
  return a.avatarUrl ? (
    <Image src={a.avatarUrl} alt="" width={size} height={size} className={`${cls} object-cover`} style={{ width: size, height: size }} />
  ) : (
    <span
      className={`${cls} bg-surface-container flex items-center justify-center text-primary font-bold text-label-sm`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {initialsFor(a.displayName)}
    </span>
  );
}
