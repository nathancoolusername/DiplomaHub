import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { h2, h3, more, pageLede, pageTitle, wrap } from "@/components/design/kit";
import { QuestionList } from "@/components/questions/QuestionList";
import { Desk } from "@/components/questions/Desk";
import { EssayDesk } from "@/components/questions/EssayDesk";
import { Crumbs, Fold, SignUpBand } from "@/components/questions/parts";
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
      <section className="px-md pt-md md:pt-12 pb-20">
        <div className={`${wrap} flex flex-col gap-md md:gap-lg`}>
          <Crumbs trail={[{ name: "Questions", href: "/questions" }, { name: s.name, href: `/questions/${s.slug}` }]} />
          <div className="flex flex-col gap-xs">
            <h1 className={pageTitle}>{s.essays ? `IB ${s.name} Paper 2 questions` : `IB ${s.name} practice questions`}</h1>
            <p className={pageLede}>
              {s.essays ? "Pick one and plan it in five minutes. No account needed." : "Watch one being marked, then try it yourself. No account needed."}
            </p>
          </div>
          {s.essays ? <EssayDesk essays={essays} subject={s} lang={s.slug === "french-a" ? "fr" : undefined} /> : <Desk sheets={sheets} subject={s} path={`questions/${s.slug}`} />}
        </div>
      </section>

      {!s.essays && (
        <section className="px-md pb-20">
          <div className="max-w-[760px] mx-auto flex flex-col gap-xl">
            <h2 className={h2}>What {s.name} covers</h2>
            <ul className="border-t border-outline-variant">
              {sheets.map((sheet) => (
                <li key={sheet.id} className="border-b border-outline-variant py-md flex flex-col gap-xs">
                  <h3 className={h3}>{tree.get(sheet.id)?.name ?? sheet.label}</h3>
                  <p className="text-body-md text-on-surface-variant">{(tree.get(sheet.id)?.subtopics ?? []).map((x) => x.shortName + (x.hlOnly ? " (HL)" : "")).join(" · ")}</p>
                  {LOST_MARKS[s.id]?.[sheet.id] && (
                    <Link href={`/questions/${s.slug}/${slugs.get(sheet.id)}`} prefetch={false} className={`${more} self-start`}>
                      Where marks go in {sheet.label.toLowerCase()} →
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <Fold label={`All ${sheets.reduce((n, x) => n + x.questions.length, 0)} questions and markschemes as a list`}>
              {sheets.map((sheet) => (
                <div key={sheet.id} className="flex flex-col gap-md">
                  <h3 className={h3}>{sheet.label}</h3>
                  <QuestionList questions={sheet.questions} />
                </div>
              ))}
            </Fold>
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
