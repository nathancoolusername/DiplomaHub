import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PaperStackCheck } from "@/components/home/marked/PaperStackCheck";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { card, h2, h3, more, pageLede, pageTitle, wrap } from "@/components/design/kit";
import { QuestionList } from "@/components/questions/QuestionList";
import { Crumbs, Disclaimer, SignUpBand } from "@/components/questions/parts";
import { topicTree } from "@/lib/catalog";
import { LOST_MARKS, PUBLIC_SUBJECTS, getPublicCounts, getPublicEssays, getPublicQuestions, publicSubjectBySlug, publicTopics } from "@/lib/marketing/public-questions";

export const revalidate = 86400;
export const dynamicParams = false;

type Props = { params: Promise<{ subject: string }> };

export const generateStaticParams = () => PUBLIC_SUBJECTS.map((s) => ({ subject: s.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = publicSubjectBySlug((await params).subject);
  if (!s) return {};
  return {
    title: s.essays ? `IB ${s.name} Paper 2 essay questions` : `IB ${s.name} practice questions with markschemes (SL and HL)`,
    description: s.essays
      ? `Free Paper 2 questions for IB ${s.name}, Literature and Language & Literature. Plan one now, no account needed.`
      : `Free IB-style ${s.fullName} questions on every topic, marked like the markscheme. Try them now, no account needed.`,
    alternates: { canonical: `/questions/${s.slug}` },
  };
}

export default async function SubjectQuestionsPage({ params }: Props) {
  const s = publicSubjectBySlug((await params).subject);
  if (!s) notFound();
  const [sheets, essays, counts] = await Promise.all([s.essays ? [] : getPublicQuestions(s.id), s.essays ? getPublicEssays(s.id) : [], getPublicCounts()]);
  const count = counts[s.id].toLocaleString("en-GB");
  const slugs = new Map(publicTopics(s.id).map((t) => [t.code, t.slug]));
  const tree = new Map(topicTree(s.id).map((t) => [t.code, t]));

  return (
    <div className="flex flex-col">
      <section className="px-md pt-12 md:pt-16 pb-20 overflow-x-clip">
        <div className={`${wrap} flex flex-col gap-xl`}>
          <Crumbs trail={[{ name: "Questions", href: "/questions" }, { name: s.name, href: `/questions/${s.slug}` }]} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-16 gap-y-xl items-center">
            <div className="flex flex-col gap-md">
              <h1 className={pageTitle}>{s.essays ? `IB ${s.name} Paper 2 questions` : `IB ${s.name} practice questions`}</h1>
              <p className={pageLede}>
                {s.essays
                  ? `Pick one, plan it for five minutes, and see if your two works can carry it. There are ${count} more once you have a free account.`
                  : `A few from every topic, marked point by point like the real markscheme. No account needed. There are ${count} in the bank.`}
              </p>
            </div>
            {!s.essays && (
              <div className="w-full min-w-0 max-w-[560px] mx-auto lg:max-w-none flex flex-col gap-md">
                <PaperStackCheck subjects={sheets} tabs="Topic" />
                <div className="text-center pt-sm">
                  <Disclaimer />
                </div>
              </div>
            )}
          </div>
          {s.essays && (
            <div className="flex flex-col gap-md">
              <ol className="grid md:grid-cols-2 gap-md">
                {essays.map((e, i) => (
                  <li key={i} lang={s.slug === "french-a" ? "fr" : undefined} className={`${card} p-lg flex gap-sm text-body-lg text-on-surface`}>
                    <span className="font-semibold text-on-surface-variant">{i + 1}.</span>
                    <div className="min-w-0">
                      <MathMarkdown>{e}</MathMarkdown>
                    </div>
                  </li>
                ))}
              </ol>
              <Disclaimer />
            </div>
          )}
        </div>
      </section>

      {!s.essays && (
        <section className="px-md pb-20">
          <div className="max-w-[760px] mx-auto flex flex-col gap-xl">
            <h2 className={h2}>All the questions on this page</h2>
            {sheets.map((sheet) => {
              const subtopics = tree.get(sheet.id)?.subtopics ?? [];
              return (
                <div key={sheet.id} id={slugs.get(sheet.id)} className="scroll-mt-24 flex flex-col gap-md">
                  <div className="flex flex-col gap-xs">
                    <h3 className={h3}>{tree.get(sheet.id)?.name ?? sheet.label}</h3>
                    {/* A topic with its own page lists what it covers there. */}
                    {!LOST_MARKS[s.id]?.[sheet.id] ? (
                      <p className="text-label-md text-on-surface-variant">{subtopics.map((x) => x.shortName + (x.hlOnly ? " (HL)" : "")).join(" · ")}</p>
                    ) : (
                      <Link href={`/questions/${s.slug}/${slugs.get(sheet.id)}`} prefetch={false} className={`${more} self-start`}>
                        Where marks go in {sheet.label.toLowerCase()} →
                      </Link>
                    )}
                  </div>
                  <QuestionList questions={sheet.questions} />
                </div>
              );
            })}
          </div>
        </section>
      )}

      <SignUpBand
        title={s.essays ? `Practise ${s.name}, free.` : `Find your lost marks in ${s.name}.`}
        body={s.essays ? `All ${count} questions, with space to write and the criteria beside you.` : `Build sets on any topic from ${count} questions, see where every mark went, and practise exactly what you dropped.`}
      />
    </div>
  );
}
