import type { Level, PaperCode, PaperSpec, Subject, Topic } from "@/lib/data/types";

// What a mock paper is made of, for the build form and Bro. The shape itself is data
// (subjects.papers[].mock: lib/catalog/subjects.json, read by dp_mock_pick in the database);
// here are the rules both use, and the words. All wording is ours, never the IB's.

/** How many options the student sits on this paper (Geography Paper 1), or null. */
export const optionCount = (paper: PaperSpec | undefined, level: Level): number | null => paper?.mock?.options?.[level] ?? null;

/** The topics this paper can be about: Geography Paper 2 is only the core units, and a paper shared by SL and HL has no HL-only topics. */
export function paperTopics(paper: PaperSpec | undefined, level: Level, topics: Topic[]): Topic[] {
  const only = paper?.mock?.topics;
  const hl = level === "HL" && !paper?.mock?.noHl;
  return topics
    .filter((t) => !only || only.includes(t.code))
    .map((t) => ({ ...t, subtopics: t.subtopics.filter((s) => hl || !s.hlOnly) }))
    .filter((t) => t.subtopics.length > 0);
}

/** The ticked topics that fit a paper, and never more options than it has. */
export function fitTopics(paper: PaperSpec | undefined, level: Level, topics: Topic[], ids: string[]): string[] {
  const ok = new Set(paperTopics(paper, level, topics).flatMap((t) => t.subtopics.map((s) => s.id)));
  return ids.filter((id) => ok.has(id)).slice(0, optionCount(paper, level) ?? undefined);
}

type Words = { shape: (level: Level) => string; gap?: string };

const PAPERS: Record<string, Partial<Record<PaperCode, Words>>> = {
  geography: {
    P1: { shape: (l) => `${l === "HL" ? "Three" : "Two"} options, 20 marks each: short questions, then a 10-mark essay.` },
    P2: { shape: () => "One question on each core unit, a fourth question, then a 10-mark essay.", gap: "In the exam the fourth question is about an infographic. Ours isn't yet." },
    P3: { shape: () => "Two essays on one unit: 12 marks, then 16." },
  },
  economics: {
    P1: { shape: () => "Two essays on one topic: (a) for 10 marks, (b) for 15." },
    P2: { shape: () => "Short questions on data and diagrams, 40 marks. The same paper at SL and HL.", gap: "In the exam they all come from one article and end in a 15-mark essay. Ours are separate questions." },
    P3: { shape: () => "Calculations, diagrams and short explanations, 60 marks.", gap: "In the exam it's two long questions, each ending in a 10-mark policy recommendation. Ours are shorter." },
  },
  business: {
    P1: { shape: () => "Section A: 20 marks of short questions. Section B: one 10-mark question. The same paper at SL and HL.", gap: "In the exam it's all about one case study. Ours are separate questions." },
    P2: { shape: (l) => `Section A: ${l === "HL" ? 30 : 20} marks of short questions. Section B: 10 marks of short questions, then a 10-mark one.` },
  },
  ess: {
    P2: { shape: (l) => `Section A: 40 marks of short questions. Section B: ${l === "HL" ? "two 20-mark questions, each" : "a 20-mark question"} ending in a 9-mark essay.` },
  },
  biology: {
    P2: { shape: (l) => `Section A: ${l === "HL" ? 48 : 34} marks of short questions. Section B: ${l === "HL" ? "two longer questions" : "a longer question"} of 16 marks${l === "HL" ? " each" : ""}.` },
  },
  cs: {
    P1: { shape: () => "Questions on theme A, computer science concepts.", gap: "The exam also has a section on the year's case study. Ours doesn't." },
  },
  math_aa: { P3: { shape: () => "Two long problems." } },
  math_ai: { P3: { shape: () => "Two long problems." } },
};

/** One line on how the paper is built, and where ours still differs from the exam. */
export function paperWords(subject: Pick<Subject, "id">, paper: PaperCode | null, level: Level): { shape: string; gap: string | null } | null {
  const w = paper ? PAPERS[subject.id]?.[paper] : undefined;
  return w ? { shape: w.shape(level), gap: w.gap ?? null } : null;
}

/** Why a mock has fewer marks than the real paper, or null when it's full. */
export function shorterBecause(paper: PaperSpec, level: Level, marks: number, topics: number): string | null {
  const full = paper.totalMarks[level] ?? 0;
  if (!marks || marks >= full) return null;
  const name = `Paper ${paper.code.slice(1)}`;
  const options = optionCount(paper, level);
  if (options && topics > 0 && topics < options)
    return `${level} ${name} is ${options} options, ${full} marks. With ${topics === 1 ? "one" : topics}, this mock is ${marks} marks.`;
  return `A full ${name} is ${full} marks. This one has ${marks}: there aren't enough questions ${topics ? "on these topics" : "in the bank"} to fill it exactly.`;
}
