import Link from "next/link";
import { CalendarDays, Gamepad2, Lock, Plus, Sparkles } from "lucide-react";
import { getViewer } from "@/lib/data";
import { getMyMypInterest, getMyPersonalProjectDeadline, type MypInterest, type PpDeadline } from "@/app/lib/actions/myp";
import type { Resource } from "@/app/lib/types";
import { getResourceCountsBySubject, getResourcesPage } from "@/app/lib/actions/resources";
import { MYP_SUBJECT_TAGS } from "@/lib/subjectTags";
import { Greeting } from "@/components/shared/Greeting";
import { Paper } from "@/components/design/Paper";
import { card, h3, kicker, more, press, pressQuiet, sm } from "@/components/design/kit";
import { PenScore } from "@/components/home/marked/pen";
import ResourceHome from "@/components/home/article-section/article-home";
import { MypInterestCard } from "@/components/hub/MypInterestCard";
import { PpDeadlineCard } from "./PpDeadlineCard";
import { AskParentButton } from "@/components/pro/AskParentButton";
import { PRO_COMING_SOON } from "@/lib/plans";
import { euros, freeUntilLabel, joinPrice } from "@/lib/campaign";
import { getCampaignJoined } from "@/lib/data/supabase/campaign";
import { parentPayUrl } from "@/lib/stripe/parent-link";

/**
 * The Personal Project's three criteria (the current framework: A–C, each 0–8,
 * 24 in all; older guides have four criteria out of 32). Lines in our own words.
 */
const PP_CRITERIA = [
  { letter: "A", name: "Planning", line: "Your learning goal and the interest behind it, your product and its success criteria, and a plan to get there." },
  { letter: "B", name: "Applying skills", line: "How your ATL skills helped you reach your learning goal and make your product, shown with process journal extracts." },
  { letter: "C", name: "Reflecting", line: "Your product judged against your own success criteria, and what the project changed in you and your learning." },
];

/** "MYP Sciences" → "Sciences" on the /myp page, where everything is MYP. */
const short = (tag: string) => tag.replace(/^MYP /, "");

/**
 * The MYP student's page, laid out like Home: the desk, a greeting, then the
 * Personal Project, reviews, MYP resources and the rest of DiplomaHub.
 */
export async function MypHome() {
  const [viewer, deadline, interest, latest, counts] = await Promise.all([
    getViewer(),
    getMyPersonalProjectDeadline(),
    getMyMypInterest(),
    getResourcesPage({ subjects: MYP_SUBJECT_TAGS, sort: "newest", pageSize: 12 }),
    getResourceCountsBySubject(),
  ]);
  // While sign-up is open: the student's "pay for me" link for a parent (lib/stripe/parent-link.ts).
  let parent: MypHomeData["parent"] = null;
  if (!viewer.isPro && !PRO_COMING_SOON) {
    const [payUrl, joined] = await Promise.all([parentPayUrl(viewer.id).catch(() => null), getCampaignJoined().catch(() => 0)]);
    if (payUrl) parent = { payUrl, price: euros(joinPrice(joined)), endDate: freeUntilLabel() };
  }
  return (
    <MypHomeView
      firstName={viewer.firstName}
      isPro={viewer.isPro}
      deadline={deadline}
      interest={interest}
      resources={latest.success ? latest.data.items : []}
      perSubject={counts.success ? counts.data : {}}
      parent={parent}
    />
  );
}

export type MypHomeData = {
  firstName: string;
  isPro: boolean;
  deadline: PpDeadline | null;
  interest: MypInterest | null;
  resources: Resource[];
  perSubject: Record<string, number>;
  /** Not Pro, sign-up open: the link a parent pays through. */
  parent?: { payUrl: string; price: string; endDate: string | null } | null;
};

