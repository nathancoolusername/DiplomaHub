import type { OralReport } from "./report";
import type { OralTurn } from "./types";

// Puts the examiner's comments back where they belong: beside the words they
// are about, in what the student said. Client-safe.

export type Moment = OralReport["moments"][number];
/** A stretch of speech; `marks` are the quotes in it, in order, as positions in `text`. */
export type Stretch = { text: string; marks: { from: number; to: number; moment: Moment }[] };

const norm = (w: string) => w.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^\p{L}\p{N}']+/gu, "");
type Word = { w: string; from: number; to: number };
const wordsOf = (s: string): Word[] => [...s.matchAll(/[\p{L}\p{N}\u2018\u2019']+/gu)].map((m) => ({ w: norm(m[0]), from: m.index, to: m.index + m[0].length })).filter((x) => x.w);

/** Where `quote` is said in `text`, punctuation and capitals aside. */
export function findQuote(text: string, quote: string): { from: number; to: number } | null {
  const all = wordsOf(text);
  const q = wordsOf(quote).map((x) => x.w);
  if (!q.length) return null;
  for (let i = 0; i + q.length <= all.length; i++) if (q.every((w, k) => all[i + k].w === w)) return { from: all[i].from, to: all[i + q.length - 1].to };
  return null;
}

const sentenceEnd = (s: string, at: number) => {
  const m = /[.!?]+["\u2019\u201D')]*(\s|$)/.exec(s.slice(at));
  return m ? at + m.index + m[0].length : s.length;
};
const sentenceStart = (s: string, at: number) => {
  let start = 0;
  for (const m of s.slice(0, at).matchAll(/[.!?]+["\u2019\u201D')]*\s+/g)) start = m.index + m[0].length;
  return start;
};

/** Cuts a talk so each marked sentence stands on its own, with its comments. */
export function stretches(text: string, moments: Moment[]): { rows: Stretch[]; left: Moment[] } {
  const left: Moment[] = [];
  const found = moments
    .flatMap((moment) => {
      const at = findQuote(text, moment.quote);
      if (!at) left.push(moment);
      return at ? [{ ...at, moment }] : [];
    })
    .sort((a, b) => a.from - b.from);
  const rows: Stretch[] = [];
  let done = 0;
  const push = (from: number, to: number, marks: Stretch["marks"]) => {
    if (text.slice(from, to).trim()) rows.push({ text: text.slice(from, to), marks: marks.map((m) => ({ ...m, from: m.from - from, to: m.to - from })) });
  };
  for (let i = 0; i < found.length; ) {
    const start = Math.max(done, sentenceStart(text, found[i].from));
    let end = sentenceEnd(text, found[i].to);
    const marks: typeof found = [];
    // Two comments on one sentence share a row; overlapping quotes keep the first's line.
    while (i < found.length && found[i].from < end) {
      const from = Math.max(found[i].from, marks.at(-1)?.to ?? 0);
      if (from < found[i].to) marks.push({ ...found[i], from });
      else marks.push({ ...found[i], from: found[i].to });
      end = Math.max(end, sentenceEnd(text, found[i].to));
      i++;
    }
    push(done, start, []);
    push(start, end, marks);
    done = end;
  }
  push(done, text.length, []);
  return { rows, left };
}

/** The whole oral, marked: the talk, then each turn of the questions. */
export function markedOral(talk: string, turns: OralTurn[], moments: Moment[]) {
  const t = stretches(talk, moments);
  let left = t.left;
  const answers = turns.map((turn) => {
    if (turn.who === "examiner") return { who: turn.who, rows: [{ text: turn.text, marks: [] }] as Stretch[] };
    const r = stretches(turn.text, left);
    left = r.left;
    return { who: turn.who, rows: r.rows };
  });
  return { talk: t.rows, answers, left };
}
