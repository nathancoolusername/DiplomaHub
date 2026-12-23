import type { OralCourse, OralLang } from "./types";

// The languages an oral can be sat in. Client-safe. To add one: a row here,
// its lines (lines.ts), its ears (ears.ts) and its voices (voices.ts).

type LangInfo = {
  /** As the site calls it. */
  name: string;
  /** The five themes of Language B, as a teacher labels a picture with them. Same order in every language. */
  themes: [string, string, string, string, string];
  /** What the examiner has to know about speaking it. */
  manner: string;
};

export const LANGS: Record<OralLang, LangInfo> = {
  en: {
    name: "English",
    themes: ["Identities", "Experiences", "Human ingenuity", "Social organization", "Sharing the planet"],
    manner: "British spelling.",
  },
  fr: {
    name: "French",
    themes: ["Identités", "Expériences", "Ingéniosité humaine", "Organisation sociale", "Partage de la planète"],
    manner: "Address the student as \"tu\". Spoken, natural French, correct but not bookish: \"Qu'est-ce qui te fait dire ça ?\" rather than stiff inversions.",
  },
  es: {
    name: "Spanish",
    themes: ["Identidades", "Experiencias", "Ingenio humano", "Organización social", "Compartir el planeta"],
    manner: "Address the student as \"tú\". Neutral Spanish that a student from Spain or Latin America follows equally well. Write opening question and exclamation marks.",
  },
  de: {
    name: "German",
    themes: ["Identitäten", "Erfahrungen", "Menschliche Erfindungsgabe", "Soziale Organisation", "Ein Planet für alle"],
    manner: "Address the student as \"du\". Spoken, natural standard German in short sentences, without stacked subordinate clauses.",
  },
};

export const LANG_IDS = Object.keys(LANGS) as OralLang[];
export const isLang = (x: unknown): x is OralLang => typeof x === "string" && x in LANGS;

/** "French A: Literature", "French B HL". */
export const courseName = (lang: OralLang, course: OralCourse) =>
  `${LANGS[lang].name} ${{ langlit: "A: Language & Literature", lit: "A: Literature", b_sl: "B SL", b_hl: "B HL" }[course]}`;

/** The oral a student is most likely here for, from their subjects: Language A first, then Language B. */
export function likelyOral(subjects: { id: string; level: string }[]): { lang: OralLang; course: OralCourse } {
  const mine = subjects.flatMap(({ id, level }) => {
    const m = /^(english|french|spanish|german)_(a_langlit|a_lit|b)$/.exec(id);
    if (!m) return [];
    const lang = LANG_IDS.find((l) => LANGS[l].name.toLowerCase() === m[1])!;
    return [{ lang, course: (m[2] === "b" ? (level === "HL" ? "b_hl" : "b_sl") : m[2] === "a_lit" ? "lit" : "langlit") as OralCourse }];
  });
  return mine.find((x) => x.course === "lit" || x.course === "langlit") ?? mine[0] ?? { lang: "en", course: "langlit" };
}
