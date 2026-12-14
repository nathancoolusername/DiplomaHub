import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { MypHomeView } from "@/components/myp/MypHome";
import { MypParentGate } from "@/components/pro/MypParentGate";
import { card, kicker } from "@/components/design/kit";
import "@/components/design/desk.css";

export const metadata: Metadata = { title: "MYP page (demo)", robots: { index: false } };

type Props = { searchParams: Promise<{ v?: string }> };

/** Every MYP view to click through before it goes live. */
const VIEWS = [
  { href: "/dev/myp", label: "Student page, new student", note: "no date, no resources (sample data)" },
  { href: "/dev/myp?v=set", label: "Student page, date set", note: "Pro, 12 March deadline (sample data)" },
  { href: "/myp?view=landing", label: "Landing page", note: "what ambassadors share" },
  { href: "/myp", label: "Your real /myp", note: "log in first: as admin you see the student page with real data; Save puts a real item on your Hub" },
  { href: "/admin/myp", label: "Admin → MYP", note: "log in first" },
  { href: "/dev/myp?v=gate", label: "Pro join, MYP student", note: "the parent question before the card form (sample)" },
  { href: "/pro", label: "Pro FAQ", note: "near the bottom: “I'm in the MYP” answer; the footer has “For MYP students”" },
  { href: "/dev/upload-resource", label: "Share a resource", note: "pick an MYP subject: Year and HL/SL disappear" },
  { href: "/resources?subject=MYP%20Personal%20Project", label: "Library, MYP filter", note: "empty until someone shares one" },
  { href: "/signup?year=MYP&next=%2Fmyp", label: "Sign-up from /myp", note: "“MYP student” picked already" },
];

/** The facts the wording rests on, and where they come from. */
const FACTS = [
  { claim: "Personal Project: A Planning, B Applying skills, C Reflecting, each 0–8, 24 in all", source: "Current framework (school guides 2021+; older guides have 4 criteria / 32)" },
  { claim: "A: learning goal from a personal interest, product + success criteria, a plan", source: "Criterion A strands, school PP guides" },
  { claim: "B: how ATL skills helped the learning goal and the product, process journal extracts as evidence", source: "Criterion B strands; extracts go in the appendices" },
  { claim: "C: product evaluated against own success criteria, impact on self and learning", source: "Criterion C strands" },
  { claim: "ePortfolios: Arts, Design, PHE; teacher marks, IB moderates a sample", source: "ibo.org → MYP → ePortfolios → available subjects" },
  { claim: "Personal Project is externally moderated", source: "ibo.org MYP eAssessment factsheet" },
];

// /myp as an MYP student sees it, with made-up data, without signing in, plus
// the checklist above. ?v=set: a date set, Pro, a wishlist sent. Dev only.
export default async function MypPageDemo({ searchParams }: Props) {
  if (process.env.NODE_ENV === "production") notFound();
  const v = (await searchParams).v;
  const set = v === "set";
  // A made-up link: opening it shows the "doesn't work any more" page.
  const parent = { payUrl: "http://localhost:3000/pro/pay/demo", price: "€9.99", endDate: "4 January" };
  if (v === "gate") {
    return (
      <div className="max-w-[1400px] mx-auto px-md md:px-lg xl:px-xl py-xl flex flex-col gap-lg">
        <MypParentGate {...parent}>
          <div className={`${card} p-lg text-on-surface-variant`}>(The card form, /pro/join&apos;s checkout, opens here.)</div>
        </MypParentGate>
      </div>
    );
  }
  return (
    <div className="paper-desk">
      <div className="max-w-[1200px] mx-auto px-md md:px-xl pt-lg">
        <section className={`${card} p-lg flex flex-col gap-md`} aria-label="Check before it goes live">
          <p className={kicker}>Check before it goes live (dev only)</p>
          <ul className="grid gap-xs md:grid-cols-2">
            {VIEWS.map((v) => (
              <li key={v.href} className="text-body-md">
                <Link href={v.href} className="font-semibold text-primary hover:underline">
                  {v.label}
                </Link>{" "}
                <span className="text-on-surface-variant">· {v.note}</span>
              </li>
            ))}
          </ul>
          <details>
            <summary className="cursor-pointer text-label-lg font-semibold text-on-surface">The facts behind the wording</summary>
            <ul className="flex flex-col gap-xs pt-sm">
              {FACTS.map((f) => (
                <li key={f.claim} className="text-body-md border-l-2 border-outline-variant pl-sm">
                  <span className="text-on-surface">{f.claim}</span>
                  <span className="block text-label-md text-on-surface-variant">{f.source}</span>
                </li>
              ))}
            </ul>
          </details>
        </section>
      </div>
      <MypHomeView
        firstName="Sajid"
        isPro={set}
        deadline={set ? { id: "demo", startsAt: new Date(Date.UTC(2027, 2, 12, 8)).toISOString() } : null}
        interest={set ? { wants: ["pp_review", "eportfolio_review"], note: null } : null}
        resources={[]}
        perSubject={set ? { "MYP Personal Project": 4, "MYP Sciences": 2 } : {}}
        parent={set ? null : parent}
      />
    </div>
  );
}
