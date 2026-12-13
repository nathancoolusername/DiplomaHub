import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BookOpen, Lightbulb, MessageSquareText, Users } from "lucide-react";
import { initialsFor } from "@/app/lib/initials";
import { getPublicAmbassadors } from "@/lib/ambassadors";

export const metadata: Metadata = {
  title: "About",
  description:
    "DiplomaHub's mission is to help IB students never navigate the Diploma Programme alone — meet the team behind it.",
  alternates: { canonical: "/about" },
};

// A constant link (rather than checking the session) keeps this page fully
// static — /login already sends anyone who's signed in straight to "/".
const ctaHref = "/login";

// The ambassador list is public (no cookies), so the page stays ISR.
export const revalidate = 3600;

// Faces shown in the ambassadors link; the rest become "+N".
const MAX_AMBASSADOR_FACES = 5;

const SAJID_ID = "900e82ba-7e3b-4d83-9515-f4eb1bfb9408";
const SAJID_AVATAR =
  "https://gmfqdkbghbxdlxffwfca.supabase.co/storage/v1/object/public/avatars/900e82ba-7e3b-4d83-9515-f4eb1bfb9408/avatar.webp?v=1797150702076";

const SAJID_ROLES = [
  { icon: BookOpen, title: "Resources", text: "Uploads notes and study resources for other IB students." },
  { icon: Users, title: "Community", text: "Leads the community and brings new students in." },
  { icon: Lightbulb, title: "Ideas", text: "Suggests new features and what to build next." },
  { icon: MessageSquareText, title: "Feedback", text: "Tests what we ship and says honestly what works." },
];

