import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import type { BuildSettings, PracticeType } from "@/lib/data/types";
import { getFinishedSetCount, getSavedSets, getSet, getSetQuestions, getStrengthMap, getSubjectsWithQuestions, getSuggestions, getUserSubject, getViewer, hasOpenAttempt, subjectHasMixed } from "@/lib/data";
import { links } from "@/lib/practice/links";
import { onPaper, PRACTICE_TYPES } from "@/lib/practice/practice-types";
import { BuildSetForm } from "@/components/practice/build/BuildSetForm";
import { pageTitle } from "@/components/design/kit";

type Props = {
  params: Promise<{ subjectId: string; type: string }>;
  searchParams: Promise<{ topics?: string; set?: string; on?: string }>;
};

function isPracticeType(t: string): t is PracticeType {
  return t in PRACTICE_TYPES;
}

/** Until this many finished sets, Build your set starts on 5 questions. */
const NEW_STUDENT_SETS = 3;

export const metadata: Metadata = { title: "Build your set" };

// One page per practice type: "Build your set", Bro's suggestion + Auto
// (Pro), the form, then the set actions and Go.
export default async function BuildPage({ params, searchParams }: Props) {
  const [{ subjectId, type }, { topics, set: setId, on }] = await Promise.all([params, searchParams]);
  if (!isPracticeType(type)) notFound();

  // All at once (they're all reads); the checks below still run in order.
  const [viewer, us, practiceIds, map, allSuggestions, savedSets, set, finished, hasMixed] = await Promise.all([
    getViewer(),
    getUserSubject(subjectId),
    getSubjectsWithQuestions().catch(() => null),
    getStrengthMap(subjectId),
    getSuggestions("build", subjectId),
    getSavedSets(subjectId),
    setId ? getSet(setId) : Promise.resolve(null),
    getFinishedSetCount().catch(() => 0),
    type === "mcq_short" ? subjectHasMixed(subjectId).catch(() => false) : false,
  ]);
  if (!us || !us.subject.supportedTypes.includes(type)) notFound();
  // No questions for this subject yet: the subject page explains it.
  if (practiceIds && !practiceIds.includes(subjectId)) redirect(links.subject(subjectId));
  // A set done by hand is an ordinary set: marking from photos comes at the end of it.
  if (type === "grade_own") redirect(onPaper(us.subject));
  if (!map) notFound();
  const suggestions = viewer.isPro ? allSuggestions : [];

  // Only topics that exist in this syllabus (and the student's level) can be preselected.
  const known = new Set(map.topics.flatMap((t) => t.subtopics.map((s) => s.id)));
  const initialTopics = (topics ?? "").split(",").filter((id) => known.has(id));
  const weakIds = map.topics
    .flatMap((t) => t.subtopics)
    .filter((s) => s.level === "weak" || s.level === "developing")
    .map((s) => s.id);

  // ?set=<id>: change one of your sets with the same form.
  let editing: { setId: string; title: string; locked: boolean; settings: BuildSettings } | null = null;
  if (setId) {
    if (!set) notFound();
    if (set.subjectId !== subjectId || set.practiceType !== type) redirect(links.editSet(set));
    const [questions, locked] = await Promise.all([set.build ? Promise.resolve([]) : getSetQuestions(set.id), hasOpenAttempt(set.id)]);
    // Sets from before settings were stored: work them out from the questions.
    const types = new Set(questions.map((q) => q.type));
    const b = set.build ?? {
      subtopicIds: [...new Set(questions.map((q) => q.subtopicId))].filter((id) => known.has(id)),
      questionType: types.size === 1 && types.has("mcq") ? "mcq" : types.size === 1 && types.has("short") ? "short" : "mix",
      count: set.questionIds.length,
      difficulty: "mixed",
    };
    editing = {
      setId: set.id,
      title: set.title,
      locked,
      settings: {
        subtopicIds: (b.subtopicIds ?? []).filter((id) => known.has(id)),
        questionType: b.questionType ?? "mix",
        count: b.count ?? set.questionIds.length,
        difficulty: b.difficulty ?? "mixed",
        paper: b.paper ?? null,
        calculator: b.calculator ?? true,
        includeHl: b.includeHl ?? us.level === "HL",
        ...(b.mixed ? { mixed: true } : {}),
        timer: set.settings.timer,
        mcqFeedback: set.settings.mcqFeedback,
        answerOn: set.settings.answerOn,
      },
    };
  }


  return (
    <div className="max-w-[1200px] mx-auto px-md md:px-xl pt-12 md:pt-14 flex flex-col gap-lg">
      <header className="flex flex-col gap-xs">
        <Link href={links.subject(subjectId)} className="self-start inline-flex items-center gap-xs text-label-md text-on-surface-variant hover:text-primary">
          <ChevronLeft size={14} aria-hidden="true" /> {us.subject.shortName}
        </Link>
        <h1 className={pageTitle}>{editing ? "Change your set" : "Build your set"}</h1>
        <p className="text-body-lg text-on-surface-variant">
          {us.subject.shortName} {us.level} · {PRACTICE_TYPES[type].title}
        </p>
      </header>

      <BuildSetForm
        // A different set (or none) is a fresh form.
        key={editing?.setId ?? "new"}
        editing={editing}
        paper={on === "paper"}
        subject={us.subject}
        practiceType={type}
        map={map}
        initialTopics={initialTopics}
        weakIds={weakIds}
        hasMixed={hasMixed}
        isPro={viewer.isPro}
        suggestion={suggestions[0] ?? null}
        savedSets={savedSets}
        // First sets are short: 5 questions finish far more often than 10.
        defaultCount={finished < NEW_STUDENT_SETS ? 5 : 10}
      />
    </div>
  );
}
