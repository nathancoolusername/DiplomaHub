// Words other people shouldn't see. Three levels, each including the last:
//   "content": slurs, sexual slang and insults, "kys" taunts. Articles and
//              resources: study notes say penis (Biology), rape and Hitler
//              (History), paedophile (Psychology), so those stay allowed.
//   "chat":    + crude and sexual words. Deadline chat (and its live typing),
//              comments, discussions, replies.
//   "name":    + swearing and joke-identity names. Display names (guests too)
//              and squad names.
//
// Mirrored in SQL by public.mod_blocked(text, text) (migration
// 20270104120000_moderation.sql), generated from MODERATION_SQL below:
// after changing a list, run
//   node --experimental-strip-types scripts/moderation/sql-patterns.mts
// and paste its output into a new migration. scripts/moderation/test.mts
// checks the two agree.
//
// Text is folded first: accents dropped, look-alike digits and symbols read
// as letters (n1gg3r, p3n1s), Cyrillic look-alikes read as Latin. Each letter
// may repeat (peeenis), but a double letter must stay double, so "Niger" is fine.
// In names, slurs are also matched with everything but letters removed, so
// "nig ger" counts. Otherwise everything is matched within words, after dotted
// spellings are closed up (p.e.n.i.s) and spaced single letters joined
// (p e n i s): across words they'd hit normal chat ("a bit cheaper" hides
// "bitch"). ANYWHERE roots count inside a word (bitchy); WORD roots only as a
// whole word, repeated or plural (PENISPENIS, dicks), because they hide inside
// normal words (cocktail, analysis, therapist, flame retardant).

const SLURS_ANYWHERE = [
  "nigger", "nigga", "nigguh", "niglet", "faggot", "kyke", "wetback", "raghead",
  "towelhead", "beaner", "tranny", "golliwog", "junglebunny", "porchmonkey",
];
const SLURS_WORD = [
  "nig", "niga", "nigre", "negre", "spic", "spick", "coon", "gook", "kike", "chink",
  "paki", "dyke", "fag", "fagot", "wop", "jap", "tard", "retard", "retarded", "kkk",
];
const CONTENT_ANYWHERE = [
  "fuck", "bitch", "slut", "pussy", "dildo", "blowjob", "handjob", "hentai", "jizz", "milf",
  "cumshot", "titties", "boobies", "killyourself",
];
const CONTENT_WORD = ["dick", "dih", "cock", "cunt", "twat", "whore", "kys", "nonce"];
const CHAT_ANYWHERE = ["vagina", "porno", "pornhub", "pedophile", "paedophile", "hitler"];
const CHAT_WORD = [
  "negro", "penis", "cum", "boob", "tits", "rape", "raped", "rapist", "anal", "anus", "horny",
  "sexy", "pedo", "paedo", "nazi", "hoe", "porn", // whole word: Thai names (Pornchai)
];
const NAME_ANYWHERE = ["bullshit", "shitty", "shithead", "asshole", "bastard", "wanker", "bollocks", "homosexual", "lesbian", "nsfw"];
const NAME_WORD = ["shit", /* whole word: Yashita, Hashitha */ "gay", "homo", "sex", "ass", "arse", "piss", "prick", "damn", "crap", "diddy"];

const FROM = "0134578@$!|аеорсіхуё";
const TO = "oieastbasiiaeopcixye";

const letters = (root: string) => root.split("").map((c) => `${c}+`).join("");
const anywhere = (roots: string[]) => `(${roots.map(letters).join("|")})`;
const word = (roots: string[]) => `(^|[^a-z])((${roots.map(letters).join("|")})+)s?($|[^a-z])`;

const CONTENT = { anywhere: [...SLURS_ANYWHERE, ...CONTENT_ANYWHERE], word: [...SLURS_WORD, ...CONTENT_WORD] };
const CHAT = { anywhere: [...CONTENT.anywhere, ...CHAT_ANYWHERE], word: [...CONTENT.word, ...CHAT_WORD] };
const NAME = { anywhere: [...CHAT.anywhere, ...NAME_ANYWHERE], word: [...CHAT.word, ...NAME_WORD] };

const PATTERNS = {
  /** Names only: on all the letters run together. */
  slurs: anywhere(SLURS_ANYWHERE),
  content: { anywhere: anywhere(CONTENT.anywhere), word: word(CONTENT.word) },
  chat: { anywhere: anywhere(CHAT.anywhere), word: word(CHAT.word) },
  name: { anywhere: anywhere(NAME.anywhere), word: word(NAME.word) },
};
export type ModLevel = "content" | "chat" | "name";
const SLURS = new RegExp(PATTERNS.slurs);
const RE = Object.fromEntries(
  (["content", "chat", "name"] as const).map((l) => [l, { anywhere: new RegExp(PATTERNS[l].anywhere), word: new RegExp(PATTERNS[l].word) }]),
) as Record<ModLevel, { anywhere: RegExp; word: RegExp }>;

export function foldText(text: string): string {
  const t = text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return t.replace(/./g, (c) => { const i = FROM.indexOf(c); return i < 0 ? c : TO[i]; });
}

/** Words as the filter reads them: apostrophes split words, spaced single letters join, other symbols go. */
function words(folded: string): string {
  return folded.replace(/['\u2019\u02bc`]/g, " ").replace(/\b([a-z])\s+(?=[a-z]\b)/g, "$1").replace(/[^a-z\s]/g, "");
}

/** True when the text has a word that isn't allowed at this level. */
export function isBlockedText(text: string, level: ModLevel): boolean {
  const t = foldText(text);
  // Names are short and get mashed together on purpose; in sentences, running
  // the letters together finds slurs that aren't there ("be an error").
  if (level === "name" && SLURS.test(t.replace(/[^a-z]/g, ""))) return true;
  const w = words(t);
  return RE[level].anywhere.test(w) || RE[level].word.test(w);
}

export const BLOCKED_TEXT_MESSAGE = "That has words that aren't allowed here. Please reword it.";

/** For the SQL mirror: the patterns exactly as the database uses them. */
export const MODERATION_SQL = { ...PATTERNS, from: FROM, to: TO };