export default async function About() {
  const ambassadors = await getPublicAmbassadors().catch(() => []);
  const faces = ambassadors.slice(0, MAX_AMBASSADOR_FACES);
  const more = ambassadors.length - faces.length;

  return (
    <div className="flex flex-col gap-[70px] dh-page-bg bg-surface-container-low ">
      <div className="flex flex-col gap-margin justify-content-center items-center place-content-center min-h-[500px] md:h-[700px] px-md md:px-[60px] py-20">
        <p className="uppercase text-primary text-headline-md">
          Our community mission
        </p>
        <h1 className="text-display-lg font-serif font-bold">
          Empowering every IB student through shared wisdom.
        </h1>
        <p className="text-headline-md text-on-surface-variant text-center w-full max-w-300">
          DiplomaHub is the home for the next generation of global thinkers.
          We&apos;ve built a space where students and educators walk together,
          transforming the lifelong IB learner journey into a collaborative
          adventure defined by warmth, clarity, and mutual support.
        </p>
        <Link href={ctaHref}>
          <button
            className={`bg-primary text-on-primary rounded-lg hover:opacity-90 transition-opacity cursor-pointer flex flex-row gap-sm text-headline-md px-20 py-lg`}
          >
            Join the Community
          </button>
        </Link>
      </div>

      <div className="flex flex-col md:flex-row justify-between md:min-h-[600px] px-md md:px-[50px] py-[30px] gap-margin bg-surface-container-low">
        <div className="flex flex-col gap-lg md:basis-2/5">
          <h2 className="text-headline-lg font-serif font-bold">Our Journey</h2>
          <div className="h-1 w-15 border-t-5 border-primary rounded-xl " />
          <p className="text-body-lg text-on-surface-variant">
            From a simple idea to a polished <b>Free</b> website.
          </p>
        </div>
        <div className="flex flex-col gap-lg bg-surface-container-lowest border-1 border-outline-variant rounded-xl md:basis-3/5 p-lg md:p-[60px]  hover:drop-shadow-xl/10 transition hover:border-primary">
          <p className="text-sm/8 tracking-wide">
            We know what it feels like to work late nights, to try to find the
            &quot;perfect&quot; EE question, to withstand the pressure of IAs.
            DiplomaHub was founded by a group of top IB students who realized
            that while the IB is tough, nobody should have to navigate it alone.
          </p>
          <p className="font-serif text-headline-lg text-primary px-6 py-4 bg-surface-container border-l-4 border-primary rounded-lg mb-4 italic">
            &quot;The IB teaches you to think independently, but nobody said you
            have to figure it out alone.&quot;
          </p>
          <p className="text-sm/8 tracking-wide">
            Today, DiplomaHub is a thriving ecosystem. By blending modern
            technology with a clean design and academic values, we&apos;ve
            created a digital sanctuary where every student can find the
            &quot;calm competence&quot; they need to excel and, more
            importantly, to enjoy the process of learning.
          </p>
        </div>
      </div>

      <div className="flex flex-col px-md md:px-[50px] py-[30px] gap-lg">
        <h2 className="text-headline-lg font-serif font-bold self-center">
          The Hearts & Minds
        </h2>
        <p className="text-body-lg text-on-surface-variant self-center mb-10">
          Meet the students dedicated to making your IB experience exceptional.
        </p>
        <p className="text-headline-md text-primary font-bold font-serif rounded-full bg-surface-container-lowest p-md self-center">
          DP2 Students at Bonn International School
        </p>
        <div className="flex flex-col gap-lg rounded-xl justify-between px-lg py-lg bg-surface-container-lowest hover:drop-shadow-xl/10 transition">
          <div className="flex flex-col gap-lg self-center">
            <p className="uppercase text-primary text-headline-md">
              Founder & CTO
            </p>
            <h3 className="text-headline-lg font-serif font-bold ">
              Andy <b className="text-primary">Nathan</b> Pieume Tchiyep
            </h3>
            <p className="text-headline-md">
              Nathan built DiplomaHub from the ground up. He designed,
              developed, and shipped every part of the platform himself. His
              vision is simple: give every IB student access to the kind of
              practical resources that usually only comes from knowing the right
              people and where to look.
            </p>
          </div>
          <p className="font-serif text-headline-lg text-primary px-6 py-4 bg-surface-container border-l-4 border-primary rounded-lg mb-4 italic">
            “I was a DP1 student with no idea what I was doing. DiplomaHub is
            what I wish existed then.”
          </p>
        </div>
        <div className="relative overflow-hidden flex flex-col md:flex-row gap-lg md:gap-xl rounded-xl p-lg md:p-xl bg-surface-container-lowest border border-outline-variant hover:border-primary hover:drop-shadow-xl/10 transition">
          <div aria-hidden="true" className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-[50%] bg-primary/10 blur-3xl" />
          <Link href={`/profile/${SAJID_ID}`} className="relative self-center shrink-0">
            <Image
              src={SAJID_AVATAR}
              alt="Sajid"
              width={176}
              height={176}
              className="w-36 h-36 md:w-44 md:h-44 rounded-[50%] object-cover ring-4 ring-primary/30 ring-offset-4 ring-offset-surface-container-lowest"
            />
          </Link>
          <div className="relative flex flex-col gap-md min-w-0">
            <div className="flex flex-col gap-xs">
              <p className="uppercase text-primary text-headline-md">Lead Ambassador</p>
              <h3 className="text-headline-lg font-serif font-bold">
                <b className="text-primary">Sajid</b>
              </h3>
              <p className="text-headline-md">
                Sajid leads DiplomaHub&apos;s ambassadors. He shares resources, runs community
                activities and helps shape the site with his ideas and honest feedback.
              </p>
            </div>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-sm">
              {SAJID_ROLES.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex gap-sm rounded-lg bg-surface-container p-md">
                  <span className="w-9 h-9 shrink-0 rounded-[50%] bg-primary/15 text-primary flex items-center justify-center" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <span className="flex flex-col min-w-0">
                    <span className="font-semibold text-on-surface">{title}</span>
                    <span className="text-body-md text-on-surface-variant">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-lg">
          <div className="flex flex-col gap-lg rounded-xl p-lg bg-surface-container-lowest hover:drop-shadow-xl/10 transition">
            <p className="uppercase text-primary text-headline-md">
              Early Contributor
            </p>
            <h3 className="text-headline-lg font-serif font-bold ">
              <b className="text-primary">Sidharth</b> Pillai
            </h3>
            <p>
              Sidarth was one of the first people to join DiplomaHub,
              contributing a few early articles and resources.
            </p>
          </div>
          <div className="flex flex-col gap-lg rounded-xl p-lg bg-surface-container-lowest hover:drop-shadow-xl/10 transition">
            <p className="uppercase text-primary text-headline-md">
              Early Contributor
            </p>
            <h3 className="text-headline-lg font-serif font-bold ">
              <b className="text-primary">Arnav</b> Kapoor
            </h3>
            <p>
              Arnav contributed some of the first articles on DiplomaHub and
              shared feedback during early product discussions.
            </p>
          </div>
          <div className="flex flex-col gap-lg rounded-xl p-lg bg-surface-container-lowest hover:drop-shadow-xl/10 transition">
            <p className="uppercase text-primary text-headline-md">
              Early Contributor
            </p>
            <h3 className="text-headline-lg font-serif font-bold ">
              <b className="text-primary">Adarsh</b> Raghavan
            </h3>
            <p>
              Adarsh helped seed the platform with resources from his own IB
              experience and gave early feedback on the design.
            </p>
          </div>
        </div>
        {ambassadors.length > 0 && (
          <Link
            href="/ambassadors"
            className="group flex flex-col sm:flex-row sm:items-center gap-md rounded-xl p-lg bg-surface-container-lowest border border-outline-variant hover:border-primary hover:drop-shadow-xl/10 transition"
          >
            <span className="flex items-center shrink-0" aria-hidden="true">
              {faces.map((a, i) => (
                <span key={a.userId} className={`rounded-[50%] ring-2 ring-surface-container-lowest ${i > 0 ? "-ml-3" : ""}`}>
                  {a.avatarUrl ? (
                    <Image src={a.avatarUrl} alt="" width={48} height={48} className="w-12 h-12 rounded-[50%] object-cover" />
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
            <span className="flex flex-col gap-xs min-w-0 flex-1">
              <span className="uppercase text-primary text-label-lg font-semibold">Ambassadors</span>
              <span className="text-body-lg text-on-surface">
                {ambassadors.length === 1 ? "An IB student bringing" : `${ambassadors.length} IB students bringing`} DiplomaHub to their school.
              </span>
            </span>
            <span className="inline-flex items-center gap-xs font-semibold text-primary shrink-0">
              Meet them <ArrowRight size={18} aria-hidden="true" className="group-hover:translate-x-0.5 transition-transform" />
            </span>
          </Link>
        )}
      </div>

      <div className="flex flex-col gap-margin justify-content-center items-center place-content-center bg-primary min-h-[300px] md:h-[400px] px-md md:px-[60px] py-[40px] ">
        <h2 className="text-display-lg font-serif font-bold text-on-primary">
          Ready to start your journey?
        </h2>
        <p className="text-headline-md text-on-primary text-center w-full max-w-300">
          Join other students and teachers who are redefining academic
          excellence through collaboration..
        </p>
        <Link href={ctaHref}>
          <button
            className={`bg-on-primary text-primary rounded-lg hover:opacity-90 transition-opacity cursor-pointer flex flex-row gap-sm text-headline-md px-20 py-lg`}
          >
            Join the Community
          </button>
        </Link>
      </div>
    </div>
  );
}
