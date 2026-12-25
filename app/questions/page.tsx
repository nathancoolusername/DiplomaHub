import type { Metadata } from "next";
import Link from "next/link";
import { PaperStackCheck } from "@/components/home/marked/PaperStackCheck";
import { card, h2, pageLede, pageTitle, wrap } from "@/components/design/kit";
import { Disclaimer, SignUpBand } from "@/components/questions/parts";
import { getQuickCheckSubjects } from "@/lib/marketing/quick-check";
import { PUBLIC_SUBJECTS, getPublicCounts, publicTopics } from "@/lib/marketing/public-questions";

export const revalidate = 86400;

const title = "Free IB practice questions with markschemes, by subject";
const description = "Try IB-style questions in Maths AA and AI, Biology, Chemistry, Physics, Economics and more, each marked like the markscheme. Free, no account needed.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/questions" },
};

// /questions: practice for people without an account. Signed-out visitors who
// open Practice land here (next.config.ts). Same for everyone, so it's static.
export default async function QuestionsPage() {
  const [subjects, counts] = await Promise.all([getQuickCheckSubjects(), getPublicCounts()]);
  return (
    <div className="flex flex-col">
      <section className="px-md pt-12 md:pt-20 pb-20 overflow-x-clip">
        <div className={`${wrap} grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-xl items-center`}>
          <div className="flex flex-col gap-md">
            <h1 className={pageTitle}>Try the questions. See where your marks go.</h1>
            <p className={pageLede}>IB-style questions in every subject below, marked point by point like the real markscheme. No account needed.</p>
            <a href="#subjects" className="self-start text-label-lg font-semibold text-primary hover:underline">
              Pick your subject →
            </a>
          </div>
          <div className="w-full min-w-0 max-w-[560px] mx-auto lg:max-w-none flex flex-col gap-md">
            <PaperStackCheck subjects={subjects} />
            <div className="text-center pt-sm">
              <Disclaimer />
            </div>
          </div>
        </div>
      </section>

      <section id="subjects" className="scroll-mt-20 px-md pb-20">
        <div className={`${wrap} flex flex-col gap-lg`}>
          <h2 className={h2}>Pick a subject</h2>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-md">
            {PUBLIC_SUBJECTS.map((s) => (
              <li key={s.id}>
                <Link href={`/questions/${s.slug}`} prefetch={false} className={`${card} group h-full p-lg flex flex-col gap-xs hover:border-primary`}>
                  <span className="text-headline-md font-semibold tracking-[-0.01em] text-on-surface group-hover:text-primary">{s.name}</span>
                  <span className="text-body-md text-on-surface-variant">{s.essays ? "Paper 2 essay questions" : publicTopics(s.id).map((t) => t.label).join(", ")}</span>
                  <span className="mt-auto pt-sm text-label-md text-on-surface-variant tabular-nums">{counts[s.id].toLocaleString("en-GB")} questions in the bank</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <SignUpBand title="The rest of the bank is free too." body="Make an account to build sets on any topic, see where every mark went, and practise what you dropped before your next test." />
    </div>
  );
}
