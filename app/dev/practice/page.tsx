import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { Attempt, AttemptAnswer, AttemptResult, PracticeSet, Question, StrengthMap } from "@/lib/data/types";
import { getSubject, getTopicTree } from "@/lib/data";
import { BuildSetForm } from "@/components/practice/build/BuildSetForm";
import { QuestionReports } from "@/components/admin/QuestionReports";
import { ResultsView } from "@/components/practice/results/ResultsView";
import "@/components/design/desk.css";
import { MarkingStep } from "@/components/practice/results/MarkingStep";
import { SetPlayer } from "@/components/practice/player/SetPlayer";
import { MarkPointList } from "@/components/practice/MarkPointList";
import HomeLoading from "@/app/dashboard/loading";
import HubLoading from "@/app/hub/loading";
import { essaySample, photoSample } from "./photo-sample";
import Link from "next/link";
import { CalendarDays, Dumbbell } from "lucide-react";
import { SuggestionCard } from "@/components/shared/SuggestionCard";
import { press, pressQuiet, sm } from "@/components/design/kit";

export const metadata: Metadata = { title: "Practice player (demo)", robots: { index: false } };

// Dev-only: the practice player with three made-up questions (not from the
// bank), no sign-in needed. Saving and finishing call the real actions, so they
// fail here. Not served in production.
const QUESTIONS: Question[] = [
  {
    id: "demo-1",
    subjectId: "math_aa",
    subtopicId: "AHL1.1",
    type: "mcq",
    paper: "P1",
    calculator: false,
    hlOnly: false,
    difficulty: 2,
    totalMarks: 1,
    stemMd: "",
    parts: [{ label: "whole", marks: 1, textMd: "An arithmetic sequence has first term $u_1 = 3$ and common difference $d = 4$. What is $u_{10}$?" }],
    options: [
      { key: "A", textMd: "$36$" },
      { key: "B", textMd: "$39$" },
      { key: "C", textMd: "$40$" },
      { key: "D", textMd: "$43$" },
    ],
  },
  {
    id: "demo-2",
    subjectId: "math_aa",
    subtopicId: "AHL2.1",
    type: "short",
    paper: "P1",
    calculator: false,
    hlOnly: false,
    difficulty: 3,
    totalMarks: 6,
    stemMd: "Let $f(x) = 2x^2 - 8x + 5$.",
    parts: [
      { label: "a", marks: 2, textMd: "Write $f(x)$ in the form $a(x - h)^2 + k$." },
      { label: "b", marks: 2, textMd: "Write down the coordinates of the vertex of the graph of $f$." },
      { label: "c", marks: 2, textMd: "Solve $f(x) = 0$, giving your answers in exact form." },
    ],
    options: null,
  },
  {
    id: "demo-3",
    subjectId: "math_aa",
    subtopicId: "AHL5.1",
    type: "short",
    paper: "P2",
    calculator: true,
    hlOnly: false,
    difficulty: 3,
    totalMarks: 4,
    stemMd: "The curve $y = x^3 - 3x$ has two stationary points. Find their coordinates.",
    parts: [{ label: "whole", marks: 4, textMd: "" }],
    options: null,
  },
];

const SET: PracticeSet = {
  id: "demo-set",
  title: "Sequences, quadratics and calculus",
  subjectId: "math_aa",
  practiceType: "mcq_short",
  settings: { level: "SL", timer: "off", mcqFeedback: "each", answerOn: "screen" },
  questionIds: QUESTIONS.map((q) => q.id),
  shareCode: null,
  saved: false,
  build: null,
};

const ATTEMPT: Attempt = { id: "demo-attempt", setId: SET.id, startedAt: "2026-12-13T12:00:00Z", finishedAt: null, markedAt: null, status: "in_progress", timed: false };

const blank = (questionId: string): AttemptAnswer => ({
  questionId,
  partAnswers: {},
  selectedOption: null,
  onPaper: false,
  tickedPoints: {},
  criterionMarks: {},
  marksAwarded: null,
  markedBy: null,
  flagged: false,
  timeSpentS: 0,
  revealed: false,
});

// ?marks=1: a part's markscheme as the student ticks it.
const SCHEME = {
  label: "a",
  answerMd: "$2(x-2)^2 - 3$",
  markschemeMd: "",
  markPoints: [
    { code: "M1", marks: 1, implied: false, text: "attempt to complete the square, e.g. $2(x^2 - 4x) + 5$" },
    { code: "A1", marks: 1, implied: false, text: "$2(x-2)^2 - 3$" },
    { code: "R1", marks: 1, implied: true, text: "vertex read from the completed form" },
  ],
};

