// How a spoken conversation is timed: when someone has finished talking, and
// what their delivery was like. Pure functions, tested in scripts/oral/test.mts.
// English has its own, finer rules here; the other languages' are in ears.ts.

import { EARS } from "./ears";
import type { OralLang } from "./types";

type Other = Exclude<OralLang, "en">;
const clean = (s: string) => s.replace(/\u2019/g, "'");
/** \b only knows English letters, so words are bounded by "not a letter" instead. */
const build = (l: Other) => {
  const e = EARS[l];
  const end = "[\\s.!?,…]*$";
  return {
    hanging: new RegExp(`(?:^|[^\\p{L}])(?:${e.hanging})[\\s,.…-]*$`, "iu"),
    closing: new RegExp(`(^|[^\\p{L}])(?:${e.closing})${end}`, "iu"),
    stop: new RegExp(`^(?:(?:${e.before})[\\s,]+)*(?:${e.stop})(?:[\\s,]+(?:${e.after}))*$`, "iu"),
    bye: new RegExp(`(?:^|[^\\p{L}])(?:${e.bye})${end}`, "iu"),
    fillers: new RegExp(`(?:^|[^\\p{L}])(?:${e.fillers})(?!\\p{L})`, "giu"),
    nods: new Set(e.nods.split(" ")),
  };
};
const built: Partial<Record<Other, ReturnType<typeof build>>> = {};
const other = (l: OralLang) => (l === "en" ? null : (built[l] ??= build(l)));

/** Words people end on when they're still thinking, not finished. */
const HANGING = /(?:^|\s)(?:and|but|so|because|or|the|a|an|of|to|in|with|that|which|who|when|where|like|is|are|was|were|as|if|then|um+|uh+|er+|erm+|hmm+)[\s,.…-]*$/i;

/**
 * How long to wait in silence before taking an answer as finished (ms). A
 * person listens to how the sentence ended: a trailing "because…" gets
 * more time, and so does a very short answer that has probably only begun.
 */
export function patience(said: string, lang: OralLang = "en"): number {
  const words = said.trim().split(/\s+/).filter(Boolean).length;
  if (isHanging(said, lang)) return 4200;
  if (words < 6) return 3000;
  return 2000;
}

export const isHanging = (said: string, lang: OralLang = "en") => (other(lang)?.hanging ?? HANGING).test(clean(said));

/** Words nobody finishes a sentence on, even when the listener wrote a full stop after them. */
const MID: Record<OralLang, RegExp> = {
  en: /(?:^|\s)(?:and|but|because|or|the|a|an|um+|uh+|er+|erm+|hmm+)[\s,.…-]*$/i,
  fr: /(?:^|\s)(?:et|mais|parce que|car|ou|euh+|heu+|hum+)[\s,.…-]*$/i,
  es: /(?:^|\s)(?:y|pero|porque|o|eh+|em+)[\s,.…-]*$/i,
  de: /(?:^|\s)(?:und|aber|weil|oder|äh+|ähm+|hm+)[\s,.…-]*$/i,
};
/**
 * The listener says the turn is over: are they still in the middle of it? It heard the voice fall
 * and wrote the full stop, so "Explain that." and "I think so." are finished; "I think so" isn't yet.
 */
