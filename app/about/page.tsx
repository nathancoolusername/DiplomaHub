import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookOpen, Lightbulb, MessageSquareText, Users } from "lucide-react";
import { initialsFor } from "@/app/lib/initials";
import { ambassadorPhoto, getPublicAmbassadors, LEAD_AMBASSADOR_ID } from "@/lib/ambassadors";
import { Paper } from "@/components/design/Paper";
import { card, h2, kicker, lede, md, pageLede, pageTitle, press, pressQuiet, tint, wrap } from "@/components/design/kit";
import { hand } from "@/components/home/marked/pen";
import { PenCircle } from "@/components/home/marked/PenCircle";

export const metadata: Metadata = {
  title: "About",
  description:
    "DiplomaHub's mission is to help IB students never navigate the Diploma Programme alone — meet the team behind it.",
  alternates: { canonical: "/about" },
};

// A constant link (rather than checking the session) keeps this page fully
// static; signed-in visitors rarely land here.
const ctaHref = "/signup";

// The ambassador list is public (no cookies), so the page stays ISR.
export const revalidate = 3600;

// Faces shown in the ambassadors link; the rest become "+N".
const MAX_AMBASSADOR_FACES = 5;

const SAJID_ID = LEAD_AMBASSADOR_ID;
const SAJID_AVATAR = "/images/ambassadors/sajid.webp";

const SAJID_ROLES = [
  { icon: BookOpen, title: "Resources" },
  { icon: Users, title: "Community" },
  { icon: Lightbulb, title: "Ideas" },
  { icon: MessageSquareText, title: "Feedback" },
];

const CONTRIBUTORS = [
  { first: "Sidharth", last: "Pillai", text: "One of the first people to join DiplomaHub, contributing early articles and resources." },
  { first: "Arnav", last: "Kapoor", text: "Wrote some of the first articles on DiplomaHub and shared feedback in early product discussions." },
  { first: "Adarsh", last: "Raghavan", text: "Seeded the platform with resources from his own IB experience and gave early feedback on the design." },
];

