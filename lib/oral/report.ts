import { isB, type OralCourse, type OralTurn } from "./types";

// The written feedback on a mock oral. Client-safe: our own names for the
// criteria, never the IB's text.

type Criterion = { id: string; name: string; about: string; max: number };
const A = [
  { id: "A", name: "Knowledge and interpretation", about: "How well you know both extracts and works, and what you make of them for your global issue.", max: 10 },
  { id: "B", name: "Analysis", about: "How you explain the writers' choices and what they do.", max: 10 },
  { id: "C", name: "Focus and organisation", about: "Balance between the two texts, and ideas that lead to each other.", max: 10 },
  { id: "D", name: "Language", about: "How clear, precise and varied your speaking is.", max: 10 },
] as const satisfies Criterion[];
const B = (picture: boolean) =>
  [
    { id: "A", name: "Language", about: "Your vocabulary, your grammar, and how easily you're understood. Leans a little generous: small slips can get tidied up when speech becomes text.", max: 12 },
    { id: "B1", name: picture ? "Your picture" : "Your extract", about: picture ? "How well you used this picture: what it shows, what you make of it, and its link to the culture." : "How well you used this extract: its ideas, your opinions, and the text to back them up.", max: 6 },
    { id: "B2", name: "The conversation", about: "How fully and how deeply you answered the questions.", max: 6 },
    { id: "C", name: "Interaction", about: "Understanding, keeping the conversation going, and adding something of your own.", max: 6 },
  ] as const satisfies Criterion[];
export type OralCriterionId = (typeof A)[number]["id"] | "B1" | "B2";
export type OralCriterion = Criterion & { id: OralCriterionId };
const BY_COURSE: Record<OralCourse, readonly OralCriterion[]> = { langlit: A, lit: A, b_sl: B(true), b_hl: B(false) };
export const criteriaFor = (c: OralCourse) => BY_COURSE[c];

export type OralReport = {
  summary: string;
  criteria: { id: OralCriterionId; mark_low: number; mark_high: number; why: string; strengths: string[]; to_raise: string[] }[];
  moments: { quote: string; kind: "strength" | "develop"; criterion_id: OralCriterionId; comment: string }[];
  questions: string;
  priorities: { title: string; detail: string; practise: string }[];
  /** Language B: things they said, and how to say them. */
  fixes?: { said: string; better: string; why: string }[];
};

const str = { type: "string" } as const;
const list = { type: "array", items: str } as const;
const obj = (properties: Record<string, unknown>) => ({ type: "object", additionalProperties: false, required: Object.keys(properties), properties });

export const reportSchema = (course: OralCourse) => {
  const id = { type: "string", enum: criteriaFor(course).map((c) => c.id) };
  return obj({
  summary: str,
  criteria: { type: "array", items: obj({ id, why: str, strengths: list, to_raise: list, mark_low: { type: "integer" }, mark_high: { type: "integer" } }) },
  moments: { type: "array", items: obj({ quote: str, kind: { type: "string", enum: ["strength", "develop"] }, criterion_id: id, comment: str }) },
  questions: str,
  priorities: { type: "array", items: obj({ title: str, detail: str, practise: str }) },
  ...(isB(course) && { fixes: { type: "array", items: obj({ said: str, better: str, why: str }) } }),
  });
};

const words = (s: string) => ` ${s.toLowerCase().replace(/\u2019/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim()} `;

/** Marks in range, one entry per criterion in order, and only moments they really said. */
export function cleanOralReport(r: OralReport, talk: string, turns: OralTurn[], course: OralCourse): OralReport {
  const said = words([talk, ...turns.filter((t) => t.who === "student").map((t) => t.text)].join(" "));
  const criteria = criteriaFor(course).map((c) => {
    const mark = (n: number) => Math.min(c.max, Math.max(0, Math.round(n)));
    const found = r.criteria.find((x) => x.id === c.id);
    if (!found) throw new Error(`The feedback missed criterion ${c.id}`);
    const [low, high] = [mark(found.mark_low), mark(found.mark_high)].sort((a, b) => a - b);
    return { ...found, mark_low: low, mark_high: Math.min(high, low + 2) };
  });
  return {
    ...r,
    criteria,
    moments: r.moments.filter((m) => m.quote.trim() && said.includes(words(m.quote))).slice(0, 8),
    priorities: r.priorities.slice(0, 3),
    ...(r.fixes && { fixes: r.fixes.filter((f) => f.said.trim() && f.better.trim() && said.includes(words(f.said)) && words(f.said) !== words(f.better)).slice(0, 8) }),
  };
}

/** Two notes on a warm-up, which gets no marks. Kept in the same column as a report. */
export type OralNotes = Record<"strong" | "further", { quote: string; note: string }>;
export const notesSchema = obj({ strong: obj({ quote: str, note: str }), further: obj({ quote: str, note: str }) });
/** Only when both quotes are things they really said. */
export function cleanNotes(n: OralNotes, talk: string, turns: OralTurn[]): OralNotes | null {
  const said = words([talk, ...turns.filter((t) => t.who === "student").map((t) => t.text)].join(" "));
  const ok = ({ quote, note }: OralNotes["strong"]) => !!note.trim() && !!words(quote).trim() && said.includes(words(quote));
  return ok(n.strong) && ok(n.further) ? { strong: n.strong, further: n.further } : null;
}

/** Just the marks, for the sheet at the end of an oral. */
export type OralMarks = { id: OralCriterionId; low: number; high: number }[];
export const marksOf = (r: OralReport): OralMarks => r.criteria.map((c) => ({ id: c.id, low: c.mark_low, high: c.mark_high }));

/** Out of 40 for Language A, 30 for Language B: the marks themselves say which it was. */
export const maxOf = (marks: readonly { id: string }[]) => (marks.some((m) => m.id === "B1") ? 30 : 40);
export const oralTotal = (r: OralReport) => ({
  low: r.criteria.reduce((n, c) => n + c.mark_low, 0),
  high: r.criteria.reduce((n, c) => n + c.mark_high, 0),
  max: maxOf(r.criteria),
});
export const range = (low: number, high: number) => (low === high ? `${low}` : `${low}–${high}`);