const point = (code: string, text: string, note?: string) => ({ code, marks: 1, implied: false, text, note });
const SCHEMES: AttemptResult["items"][number]["markscheme"][] = [
  { questionId: "demo-1", parts: [], correctOption: "B", workedSolutionMd: "Use $u_n = u_1 + (n-1)d$. So $u_{10} = 3 + 9 \\times 4 = 39$. Option D comes from using $n$ instead of $n - 1$.", criteria: null, feedbackPoints: null },
  {
    questionId: "demo-2",
    correctOption: null,
    workedSolutionMd: "$2(x^2 - 4x) + 5 = 2(x-2)^2 - 3$, so the vertex is $(2, -3)$ and $x = 2 \\pm \\sqrt{\\tfrac{3}{2}}$.",
    criteria: null,
    feedbackPoints: null,
    parts: [
      { label: "a", answerMd: "$2(x-2)^2 - 3$", markschemeMd: "", markPoints: [point("M1", "attempt to complete the square"), point("A1", "$2(x-2)^2 - 3$")] },
      { label: "b", answerMd: "$(2, -3)$", markschemeMd: "", markPoints: [point("A1", "$x = 2$"), point("A1", "$y = -3$")] },
      { label: "c", answerMd: "$2 \\pm \\sqrt{\\tfrac{3}{2}}$", markschemeMd: "", markPoints: [point("M1", "sets their completed square equal to zero"), point("A1", "$x = 2 \\pm \\sqrt{\\tfrac{3}{2}}$", "Both roots, in exact form.")] },
    ],
  },
  {
    questionId: "demo-3",
    correctOption: null,
    workedSolutionMd: "$y' = 3x^2 - 3 = 0$ gives $x = \\pm 1$, so the points are $(1, -2)$ and $(-1, 2)$.",
    criteria: null,
    feedbackPoints: null,
    parts: [{ label: "whole", answerMd: "$(1, -2)$ and $(-1, 2)$", markschemeMd: "", markPoints: [point("M1", "differentiates: $3x^2 - 3$"), point("A1", "$x = \\pm 1$"), point("A1", "$(1, -2)$"), point("A1", "$(-1, 2)$")] }],
  },
];
const ANSWERS: Partial<AttemptAnswer>[] = [
  { selectedOption: "D" },
  { partAnswers: { a: "2(x-2)^2 - 3", b: "(2, -3)", c: "x = 2 + 1.22" }, tickedPoints: { a: [0, 1], b: [0, 1] } },
  { partAnswers: { whole: "3x^2 - 3 = 0, x = 1 and x = -1" }, tickedPoints: { whole: [0, 1] } },
];

// ?results=1: the results page for this set, marked (&won=2: marks won back).
function sampleResult(): AttemptResult {
  const marks = [0, 4, 2];
  const sub = (id: string, code: string, name: string) => ({ id, code, name, shortName: name, hlOnly: false });
  const subs = [sub("AHL1.1", "1.2", "Arithmetic sequences"), sub("AHL2.1", "2.6", "Quadratic functions"), sub("AHL5.1", "5.8", "Stationary points")];
  return {
    attempt: { ...ATTEMPT, status: "marked", finishedAt: "2026-12-13T12:18:00Z", markedAt: "2026-12-13T12:20:00Z" },
    set: SET,
    subject: getSubject("math_aa")!,
    items: QUESTIONS.map((q, i) => ({
      question: q,
      subtopic: subs[i],
      answer: { ...blank(q.id), ...ANSWERS[i], marksAwarded: marks[i], markedBy: "self", revealed: true },
      markscheme: SCHEMES[i],
    })),
    marksEarned: 6,
    marksPossible: 11,
    timeTakenS: 1080,
    examPaceS: 990,
    strengthChanges: [
      { subtopic: subs[1], before: { score: 0.4, level: "developing" }, after: { score: 0.55, level: "solid" } },
      { subtopic: subs[2], before: { score: 0.5, level: "developing" }, after: { score: 0.35, level: "weak" } },
    ],
    isFirstResult: false,
  };
}