export const isMidway = (said: string, lang: OralLang = "en") => MID[lang].test(clean(said)) || (!/[.?!]["'”’)\s]*$/.test(said) && isHanging(said, lang));

/** "That's everything", "I'm done", "thank you for listening": the end of a talk, said out loud. */
const CLOSING = /(?:\bthat(?:'s| is| was) (?:all|it|everything|the end|my (?:oral|talk|presentation))(?: from me| for me| I have| I've got| really| of my (?:oral|talk|presentation))?|\bI(?:'m| am) (?:done|finished)(?: now)?|\bthat concludes my (?:oral|talk|presentation)|\bthank you(?: (?:very|so) much)?(?: for (?:listening|your time))?)[\s.!,]*$/i;
export const isClosing = (said: string, lang: OralLang = "en") => (other(lang)?.closing ?? CLOSING).test(clean(said));

/** The talk without its sign-off, which isn't something to be asked about. */
export const withoutClosing = (said: string, lang: OralLang = "en") =>
  lang !== "en" ? clean(said).replace(other(lang)!.closing, "$1").replace(/[\s,]+$/, "").trim() : clean(said).replace(CLOSING, "").replace(/(?:[\s,]+(?:and|so|yeah|okay|um))*[\s,]*$/i, "").trim();

/** Asking for the oral to end, said as its own sentence: "Stop please." Not "the soldiers stop". */
const STOP =
  /^(?:(?:sorry|okay|ok|wait|no|um|uh|er|please|actually|hey|bro)[\s,]+)*(?:(?:can|could|may) (?:we|you|i) (?:please |just )?(?:stop|end|finish)(?: (?:it|this|here|now|there))?|(?:i|we) (?:want|need|have|would like|'d like)(?: to)? (?:stop|end)(?: (?:it|this|here|now))?|i(?:'d| would) like to stop|i don't want to (?:do this|continue|carry on|go on)|let's (?:stop|end)(?: (?:it|this|here|there|now))?|(?:please )?stop(?: (?:it|now|here|there|this))?|(?:stop|end|finish) (?:the|this|my) (?:oral|exam|recording|session|test|practice))(?:[\s,]+(?:now|please|here|the oral|the exam|the recording|thanks|thank you|for today|bro))*$/i;
const sentences = (s: string) => s.replace(/\u2019/g, "'").trim().match(/[^.?!]+[.?!]*/g) ?? [];
const bare = (s: string) => s.replace(/[.?!,\s]+$/g, "").trim();
/** They asked to stop in what they've just said. */
export const isStop = (said: string, lang: OralLang = "en") => {
  const last = bare(sentences(said).at(-1) ?? "").replace(/^[¿¡\s]+/, "");
  // Someone who wants out may well say it in English.
  return STOP.test(last) || !!other(lang)?.stop.test(last);
};
export const withoutStop = (said: string, lang: OralLang = "en") => (isStop(said, lang) ? sentences(said).slice(0, -1).join("").trim() : said);

/** The end of a chat: "no, that's all, thanks", "bye". */
export const isBye = (said: string, lang: OralLang = "en") =>
  isStop(said, lang) || (said.trim().split(/\s+/).length <= 9 && (isClosing(said, lang) || !!other(lang)?.bye.test(clean(said)) || /\b(?:good ?bye|bye|see you|see ya|no thanks|i'm good|thanks(?: a lot| so much| bro)?)[\s.!]*$/i.test(said.replace(/\u2019/g, "'"))));

const plain = (s: string) => s.toLowerCase().replace(/\u2019/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").split(/\s+/).filter(Boolean);
/** Sounds a listener makes without wanting the floor. */
const LISTENING = new Set(["yeah", "yes", "yep", "mm", "mhm", "mmhmm", "hmm", "hm", "mm-hm", "ok", "okay", "right", "sure", "um", "uh", "er", "erm", "ah", "oh", "hi", "hello", "thanks", "thank", "you", "cool", "great", "alright", "all", "good"]);

/** Is what the microphone heard just the examiner's own voice, from the speakers? */
export function isEcho(heard: string, saying: string): boolean {
  const said = new Set(plain(saying));
  const words = plain(heard);
  return words.length > 0 && words.filter((w) => said.has(w)).length / words.length >= 0.75;
}

/**
 * Someone wants the floor: more than a "yeah, okay", and not the examiner's
 * own voice coming back, which can be misheard by a word or two.
 */
export function wantsFloor(heard: string, saying: string, lang: OralLang = "en"): boolean {
  const said = new Set(plain(saying));
  const words = plain(heard);
  // One word is enough when the word is "stop".
  if (isStop(heard, lang) && words.some((w) => !said.has(w))) return true;
  const fresh = words.filter((w) => !LISTENING.has(w) && !other(lang)?.nods.has(w) && !said.has(w)).length;
  return fresh >= 3 || (fresh >= 2 && fresh / words.length >= 0.6);
}

/** How many words at the start are the examiner's own, before the student's begin. */
export function echoLength(heard: string, saying: string): number {
  const said = new Set(plain(saying));
  const words = heard.trim().split(/\s+/).filter(Boolean);
  let hits = 0;
  let end = 0;
  words.forEach((w, i) => {
    const own = plain(w).every((x) => said.has(x));
    if (own) hits++;
    if (own && hits / (i + 1) >= 0.7) end = i + 1;
  });
  // One or two shared words are more likely the student's own "the" and "it".
  return end >= 3 ? end : 0;
}

/** Whole sentences ready to be spoken, and what's left of the stream. */
export function takeSentences(buffer: string): { ready: string[]; rest: string } {
  const ready: string[] = [];
  let rest = buffer;
  for (;;) {
    const m = rest.match(/^([\s\S]*?[.?!…](?:["'”’)]|\s?»)?)\s+(?=[^\s?!»])/);
    if (!m) break;
    // "Mr. Owen", "e.g. the": not the end of a sentence.
    if (/(?:\b(?:Mr|Mrs|Ms|Dr|St|vs|etc|M|Sra?|Hr|Nr|usw|bzw)|\be\.g|\bi\.e|\bz\.\s?B|\bd\.\s?h)\.$/i.test(m[1])) {
      const next = takeSentences(rest.slice(m[0].length));
      if (!next.ready.length) break;
      ready.push(`${m[1]} ${next.ready[0]}`.trim(), ...next.ready.slice(1));
      return { ready, rest: next.rest };
    }
    ready.push(m[1].trim());
    rest = rest.slice(m[0].length);
  }
  return { ready, rest };
}

const FILLERS = /\b(?:um+|uh+|er|erm+|you know|i mean|sort of|kind of|basically|like,)/gi;

export type Delivery = { words: number; perMinute: number | null; fillers: number };

export function delivery(text: string, spokenMs: number, lang: OralLang = "en"): Delivery {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return {
    words,
    // Under 20 seconds a pace means nothing.
    perMinute: spokenMs >= 20_000 ? Math.round(words / (spokenMs / 60_000)) : null,
    fillers: text.match(other(lang)?.fillers ?? FILLERS)?.length ?? 0,
  };
}

export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
