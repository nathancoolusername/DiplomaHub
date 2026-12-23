import { EARS } from "@/lib/oral/ears";
import { isStop } from "@/lib/oral/speech";
import type { OralLang } from "@/lib/oral/types";

// When a student talks over Bro. A chat is quicker than an exam, so this is
// readier to stop than the mock oral's wantsFloor: "wait" alone is enough.
// What keeps Bro's own voice (back through the microphone) out is the order of
// the words, not the words themselves: a student uses the same ones he does.

const plain = (s: string) => s.toLowerCase().replace(/\u2019/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").split(/\s+/).filter(Boolean);
const set = (s: string) => new Set(s.split(" "));

/** Sounds a listener makes without wanting to talk. */
const NODS = set("yeah yes yep yup mm mhm mmhmm hmm hm ok okay right sure um uh er erm ah oh cool great alright good nice thanks thank you wow haha i see");
/** Words people cut in with. */
const CUTS: Record<OralLang, Set<string>> = {
  en: set("wait no nope hold hang what why how who when where which sorry but actually stop bro can could huh pardon hey never not"),
  fr: set("attends attendez non mais pourquoi comment quoi pardon stop arrête bro hein quand où désolé"),
  es: set("espera no pero por qué cómo perdona perdón para bro oye cuándo dónde"),
  de: set("warte moment nein nee aber warum wie was sorry stopp bro hä wieso wann wo entschuldigung"),
};

const nod = (w: string, lang: OralLang) => NODS.has(w) || (lang !== "en" && EARS[lang].nods.split(" ").includes(w));

/** How many of the words at the start are Bro's own line: two or more in his order, and whatever sits between two such runs. */
export function ownWords(heard: string, saying: string): number {
  const words = heard.trim().split(/\s+/).filter(Boolean);
  const his = plain(saying);
  const pairs = new Set(his.slice(1).map((w, i) => `${his[i]} ${w}`));
  const one = words.map((w) => plain(w).join(" "));
  let end = 0;
  for (let i = 1; i < one.length; i++) if (pairs.has(`${one[i - 1]} ${one[i]}`) && i - 1 - end <= 3) end = i + 1;
  return end;
}

/** Something of theirs has begun, perhaps only a word: too little to stop him, enough for him to lower his voice. */
export function stirs(heard: string, saying: string, lang: OralLang): boolean {
  const his = new Set(plain(saying));
  const own = ownWords(heard, saying);
  const fresh = plain(heard.trim().split(/\s+/).slice(own).join(" ")).filter((w) => !his.has(w) && !nod(w, lang)).length;
  return fresh >= (own ? 2 : 1);
}

/** Should Bro stop and listen? `saying`: his current line and the one before. */
export function cutsIn(heard: string, saying: string, lang: OralLang, final: boolean): boolean {
  const his = new Set(plain(saying));
  const own = ownWords(heard, saying);
  let mine = plain(heard.trim().split(/\s+/).slice(own).join(" "));
  while (mine.length && nod(mine[0], lang)) mine = mine.slice(1);
  if (!mine.length) return false;
  if (isStop(mine.join(" "), lang) && !his.has(mine[0])) return true;
  const fresh = mine.filter((w) => !his.has(w) && !nod(w, lang)).length;
  const starts = CUTS[lang].has(mine[0]) || CUTS.en.has(mine[0]);
  // After his own words, a slip of the ear can look like one of theirs: ask for more.
  if (own) return fresh >= 3 || (starts && fresh >= 2);
  if (starts && !his.has(mine[0])) return true;
  return fresh >= 2 || (mine.length >= 3 && (fresh >= 1 || final)) || (final && fresh >= 1);
}
