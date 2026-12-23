// The mock individual oral: Language A (two texts and a global issue) and
// Language B (a picture at SL, a literary extract at HL). Client-safe.

export type OralLang = "en" | "fr" | "es" | "de";
export type OralCourse = "langlit" | "lit" | "b_sl" | "b_hl";
export const isB = (c: OralCourse) => c === "b_sl" || c === "b_hl";
export type OralExtract = { title: string; by: string; kind: "literary" | "non-literary"; wider: string; text: string;
  /** Pictures of the page, by their storage name. */
  pages?: string[];
  /** Mainly a picture: `text` holds its words and a description. */
  visual?: boolean;
};
export type OralSetup = {
  name: string;
  lang: OralLang;
  course: OralCourse;
  /** The global issue. Language B: the theme (SL) or the extract's title (HL). */
  issue: string;
  /** Two for Language A, one for Language B. */
  extracts: OralExtract[];
  /** The outline, or Language B's notes from the preparation time. */
  outline: string[];
};
export type OralTurn = { who: "examiner" | "student"; text: string };
export type OralKind = "full" | "warmup";

export type OralAsk = {
  /** question: the examiner's next one. debrief: Bro once the recording is off. chat: talking with Bro after that. */
  mode: "question" | "debrief" | "chat";
  setup: OralSetup;
  /** What the student said in the ten minutes. */
  talk: string;
  turns: OralTurn[];
  /** The conversation after the recording. */
  after: OralTurn[];
  secondsLeft: number;
  /** Language B: the last part, about the course themes. "opening": its first question. */
  general?: "opening" | "going";
};

/** What was said, for saving. */
export type OralWords = { talk: string; turns: OralTurn[]; talkMs: number; longestPauseMs: number };

/** Seconds. `general`: how far into the questions Language B moves on to the general discussion. */
export type OralLength = { talk: number; questions: number; general: number | null };
export const oralLength = (course: OralCourse, kind: OralKind): OralLength =>
  isB(course)
    ? kind === "full"
      ? { talk: 240, questions: 600, general: 270 }
      : { talk: 90, questions: 150, general: 80 }
    : kind === "full"
      ? { talk: 600, questions: 300, general: null }
      : { talk: 120, questions: 120, general: null };
/** Supervised preparation before a Language B oral, in minutes. */
export const prepMinutes = (course: OralCourse) => (course === "b_hl" ? 20 : 15);

/** Fewer words than this isn't enough to say anything useful about. */
export const ENOUGH_WORDS = 30;
export const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
/** A full oral with fewer words than this isn't marked, and doesn't use one up (about a minute and a half of talking). */
export const enoughToMark = (course: OralCourse) => (isB(course) ? 120 : 200);
export const saidWords = (w: Pick<OralWords, "talk" | "turns">) =>
  wordCount(w.talk) + w.turns.reduce((n, t) => n + (t.who === "student" ? wordCount(t.text) : 0), 0);
