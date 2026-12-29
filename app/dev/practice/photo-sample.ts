import { getSubject } from "@/lib/data";
import type { AttemptAnswer, AttemptResult, Question } from "@/lib/data/types";
import type { PhotoMarks } from "@/lib/practice/photo-marks";

// Made-up questions, marked from photos, for /dev/practice?photo=1.

const q = (id: string, over: Partial<Question>): Question => ({ id, subjectId: "math_aa", subtopicId: "SL2.6", type: "short", paper: "P1", calculator: false, hlOnly: false, difficulty: 3, totalMarks: 5, stemMd: "", parts: [], options: null, ...over });
const pt = (code: string, text: string, implied = false) => ({ code, marks: 1, implied, text });
const answer = (questionId: string, over: Partial<AttemptAnswer> = {}): AttemptAnswer => ({ questionId, partAnswers: {}, selectedOption: null, onPaper: true, tickedPoints: {}, criterionMarks: {}, marksAwarded: null, markedBy: null, flagged: false, timeSpentS: 0, revealed: true, ...over });
const sub = { id: "SL2.6", code: "2.6", name: "Quadratic functions", shortName: "Quadratics", hlOnly: false };
const blank = { correctOption: null, workedSolutionMd: "", criteria: null, feedbackPoints: null };

/** ?photo=essay: one typed essay, waiting for Bro. */
export function essaySample(): { result: AttemptResult; marks: PhotoMarks } {
  const { result } = photoSample();
  const text = "Climate change shapes the nexus because droughts cut water, food and energy at once. In Malawi most electricity comes from hydropower on the Shire River, so a dry year means less power and smaller harvests.\n\nHowever, population growth matters too. In South Africa demand is rising faster than supply.\n\nIn conclusion, climate change is the most important factor, but it acts together with population.";
  const criterion = "Overall: knowledge, application, evaluation and skills";
  return {
    result: {
      ...result,
      set: { ...result.set, title: "Geography Paper 2 essay", subjectId: "geography", practiceType: "essay" },
      subject: getSubject("geography")!,
      items: [{
        question: q("e1", { subjectId: "geography", type: "extended", paper: "P2", totalMarks: 10, parts: [{ label: "whole", marks: 10, textMd: "\u201cThe most important factor influencing the water\u2013food\u2013energy nexus is climate change.\u201d To what extent do you agree?" }] }),
        subtopic: { ...sub, id: "geo", code: "3.2", name: "Resource security", shortName: "Resource security" },
        answer: answer("e1", { onPaper: false, partAnswers: { whole: text } }),
        markscheme: { questionId: "e1", ...blank, parts: [], criteria: [{ name: criterion, maxMarks: 10, bands: [{ min: 1, max: 4, descriptor: "General, with little detail or structure." }, { min: 5, max: 6, descriptor: "Partly answers the question; limited evaluation." }, { min: 7, max: 8, descriptor: "Answers most of the question with a structured, supported argument." }, { min: 9, max: 10, descriptor: "Answers every part with a well-structured, evaluative argument." }] }] },
      }],
      marksEarned: 0, marksPossible: 10,
    },
    marks: { parts: { e1: { whole: { work: text, points: [], comment: "Clear chain from drought to power to food in Malawi. South Africa needs a figure to weigh against it.", check: false } } }, essays: { e1: { [criterion]: 6 } } },
  };
}

