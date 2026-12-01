// Display names: slurs are blocked. Shared by the signup, profile and guest
// forms (for a clear message) and mirrored in SQL by public.is_blocked_name
// (migration 20261231120000), which the users trigger enforces for every
// write path. Keep the two lists in step.
//
// Names are folded first: accents dropped, look-alike digits and symbols
// read as letters (n1gg3r), Cyrillic look-alikes read as Latin. Each letter
// may repeat (niiigger), but a double letter must stay double, so "Niger"
// (the country) is fine.

/** Blocked anywhere in the name, even run together with other letters. */
const ANYWHERE = [
  "nigger", "nigga", "nigguh", "niglet", "faggot", "kyke", "wetback", "raghead",
  "towelhead", "beaner", "tranny", "retard", "golliwog", "junglebunny", "porchmonkey",
];
/** Blocked as a whole word only (they hide inside normal words: spicy, raccoon, Pakistan). */
const WORD = [
  "nig", "niga", "negro", "spic", "spick", "coon", "gook", "kike", "chink", "paki",
  "dyke", "fag", "fagot", "wop", "jap", "tard",
];

const FROM = "0134578@$!|аеорсіхуё";
const TO = "oieastbasiiaeopcixye";

const letters = (root: string) => root.split("").map((c) => `${c}+`).join("");
const anywhereRe = new RegExp(`(${ANYWHERE.map(letters).join("|")})`);
const wordRe = new RegExp(`(^|[^a-z])(${WORD.map(letters).join("|")})s?($|[^a-z])`);

export function foldName(name: string): string {
  let t = name.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
  t = t.replace(/./g, (c) => { const i = FROM.indexOf(c); return i < 0 ? c : TO[i]; });
  return t;
}

export function isBlockedName(name: string): boolean {
  const t = foldName(name);
  return anywhereRe.test(t.replace(/[^a-z]/g, "")) || wordRe.test(t);
}

export const BLOCKED_NAME_MESSAGE = "That name isn't allowed. Pick a different one.";

/** For the SQL mirror: the two patterns exactly as the database uses them. */
export const NAME_PATTERNS = { anywhere: anywhereRe.source, word: wordRe.source, from: FROM, to: TO };
