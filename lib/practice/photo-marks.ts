import type { AttemptResult } from "@/lib/data/types";
import { PLAN_KEY } from "./marking";

// Marking a practice set from photos of the student's pages: what goes in and
// what comes out, checked. Client-safe; the model call is photo-marks-run.ts.

export const PHOTO_PAGES = 8;
/** Pages for one question, during the set. */
export const QUESTION_PAGES = 4;

/** One part (or a whole essay) Bro found on the pages. */
export type PhotoPart = {
  /** What they wrote, as plain text. */
  work: string;
  /** Mark points earned, by index. Essays: none. */
  points: number[];
  comment: string;
  /** Something that decides a mark couldn't be read. Rare: only these go back to the student. */
  check: boolean;
};
/** By question id, then part label ("whole" for an essay). */
export type PhotoMarks = {
  parts: Record<string, Record<string, PhotoPart>>;
  /** Essays: marks by criterion name. */
  essays: Record<string, Record<string, number>>;
};

type Item = AttemptResult["items"][number];
/** The questions a photo can mark: written, and not marked yet. `n`: the number on the paper. */
export const photoQuestions = (items: Item[]) => items.map((item, i) => ({ item, n: i + 1 })).filter(({ item }) => item.question.type !== "mcq" && item.answer.marksAwarded === null);

/** Whether there's something typed to mark (the planning pad isn't). */
export const hasTyped = (a: { partAnswers: Record<string, string> }) => Object.entries(a.partAnswers).some(([k, t]) => k !== PLAN_KEY && !!t?.trim());

/** What's left for the student: questions with something Bro couldn't read, and ones it didn't find. Both empty: the set is marked. */
export function leftToCheck(items: Item[], marks: PhotoMarks) {
  const qs = photoQuestions(items);
  const parts = (q: (typeof qs)[number]) => marks.parts[q.item.question.id];
  return { unsure: qs.filter((q) => Object.values(parts(q) ?? {}).some((p) => p.check)), missing: qs.filter((q) => !parts(q)) };
}

/** What the model sends. */
export type RawPhotoMarks = {
  readable: boolean;
  parts: { question: number; part: string; work: string; points: number[]; comment: string; check: boolean }[];
  essays: { question: number; text: string; marks: { criterion: string; mark: number }[]; comment: string; check: boolean }[];
};

const labelKey = (s: string) => String(s).toLowerCase().replace(/[^a-z0-9]/g, "");

/** Marked without photos: what they wrote is what they typed, not the model's copy of it. A part they left empty has no marks. */
export function withTypedWork(raw: RawPhotoMarks, items: Item[]): RawPhotoMarks {
  const byN = new Map(photoQuestions(items).map((q) => [q.n, q.item.answer.partAnswers]));
  const typed = (n: number, part: string) => {
    const all = Object.entries(byN.get(n) ?? {}).filter(([k]) => k !== PLAN_KEY);
    return (all.find(([k]) => labelKey(k) === labelKey(part)) ?? (all.length === 1 ? all[0] : undefined))?.[1] ?? "";
  };
  return { ...raw, parts: (raw.parts ?? []).map((p) => ({ ...p, work: typed(p.question, p.part), check: false })), essays: (raw.essays ?? []).map((e) => ({ ...e, text: typed(e.question, "whole"), check: false })) };
}

/** Keeps only what's really in this set: known questions, parts, mark points and criteria. */
export function cleanPhotoMarks(raw: RawPhotoMarks, items: Item[]): PhotoMarks {
  const out: PhotoMarks = { parts: {}, essays: {} };
  const byN = new Map(photoQuestions(items).map((q) => [q.n, q.item]));
  const text = (s: string, max: number) => String(s ?? "").trim().slice(0, max);
  for (const p of raw.parts ?? []) {
    const item = byN.get(p.question);
    if (!item || item.question.type === "extended") continue;
    const parts = item.markscheme.parts;
    const label = labelKey(p.part);
    const ms = parts.find((x) => labelKey(x.label) === label) ?? (parts.length === 1 ? parts[0] : undefined);
    const work = text(p.work, 6000);
    if (!ms || !work) continue;
    const points = [...new Set(p.points ?? [])].filter((i) => Number.isInteger(i) && i >= 0 && i < ms.markPoints.length).sort((a, b) => a - b);
    (out.parts[item.question.id] ??= {})[ms.label] = { work, points, comment: text(p.comment, 600), check: !!p.check };
  }
  for (const e of raw.essays ?? []) {
    const item = byN.get(e.question);
    const criteria = item?.markscheme.criteria;
    const work = text(e.text, 30_000);
    if (!item || item.question.type !== "extended" || !criteria || !work) continue;
    const marks: Record<string, number> = {};
    for (const c of criteria) {
      const m = (e.marks ?? []).find((x) => x.criterion === c.name)?.mark;
      if (typeof m === "number") marks[c.name] = Math.max(0, Math.min(c.maxMarks, Math.round(m)));
    }
    out.parts[item.question.id] = { whole: { work, points: [], comment: text(e.comment, 900), check: !!e.check } };
    out.essays[item.question.id] = marks;
  }
  return out;
}

/** Their ticks with Bro's put in, for the parts it found. */
export function withPhotoTicks(ticks: Record<string, Record<string, number[]>>, marks: PhotoMarks): Record<string, Record<string, number[]>> {
  const next = { ...ticks };
  for (const [q, parts] of Object.entries(marks.parts)) {
    if (marks.essays[q]) continue;
    next[q] = { ...next[q], ...Object.fromEntries(Object.entries(parts).map(([label, p]) => [label, p.points])) };
  }
  return next;
}

/** Answers whose ticks from a photo went missing (the page was closed while Bro was marking) get them back. An emptied list of ticks is the student's own choice. */
export function withLostTicks<A extends { questionId: string; tickedPoints: Record<string, number[]>; partAnswers: Record<string, string>; onPaper: boolean }>(answers: A[], marks: PhotoMarks): A[] {
  return answers.map((a) => {
    const read = marks.parts[a.questionId];
    if (!read || marks.essays[a.questionId] || Object.keys(a.tickedPoints).length) return a;
    const typed = Object.fromEntries(Object.entries(a.partAnswers).filter(([, t]) => t?.trim()));
    const work = Object.fromEntries(Object.entries(read).map(([label, p]) => [label, p.work]));
    return { ...a, tickedPoints: Object.fromEntries(Object.entries(read).map(([label, p]) => [label, p.points])), partAnswers: { ...work, ...typed }, onPaper: a.onPaper || !Object.keys(typed).length };
  });
}

/** Only the marks for these questions; null when there are none. */
export function marksFor(marks: PhotoMarks | null | undefined, ids: string[]): PhotoMarks | null {
  if (!marks) return null;
  const only = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([q]) => ids.includes(q)));
  const parts = only(marks.parts);
  return Object.keys(parts).length ? { parts, essays: only(marks.essays) } : null;
}