export function photoSample(part = false): { result: AttemptResult; marks: PhotoMarks } {
  const items = [
    {
      question: q("p1", { type: "mcq", totalMarks: 1, parts: [{ label: "whole", marks: 1, textMd: "What is $2^5$?" }], options: ["10", "32", "25", "64"].map((t, i) => ({ key: "ABCD"[i], textMd: t })) }),
      subtopic: sub,
      answer: answer("p1", { selectedOption: "B", marksAwarded: 1, markedBy: "auto" }),
      markscheme: { questionId: "p1", parts: [], ...blank, correctOption: "B" },
    },
    {
      question: q("p2", { totalMarks: 5, stemMd: "Let $f(x) = x^2 - 2x - 2$ and $g(x) = 2x + 3$.", parts: [{ label: "a", marks: 2, textMd: "Show that the graphs meet where $x^2 - 4x - 5 = 0$." }, { label: "b", marks: 3, textMd: "Solve this equation." }] }),
      subtopic: sub,
      answer: answer("p2"),
      markscheme: { questionId: "p2", ...blank, parts: [{ label: "a", answerMd: "$x^2 - 4x - 5 = 0$", markschemeMd: "", markPoints: [pt("M1", "$x^2 - 2x - 2 = 2x + 3$"), pt("A1", "$x^2 - 4x - 5 = 0$")] }, { label: "b", answerMd: "$x = -1$, $x = 5$", markschemeMd: "", markPoints: [pt("M1", "$(x - 5)(x + 1) = 0$", true), pt("A1", "$x = -1$"), pt("A1", "$x = 5$")] }] },
    },
    {
      question: q("p3", { totalMarks: 5, stemMd: "Let $z = 1 + i$.", parts: [{ label: "a", marks: 2, textMd: "Write $z$ in the form $r(\\cos\\theta + i\\sin\\theta)$." }, { label: "b", marks: 3, textMd: "Find $z^8$." }] }),
      subtopic: sub,
      answer: answer("p3"),
      markscheme: { questionId: "p3", ...blank, parts: [{ label: "a", answerMd: "$\\sqrt2(\\cos\\frac\\pi4 + i\\sin\\frac\\pi4)$", markschemeMd: "", markPoints: [pt("A1", "$r = \\sqrt2$"), pt("A1", "$\\theta = \\frac{\\pi}{4}$")] }, { label: "b", answerMd: "$16$", markschemeMd: "", markPoints: [pt("M1", "$(\\sqrt2)^8$"), pt("M1", "$\\cos 2\\pi + i\\sin 2\\pi$", true), pt("A1", "$16$")] }] },
    },
  ];
  const marks: PhotoMarks = {
    essays: {},
    parts: {
      p2: { a: { work: "x² - 2x - 2 = 2x + 3\nx² - 4x - 5 = 0", points: [0, 1], comment: "", check: false }, b: { work: "(x - 5)(x + 1) = 0\nx = 5, x = -1", points: [0, 1, 2], comment: "Clean factorising.", check: false } },
      ...(!part && { p3: { a: { work: "r = √2\nθ = π/2", points: [0], comment: "The two parts of z are equal, so the angle is π/4, not π/2. That cost the second mark.", check: false }, b: { work: "z⁸ = (√2)⁸ (cos 4π + i sin 4π) = 8", points: [1], comment: "Your angle follows on from (a), so you keep that method mark, but (√2)⁸ is 16, not 8.", check: false } } }),
    },
  };
  if (part) marks.parts.p2.b = { ...marks.parts.p2.b, work: "(x - 5)(x + 1) = 0\nx = 5, x = [unclear]", points: [0, 2], comment: "The second solution is smudged.", check: true };
  return {
    marks,
    result: {
      attempt: { id: "demo-attempt", setId: "demo-set", startedAt: "2026-12-13T12:00:00Z", finishedAt: "2026-12-13T12:18:00Z", markedAt: null, status: "marking", timed: false },
      set: { id: "demo-set", title: "Quadratics and complex numbers", subjectId: "math_aa", practiceType: "mcq_short", settings: { level: "SL", timer: "off", mcqFeedback: "each", answerOn: "paper" }, questionIds: ["p1", "p2", "p3"], shareCode: null, saved: false, build: null },
      subject: getSubject("math_aa")!,
      items,
      marksEarned: 1, marksPossible: 11, timeTakenS: 1080, examPaceS: 990, strengthChanges: [], isFirstResult: false,
    },
  };
}