export default async function PracticePlayerDemo({ searchParams }: { searchParams: Promise<{ marks?: string; results?: string; won?: string; home?: string; skeleton?: string; photo?: string; pro?: string; free?: string; fail?: string; out?: string; essay?: string; build?: string; reports?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const sp = await searchParams;
  if (sp.results) {
    return (
      <div className="dh-page-bg bg-surface-container-low">
        <ResultsView result={sampleResult()} isPro={false} points={42} wonBack={Number(sp.won) || 0} />
      </div>
    );
  }
  if (sp.build) {
    // ?build=1: "Build your set". The live count needs an account.
    const subject = getSubject("math_aa")!;
    const topics = getTopicTree("math_aa").map((t) => ({ ...t, subtopics: t.subtopics.map((s) => ({ ...s, score: null, level: "none" as const, answeredCount: 0 })) }));
    return (
      <div className="max-w-[1200px] mx-auto px-md md:px-xl py-14">
        <BuildSetForm subject={subject} practiceType="mcq_short" map={{ subject, level: "HL", topics } as unknown as StrengthMap} initialTopics={[]} weakIds={[]} isPro={!!sp.pro} suggestion={null} savedSets={[]} hasMixed />
      </div>
    );
  }
  if (sp.reports) {
    // ?reports=1: Admin's list of reported questions.
    const q = QUESTIONS[0];
    return (
      <div className="max-w-[900px] mx-auto px-md py-14">
        <QuestionReports
          questions={[{ id: q.id, subject: q.subjectId, subtopic: q.subtopicId, type: q.type, stemMd: "", parts: [{ label: "whole", textMd: q.parts[0].textMd, answerMd: "$39$" }], options: q.options!, correctOption: "B", reports: [{ id: "r1", what: "The answer or markscheme is wrong", note: "I get 43", by: "Sample student", at: "2026-12-30T10:00:00Z" }] }]}
        />
      </div>
    );
  }
  if (sp.photo) {
    // ?photo=1: marking from photos, with sample marks (?photo=part leaves two questions for the student, ?photo=free without Pro, ?photo=done the results).
    // ?photo=essay: a typed essay, marked by itself (&free=1 without Pro, &fail=1 when it doesn't work, &out=1 with none left); essaydone: its results.
    if (sp.photo.startsWith("essay")) {
      const { result, marks } = essaySample();
      const marked = { ...result, attempt: { ...result.attempt, status: "marked" as const }, marksEarned: 6, items: result.items.map((it) => ({ ...it, answer: { ...it.answer, marksAwarded: 6, markedBy: "bro" as const, criterionMarks: marks.essays.e1 } })) };
      return (
        <div className="dh-page-bg bg-surface-container-low">
          {sp.photo === "essaydone" ? (
            <ResultsView result={marked} isPro points={42} photos={marks} />
          ) : (
            <MarkingStep result={result} isPro={!sp.free} photos={{ allowance: { cap: 10, left: 9, counted: false, typed: { cap: 20, left: sp.out ? 0 : 19, counted: false } }, marks: null }} photosUrl={`/api/dev/practice/photos?as=${sp.fail ? "fail" : "essay"}`} />
          )}
        </div>
      );
    }
    const { result, marks } = photoSample();
    if (sp.photo === "done")
      return (
        <div className="dh-page-bg bg-surface-container-low">
          <ResultsView result={{ ...sampleResult(), items: result.items.map((it, i) => ({ ...it, answer: { ...it.answer, marksAwarded: [1, 5, 2][i], markedBy: "bro" } })), marksEarned: 8, marksPossible: 11 }} isPro points={42} photos={marks} />
        </div>
      );
    return (
      <div className="dh-page-bg bg-surface-container-low">
        <MarkingStep result={result} isPro={sp.photo !== "free"} photos={{ allowance: { cap: 10, left: 9, counted: false, typed: { cap: 20, left: 19, counted: false } }, marks: null }} photosUrl={`/api/dev/practice/photos?as=${sp.photo}`} />
      </div>
    );
  }
  if (sp.skeleton) return sp.skeleton === "hub" ? <HubLoading /> : <HomeLoading />;
  if (sp.home) {
    // Home's "do this next" row, as DiplomaProHome draws it.
    return (
      <div className="paper-desk py-14">
        <section className="max-w-[1200px] mx-auto px-md md:px-xl grid md:grid-cols-[1fr_auto] gap-sm items-stretch">
          <div className="grid gap-md items-stretch md:grid-cols-2">
            <SuggestionCard compact suggestion={{ id: "a", source: "bro", text: "Your Chemistry test is in 4 days and Energetics is your weakest topic.", actionLabel: "Practise Energetics", action: { type: "subject", subjectId: "chemistry" } }} />
            <SuggestionCard compact suggestion={{ id: "b", source: "rule", text: "You haven't touched Maths AA this week.", actionLabel: "Open Maths AA", action: { type: "subject", subjectId: "math_aa" } }} />
          </div>
          <div className="flex md:flex-col gap-sm md:w-36">
            <Link href="/practice" className={`${press} ${sm} flex-1 justify-center`}>
              <Dumbbell size={18} aria-hidden="true" /> Practice
            </Link>
            <Link href="/hub" className={`${pressQuiet} ${sm} flex-1 justify-center`}>
              <CalendarDays size={18} aria-hidden="true" /> Hub
            </Link>
          </div>
        </section>
      </div>
    );
  }
  if (sp.marks) {
    return (
      <div className="max-w-[720px] mx-auto px-md py-xl">
        <MarkPointList part={SCHEME} ticked={[0, 1]} />
      </div>
    );
  }
  // ?essay=1: an essay question in the player.
  const questions = sp.essay ? essaySample().result.items.map((i) => i.question) : QUESTIONS;
  return (
    <div className="dh-page-bg bg-surface-container-low">
    <SetPlayer
      set={SET}
      attempt={ATTEMPT}
      questions={questions}
      initialAnswers={questions.map((q) => blank(q.id))}
      initialSchemes={{}}
      mcqKeys={{ "demo-1": "B" }}
      examPaceS={0}
      isPro={!!sp.pro}
      photos={sp.pro ? { allowance: { cap: 10, left: sp.pro === "none" ? 0 : 7, counted: false, typed: { cap: 20, left: sp.pro === "none" ? 0 : 19, counted: false } }, marks: null } : null}
      photosUrl={`/api/dev/practice/photos?as=${sp.pro === "fail" ? "fail" : "question"}`}
      level="SL"
    />
    </div>
  );
}
