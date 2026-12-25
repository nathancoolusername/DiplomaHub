import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PaperStackCheck } from "@/components/home/marked/PaperStackCheck";
import { h2, more, pageLede, pageTitle, wrap } from "@/components/design/kit";
import { QuestionList } from "@/components/questions/QuestionList";
import { Crumbs, Disclaimer, SignUpBand } from "@/components/questions/parts";
import { topicTree } from "@/lib/catalog";
import { LOST_MARKS, PUBLIC_SUBJECTS, getPublicQuestions, publicSubjectBySlug, publicTopics } from "@/lib/marketing/public-questions";

export const revalidate = 86400;
export const dynamicParams = false;

type Props = { params: Promise<{ subject: string; topic: string }> };

/** Only topics with their own "where marks go" notes have a page (LOST_MARKS). */
const topicsWithPage = (id: string) => publicTopics(id).filter((t) => LOST_MARKS[id]?.[t.code]);

export const generateStaticParams = () => PUBLIC_SUBJECTS.flatMap((s) => topicsWithPage(s.id).map((t) => ({ subject: s.slug, topic: t.slug })));

async function find(params: Props["params"]) {
  const { subject, topic } = await params;
  const s = publicSubjectBySlug(subject);
  const t = s && topicsWithPage(s.id).find((x) => x.slug === topic);
  return s && t ? { s, t } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await find(params);
  if (!found) return {};
  const { s, t } = found;
  return {
    title: `IB ${s.name} ${t.label} questions with markschemes`,
    description: `Free IB-style ${s.name} ${t.label.toLowerCase()} questions, marked like the markscheme, and where students usually lose marks. No account needed.`,
    alternates: { canonical: `/questions/${s.slug}/${t.slug}` },
  };
}

export default async function TopicQuestionsPage({ params }: Props) {
  const found = await find(params);
  if (!found) notFound();
  const { s, t } = found;
  const sheet = (await getPublicQuestions(s.id)).find((x) => x.id === t.code);
  if (!sheet) notFound();
  const subtopics = topicTree(s.id).find((x) => x.code === t.code)?.subtopics ?? [];
  const others = topicsWithPage(s.id).filter((x) => x.code !== t.code);
  const name = t.label.toLowerCase();

  return (
    <div className="flex flex-col">
      <section className="px-md pt-12 md:pt-16 pb-20 overflow-x-clip">
        <div className={`${wrap} flex flex-col gap-xl`}>
          <Crumbs trail={[{ name: "Questions", href: "/questions" }, { name: s.name, href: `/questions/${s.slug}` }, { name: t.label, href: `/questions/${s.slug}/${t.slug}` }]} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-xl items-center">
            <div className="flex flex-col gap-md">
              <h1 className={pageTitle}>
                IB {s.name} {name} questions
              </h1>
              <p className={pageLede}>
                {sheet.questions.length} questions, marked point by point like the real markscheme. No account needed.
              </p>
            </div>
            <div className="w-full min-w-0 max-w-[560px] mx-auto lg:max-w-none flex flex-col gap-md">
              <PaperStackCheck subjects={[sheet]} tabs="Topic" />
              <div className="text-center pt-sm">
                <Disclaimer />
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="px-md pb-20">
        <div className="max-w-[760px] mx-auto flex flex-col gap-xl">
          <div className="flex flex-col gap-md">
            <h2 className={h2}>Where marks go in {name}</h2>
            <ul className="flex flex-col gap-sm list-disc pl-lg text-body-lg text-on-surface marker:text-pen">
              {LOST_MARKS[s.id]![t.code].map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-md">
            <h2 className={h2}>The questions and their markschemes</h2>
            <QuestionList questions={sheet.questions} />
          </div>
          <div className="flex flex-col gap-md">
            <h2 className={h2}>What {name} covers</h2>
            <ul className="grid sm:grid-cols-2 gap-x-lg gap-y-xs text-body-md text-on-surface-variant">
              {subtopics.map((x) => (
                <li key={x.id}>
                  <span className="tabular-nums text-on-surface">{x.code}</span> {x.shortName}
                  {x.hlOnly && " (HL)"}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-wrap gap-x-lg gap-y-xs">
            {others.map((o) => (
              <Link key={o.code} href={`/questions/${s.slug}/${o.slug}`} prefetch={false} className={more}>
                {o.label} →
              </Link>
            ))}
          </div>
        </div>
      </section>

      <SignUpBand title={`Find your lost marks in ${name}.`} body={`Build sets on any part of ${s.name}, see where every mark went, and practise exactly what you dropped.`} />
    </div>
  );
}