export default async function About() {
  const ambassadors = await getPublicAmbassadors().catch(() => []);
  const faces = ambassadors.slice(0, MAX_AMBASSADOR_FACES);
  const more = ambassadors.length - faces.length;

  return (
    <div className="flex flex-col">
      {/* Hero */}
      <section className="px-md pt-16 md:pt-24 pb-20">
        <div className={`${wrap} flex flex-col gap-lg`}>
          <p className={kicker}>About DiplomaHub</p>
          <h1 className={`${pageTitle} md:text-[3.9rem] max-w-[16ch]`}>
            Started by one IB student. <span className="text-on-surface-variant">For every IB student.</span>
          </h1>
          <p className={`${pageLede} max-w-[40rem]`}>
            We know the late nights, the hunt for the perfect EE question and the pressure of IAs. DiplomaHub started with one DP student at Bonn
            International School who decided nobody should have to figure the IB out alone.
          </p>
          <div className="flex flex-wrap gap-sm">
            <Link href={ctaHref} className={`${press} ${md}`}>
              Start free
            </Link>
            <Link href="/ambassadors" className={`${pressQuiet} ${md}`}>
              Meet the ambassadors
            </Link>
          </div>
        </div>
      </section>

      {/* The founder: the page's main section */}
      <section className={`px-md py-20 md:py-24 ${tint}`} aria-labelledby="about-founder">
        <div className={`${wrap} grid md:grid-cols-[auto_1fr] gap-xl lg:gap-[4.5rem] items-center`}>
          <Image
            src="/images/team/nathan.webp"
            alt="Nathan, founder of DiplomaHub"
            width={320}
            height={320}
            priority
            className="justify-self-center w-48 h-48 md:w-64 md:h-64 lg:w-80 lg:h-80 rounded-[50%] object-cover ring-1 ring-outline-variant shadow-[0_24px_50px_-28px_rgb(12_18_34/0.45)]"
          />
          <div className="flex flex-col gap-md">
            <p className={kicker}>Founder</p>
            <h2 id="about-founder" className={`${h2} md:text-[2.75rem] md:leading-[1.08]`}>
              Andy <span className="text-primary">Nathan</span> Pieume Tchiyep
            </h2>
            <p className="text-label-lg text-on-surface-variant -mt-xs">Founder &amp; CTO · DP2, Bonn International School</p>
            <p className={lede}>
              Nathan started DiplomaHub on his own and built it from the ground up: he designed, developed and shipped every part of it himself. The idea is
              simple: every IB student should get the kind of practical help that usually only comes from knowing the right people and where to look. It&apos;s
              free, and it&apos;s shaped by the students who use it.
            </p>
            <Paper raised as="figure" className="mt-sm pr-lg py-lg flex flex-col gap-sm">
              <blockquote className="text-[1.25rem] leading-snug font-medium text-on-surface text-balance">
                &ldquo;I was a DP1 student with no idea what I was doing. DiplomaHub is what I wish existed then.&rdquo;
              </blockquote>
              <figcaption className={`${hand} text-pen text-[1.9rem] leading-none -rotate-2 origin-left`}>Nathan</figcaption>
            </Paper>
          </div>
        </div>
      </section>

      {/* The people */}
      <section className="px-md py-20" aria-labelledby="about-team">
        <div className={`${wrap} flex flex-col gap-xl`}>
          <div className="flex flex-col gap-sm max-w-160">
            <p className={kicker}>Helping build it</p>
            <h2 id="about-team" className={h2}>
              The people who help
            </h2>
          </div>

          <div className={`${card} p-lg flex flex-col sm:flex-row sm:items-center gap-lg`}>
            <Link href={`/profile/${SAJID_ID}`} className="self-start sm:self-center shrink-0">
              <Image src={SAJID_AVATAR} alt="Sajid" width={88} height={88} className="w-18 h-18 md:w-22 md:h-22 rounded-[50%] object-cover" />
            </Link>
            <div className="flex flex-col gap-sm min-w-0">
              <p className="flex flex-wrap items-baseline gap-x-sm">
                <span className="font-semibold text-headline-md text-on-surface">Sajid</span>
                <span className="text-label-lg font-semibold text-pen">Lead Ambassador</span>
              </p>
              <p className="text-body-md text-on-surface-variant">
                Leads DiplomaHub&apos;s ambassadors, shares resources, runs community activities and shapes the site with ideas and honest feedback.
              </p>
              <ul className="flex flex-wrap gap-xs">
                {SAJID_ROLES.map(({ icon: Icon, title }) => (
                  <li key={title} className="inline-flex items-center gap-xs rounded-lg bg-surface-container px-sm py-xs text-label-md text-on-surface">
                    <Icon size={14} className="text-on-surface-variant" aria-hidden="true" />
                    {title}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="flex flex-col gap-sm">
            <p className={kicker}>Early contributors</p>
            <ul className="grid md:grid-cols-3 gap-x-xl border-t border-outline-variant">
              {CONTRIBUTORS.map((c) => (
                <li key={c.first} className="py-md border-b border-outline-variant flex flex-col gap-xs">
                  <h3 className="font-semibold text-body-lg text-on-surface">
                    {c.first} {c.last}
                  </h3>
                  <p className="text-body-md text-on-surface-variant">{c.text}</p>
                </li>
              ))}
            </ul>
          </div>

          {ambassadors.length > 0 && (
            <Link href="/ambassadors" className={`${card} group flex flex-col sm:flex-row sm:items-center gap-md p-lg hover:border-on-surface-variant transition-colors`}>
              <span className="flex items-center shrink-0" aria-hidden="true">
                {faces.map((a, i) => (
                  <span key={a.userId} className={`rounded-[50%] ring-2 ring-surface-container-lowest ${i > 0 ? "-ml-3" : ""}`}>
                    {ambassadorPhoto(a) ? (
                      <Image src={ambassadorPhoto(a)!} alt="" width={48} height={48} className="w-12 h-12 rounded-[50%] object-cover" />
                    ) : (
                      <span className="w-12 h-12 rounded-[50%] bg-surface-container flex items-center justify-center text-primary font-bold text-label-md">
                        {initialsFor(a.displayName)}
                      </span>
                    )}
                  </span>
                ))}
                {more > 0 && (
                  <span className="-ml-3 w-12 h-12 rounded-[50%] ring-2 ring-surface-container-lowest bg-primary text-on-primary flex items-center justify-center font-bold text-label-md">
                    +{more}
                  </span>
                )}
              </span>
              <span className="flex flex-col gap-0.5 min-w-0 flex-1">
                <span className="text-label-lg font-semibold text-on-surface">Ambassadors</span>
                <span className="text-body-md text-on-surface-variant">
                  {ambassadors.length === 1 ? "An IB student bringing" : `${ambassadors.length} IB students bringing`} DiplomaHub to their school.
                </span>
              </span>
              <span className="inline-flex items-center gap-xs font-semibold text-primary shrink-0">
                Meet them <ArrowRight size={18} aria-hidden="true" className="group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          )}
        </div>
      </section>

      {/* The closing ask */}
      <section className={`px-md py-24 text-center ${tint}`} aria-labelledby="about-final">
        <div className={`${wrap} flex flex-col items-center gap-md`}>
          <h2 id="about-final" className={`${h2} md:text-[2.75rem] md:leading-[1.1] text-balance`}>
            Your IB, <PenCircle delay={300}>not alone</PenCircle>.
          </h2>
          <p className={`${lede} max-w-150`}>Free practice, a Hub for every subject, and a library shared by students like you.</p>
          <Link href={ctaHref} className={`${press} ${md}`}>
            Start free
          </Link>
        </div>
      </section>
    </div>
  );
}