/** The page itself, from its data (/dev/myp feeds it samples). */
export function MypHomeView({ firstName, isPro, deadline, interest, resources, perSubject, parent = null }: MypHomeData) {
  const viewer = { firstName, isPro };
  const total = resources.length;

  return (
    <div className="max-w-[1200px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-xl">
      {/* 1. Greeting + the Personal Project countdown */}
      <header className="flex flex-col md:flex-row md:items-start md:justify-between gap-lg">
        <div className="min-w-0 flex flex-col gap-1">
          <p className={kicker}>MYP</p>
          <Greeting firstName={viewer.firstName} />
          <p className="text-body-lg text-on-surface-variant max-w-[40rem]">
            Your Personal Project, MYP resources and coursework reviews in one place. The Hub, games and streaks are yours too.
          </p>
        </div>
        <PpDeadlineCard initial={deadline} />
      </header>

      {/* 2. The Personal Project, criterion by criterion */}
      <section className="flex flex-col gap-md" aria-labelledby="myp-pp">
        <div className="flex flex-wrap items-end justify-between gap-sm">
          <h2 id="myp-pp" className={kicker}>
            Personal Project
          </h2>
          <Link href="/resources?subject=MYP%20Personal%20Project" className={more}>
            Personal Project resources →
          </Link>
        </div>
        <div className="grid gap-md md:grid-cols-3">
          {PP_CRITERIA.map((c, i) => (
            <Paper
              key={c.letter}
              className="p-lg pr-lg flex flex-col gap-xs"
              margin={<PenScore delay={300 + i * 150} className="text-[1.6rem]">{c.letter}</PenScore>}
            >
              <h3 className={h3}>{c.name}</h3>
              <p className="text-body-md text-on-surface-variant">{c.line}</p>
              <p className="text-label-md text-on-surface-variant/80 pt-xs">Levels 0 to 8</p>
            </Paper>
          ))}
        </div>
      </section>

      {/* 3. Coursework reviews: Pro */}
      <section className="flex flex-col gap-md" aria-labelledby="myp-reviews">
        <h2 id="myp-reviews" className={kicker}>
          Coursework review
        </h2>
        <div className="grid gap-md md:grid-cols-2">
          {[
            { title: "Personal Project review", body: "Upload your report and get a mark for each criterion, with what to fix first to move up a band." },
            { title: "ePortfolio review", body: "Your Arts, Design or PHE ePortfolio checked against the subject's criteria before your teacher marks it." },
          ].map((r) => (
            <div key={r.title} className={`${card} p-lg flex flex-col gap-sm`}>
              <div className="flex items-center justify-between gap-sm">
                <h3 className={h3}>{r.title}</h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-sm py-0.5 text-label-sm font-semibold whitespace-nowrap">
                  <Sparkles size={12} aria-hidden="true" /> Pro · coming soon
                </span>
              </div>
              <p className="text-body-md text-on-surface-variant">{r.body}</p>
              <div className="flex flex-wrap items-center gap-md pt-xs">
                {viewer.isPro && <span className="text-label-md text-on-surface-variant">Included in your Pro when it opens.</span>}
                <a href="#myp-interest" className={more}>
                  Tell us you want it →
                </a>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Get Pro: the whole package now, these reviews when they're ready. A parent pays. */}
      {!viewer.isPro && (
        <Paper raised className="p-lg pr-lg flex flex-col md:flex-row md:items-center md:justify-between gap-md" margin={<Lock size={18} className="text-pen" aria-hidden="true" />}>
          <div className="flex flex-col gap-1 max-w-[38rem]">
            <h3 className={h3}>DiplomaPro, with a parent</h3>
            <p className="text-body-md text-on-surface-variant">
              The whole package now (Bro on every page, your weeks planned, coursework feedback), and these reviews the day they open. For MYP students a parent
              pays: send them your link{parent ? (parent.endDate ? `. Free until ${parent.endDate}` : `. ${parent.price} a month, cancel any time`) : ""}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-md shrink-0">
            {parent ? (
              <AskParentButton payUrl={parent.payUrl} endDate={parent.endDate} price={parent.price} myp label="Send the link to my parent" className={`${press} ${sm}`} />
            ) : null}
            <Link href={parent ? "/pro/join" : "/pro?ref=myp"} className={parent ? more : `${press} ${sm}`}>
              {parent ? "More ways to join →" : "See DiplomaPro"}
            </Link>
          </div>
        </Paper>
      )}

      {/* 4. MYP resources, by subject */}
      <section className="flex flex-col gap-md" aria-labelledby="myp-resources">
        <div className="flex flex-wrap items-end justify-between gap-sm">
          <h2 id="myp-resources" className={kicker}>
            MYP resources
          </h2>
          <Link href="/resources/upload?subject=MYP%20Personal%20Project" className={`${pressQuiet} ${sm}`}>
            <Plus size={14} aria-hidden="true" /> Share a resource
          </Link>
        </div>
        <div className="flex flex-wrap gap-xs">
          {MYP_SUBJECT_TAGS.map((tag) => (
            <Link
              key={tag}
              href={`/resources?subject=${encodeURIComponent(tag)}`}
              className="inline-flex items-center gap-xs rounded-full border border-outline-variant bg-surface-container-lowest px-md py-1.5 text-label-md font-semibold text-on-surface hover:border-primary hover:text-primary"
            >
              {short(tag)}
              <span className="text-on-surface-variant font-normal">{perSubject[tag] ?? 0}</span>
            </Link>
          ))}
        </div>
        {total > 0 ? (
          <div className={`${card} overflow-hidden`}>
            <ResourceHome data={resources} title="New for the MYP" subtitle="Notes, exemplars and guides other MYP students shared." compact />
          </div>
        ) : (
          <div className={`${card} p-lg flex flex-col gap-xs`}>
            <h3 className={h3}>The first MYP resources are on their way</h3>
            <p className="text-body-md text-on-surface-variant">
              Our ambassadors are adding notes, exemplars and Personal Project guides. Got something that helped you? Share it and it shows here.
            </p>
          </div>
        )}
      </section>

      {/* 5. The rest of DiplomaHub works for MYP too */}
      <section className="flex flex-col gap-md" aria-labelledby="myp-more">
        <h2 id="myp-more" className={kicker}>
          Also yours
        </h2>
        <div className="grid gap-md md:grid-cols-2">
          <Link href="/hub" prefetch={false} className={`${card} p-lg flex items-start gap-md hover:border-primary transition-colors`}>
            <CalendarDays size={22} className="text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <span className="flex flex-col gap-1">
              <span className={h3}>Hub</span>
              <span className="text-body-md text-on-surface-variant">Tests, deadlines and Personal Project milestones on one calendar.</span>
            </span>
          </Link>
          <Link href="/games" className={`${card} p-lg flex items-start gap-md hover:border-primary transition-colors`}>
            <Gamepad2 size={22} className="text-primary shrink-0 mt-0.5" aria-hidden="true" />
            <span className="flex flex-col gap-1">
              <span className={h3}>Games</span>
              <span className="text-body-md text-on-surface-variant">Forty-Five, Flags and Deadline: a few minutes a day, with friends.</span>
            </span>
          </Link>
        </div>
      </section>

      {/* 6. What to build next: the question bank comes after the reviews */}
      <section className="flex flex-col gap-md" aria-label="What to build next">
        <h2 className={kicker}>Coming next: an MYP question bank</h2>
        <MypInterestCard initial={interest} />
      </section>
    </div>
  );
}
