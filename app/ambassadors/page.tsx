import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { initialsFor } from "@/app/lib/initials";
import { ambassadorPhoto, getMyAmbassador, getMyAmbassadorApplication, getPublicAmbassadors, LEAD_AMBASSADOR_ID } from "@/lib/ambassadors";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { ApplyForm, Sent } from "@/components/ambassador/ApplyForm";
import { kicker, md, pageLede, pageTitle, press } from "@/components/design/kit";
import { Paper } from "@/components/design/Paper";
import { PenMark } from "@/components/home/marked/pen";

// How students ask to become an ambassador. ig.me opens a DM in the app on phones.
const INSTAGRAM_HANDLE = "the_diplomahub";
const INSTAGRAM_DM = `https://ig.me/m/${INSTAGRAM_HANDLE}`;

export const metadata: Metadata = {
  title: "Ambassadors",
  description: "IB students around the world who help others find DiplomaHub.",
};

// Public list of current ambassadors who show their badge (public_ambassadors),
// and the application form (signed in) or a DM on Instagram.
export default async function AmbassadorsPage() {
  const [ambassadors, uid] = await Promise.all([getPublicAmbassadors(), getCurrentUserId()]);
  const [me, application] = uid ? await Promise.all([getMyAmbassador(uid), getMyAmbassadorApplication(uid).catch(() => null)]) : [null, null];
  const countries = new Set(ambassadors.map((a) => a.country).filter(Boolean)).size;

  return (
    <div className="max-w-[1120px] mx-auto px-md md:px-xl py-14 md:py-16 flex flex-col gap-xl">
      <header className="flex flex-col gap-sm">
        <p className={kicker}>DiplomaHub ambassadors</p>
        <h1 className={pageTitle}>IB students helping IB students</h1>
        <p className={pageLede}>
          Ambassadors bring DiplomaHub to their school. Got a code from one of them? Use it when you sign up or join DiplomaPro and you get an extra IA, EE
          or TOK review.
        </p>
        {ambassadors.length > 1 && countries > 1 && (
          <p className="text-label-lg font-semibold text-on-surface">
            {ambassadors.length} ambassadors in {countries} countries
          </p>
        )}
      </header>

      {ambassadors.length === 0 ? (
        <p className="rounded-xl border border-dashed border-outline-variant p-xl text-center text-body-lg text-on-surface-variant">
          Our first ambassadors are starting soon.
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-md sm:grid-cols-2 lg:grid-cols-3">
          {ambassadors.map((a) => (
            <li key={a.userId} className="min-w-0">
              <Link
                href={`/profile/${a.userId}`}
                prefetch={false}
                className="h-full min-w-0 flex items-center gap-md rounded-xl bg-surface-container-lowest border border-outline-variant p-lg hover:border-on-surface-variant transition-colors"
              >
                {ambassadorPhoto(a) ? (
                  <Image src={ambassadorPhoto(a)!} alt="" width={56} height={56} className="w-14 h-14 rounded-[50%] object-cover shrink-0" />
                ) : (
                  <span className="w-14 h-14 shrink-0 rounded-[50%] bg-surface-container flex items-center justify-center text-primary font-semibold" aria-hidden="true">
                    {initialsFor(a.displayName)}
                  </span>
                )}
                <span className="flex flex-col min-w-0">
                  <span className="font-semibold text-on-surface [overflow-wrap:anywhere]">{a.displayName}</span>
                  {a.userId === LEAD_AMBASSADOR_ID && <span className="text-label-md font-semibold text-pen">Lead Ambassador</span>}
                  {(a.school || a.country) && (
                    <span className="text-body-md text-on-surface-variant [overflow-wrap:anywhere]">{[a.school, a.country].filter(Boolean).join(" · ")}</span>
                  )}
                  <span className="text-label-sm text-on-surface-variant">
                    Since {new Date(a.startedAt).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "Europe/Dublin" })}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Paper
        as="section"
        raised
        id="join"
        className="scroll-mt-24 py-lg pr-lg flex flex-col gap-md"
        aria-labelledby="join-heading"
      >
        <div className="flex flex-col gap-sm">
          <h2 id="join-heading" className="font-semibold tracking-[-0.02em] text-on-surface text-headline-md">
            Want to be an ambassador at your school?
          </h2>
          <ul className="flex flex-col gap-sm text-body-md text-on-surface-variant">
            {PERKS.map((p, i) => (
              <li key={i} className="flex gap-sm items-start">
                <span className="shrink-0 -mt-0.5">
                  <PenMark right size={20} />
                </span>
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>

        {me ? (
          <div className="flex flex-col gap-sm">
            <p className="text-body-md text-on-surface">You&apos;re already an ambassador.</p>
            <Link href="/ambassador" className={`${press} ${md} self-start`}>
              Your ambassador page
            </Link>
          </div>
        ) : application?.status === "pending" ? (
          <Sent again />
        ) : uid ? (
          <ApplyForm />
        ) : (
          <Link
            href={`/login?next=${encodeURIComponent("/ambassadors#join")}`}
            className={`${press} ${md} self-start`}
          >
            Log in to apply
          </Link>
        )}

        {!me && (
          <p className="text-label-md text-on-surface-variant inline-flex flex-wrap items-center gap-xs">
            <MessageCircle className="w-4 h-4" aria-hidden />
            Questions first? DM us on Instagram:
            <a href={INSTAGRAM_DM} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
              @{INSTAGRAM_HANDLE}
            </a>
          </p>
        )}
      </Paper>
    </div>
  );
}

const PERKS: React.ReactNode[] = [
  "DiplomaPro free, and the Ambassador badge on your profile and the leaderboards.",
  <>
    <span className="font-semibold text-on-surface">Good for CAS:</span> telling your school about DiplomaHub, running a session or helping younger
    students with it can be CAS.
  </>,
  <>
    <span className="font-semibold text-on-surface">Good for uni:</span> leadership you can write about in your application, and a reference letter from
    DiplomaHub once 10 students you brought in are on DiplomaPro.
  </>,
  "You start with a trial month; if it goes well, it's the year.",
];
