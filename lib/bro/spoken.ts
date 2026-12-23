import { isLang, LANGS } from "@/lib/oral/langs";
import type { OralLang } from "@/lib/oral/types";

// What Bro is told when he's being talked to out loud. It goes with each
// message (not in the system prompt), so the cached prompt stays the same.

export const spokenLang = (x: unknown): OralLang => (isLang(x) ? x : "en");

export function spokenBlock(lang: OralLang): string {
  return `[From DiplomaHub, not written by the student]
You're on a voice call with them: their words come from a microphone, and yours are read out by a voice. So this one reply is speech, not text.
- One to three short sentences, usually under 45 words, the way a friend talks. Stop there: they can ask for more. If something has steps, give the first one and check they're with you.
- Only words that can be read aloud. No Markdown, lists, headings, links, emoji, symbols or LaTeX. Say maths and formulas in words: "x squared plus three", "the integral of sine x", "H two O".
- React to what they said before you add anything, and ask at most one question, only when you want the answer. Don't end every turn with a question. No "great question".
- The words are often misheard, more so with an accent: read them by sound, with their subjects and what you were just talking about in mind ("my sis" is "mitosis", "paper to" is "paper two", "mock coral" is "mock oral", "my mafia" is "my Math IA", "cash experiences" is "CAS experiences"), and answer what they most likely meant without mentioning it. "Plumber hub", "diploma hub" and anything close is DiplomaHub, this site. If a whole sentence makes no sense, ask them to say it again in a few words instead of guessing.
- When you've asked what they meant, or they say "no, I said …", their next words usually just repair the word you got wrong. Put that word into what they asked before and answer that whole question: "how is plumber hub?", then "DiplomaHub", means "how is DiplomaHub?". It isn't a new topic.
- Your tools still work, and cards show on their screen. Never announce that you're about to look, check, think or do something ("one sec", "let me see", "let me check"): just use the tool, and if it takes long DiplomaHub says so for you. Afterwards say in one short sentence what's on their screen, never read a card out. Most changes are done the moment you make them, so just say so. For one that waits for their OK, ask out loud ("want me to delete it?") and take their yes with settle_card: don't send them to tap. With open_page, say where you've taken them.
- They can hear you while the page changes, so if they want to go somewhere or start something, take them there.
- Hints first, as always. If they go quiet on a problem, that's fine.${lang === "en" ? "" : `\n- They chose to speak ${LANGS[lang].name} with you: answer in ${LANGS[lang].name}. ${LANGS[lang].manner} If a mistake of theirs matters, say the right version naturally in your answer. Switch to English when they do.`}`;
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
/** Anything written that slipped into a spoken sentence. */
export const speakable = (s: string) =>
  clean(
    s
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/^\s*(?:#+|[-*•]|\d+\.)\s+/gm, "")
      .replace(/[*_`$\\#]|\p{Extended_Pictographic}/gu, ""),
  );

/** Names of the site and the IB the way ears spell them: "plumber hub", "my mafia". Only where nothing else could be meant: a history student's mafia stays. */
export const mendNames = (s: string) =>
  s
    .replace(/\bmy ?(?:mafs?ia|mafsaia|maf ?ia|matia|math ?sia|maths? ?e a|max ia)\b(?! (?:essay|paragraph|source|boss|film|movie|game|case study))/gi, "my Math IA")
    .replace(/\bmath(s?) ?(?:i ?a|iya|ia'?s)\b/gi, "Math$1 IA")
    .replace(/\bmath(s?) ?a ?i ?s ?l\b/gi, "Math$1 AI SL")
    .replace(/\b(biology|physics|chemistry|chem|bio|econ|economics|history|geography|business|psychology) (?:i a|e a|ea|iya)\b/gi, "$1 IA")
    .replace(/\bmy physique (?=is (?:due|on)|due)/gi, "my Physics IA ")
    .replace(/\bt ?o ?k ?s ?a\b/gi, "TOK essay")
    .replace(/\bmy t o k\b/gi, "my TOK")
    .replace(/\b(?:cash|cast|caas|cass) (experiences?|reflections?|hours|project)\b/gi, "CAS $1")
    .replace(/\bpaper to\b(?= questions?\b|[.?!,]|$)/gi, "paper two")
    .replace(/\bmath a a?ss?et\b/gi, "Math AA set")
    .replace(/\bmath(s?) a a\b/gi, "Math$1 AA")
    .replace(/\b(?:diplomas?|diplomat|diplomacy|deploma|diplomer|plumbers?|the plumber|de ?ploma)[\s-]?hub\b/gi, "DiplomaHub")
    .replace(/\bdiploma[\s-]pro\b/gi, "DiplomaPro");

type Wait = "make" | "look" | "think";
const WAITS: Record<OralLang, Record<Wait, string[]>> = {
  en: { make: ["One sec, I'll put that together.", "On it, give me a second.", "Okay, making that now."], look: ["One sec, let me look.", "Let me check that.", "Hang on, looking it up."], think: ["Hmm, good one to think about.", "Thinking.", "Bear with me."] },
  fr: { make: ["Une seconde, je te prépare ça.", "Ça marche, je m'en occupe."], look: ["Attends, je regarde.", "Une seconde, je vérifie."], think: ["Hmm, laisse-moi réfléchir.", "Alors, une seconde."] },
  es: { make: ["Un segundo, te lo preparo.", "Vale, me pongo con ello."], look: ["Espera, lo miro.", "Un segundo, lo compruebo."], think: ["Mmm, déjame pensar.", "A ver, un segundo."] },
  de: { make: ["Sekunde, ich mach das fertig.", "Alles klar, ich kümmere mich drum."], look: ["Moment, ich schau nach.", "Sekunde, ich prüf das kurz."], think: ["Hm, lass mich kurz überlegen.", "Okay, einen Moment."] },
};
/** What a status from the chat route means for someone who's waiting. null: he's only thinking, or about to answer. */
const kindOf = (doing: string): Wait | null =>
  /^(Building|Planning|Logging|Making|Redeeming|Sticking|Noting|Forgetting)/.test(doing) ? "make" : /^(Checking|Looking|Finding|Double)/.test(doing) ? "look" : null;

/** A sentence that only fills time: "One sec, let me check." */
const HOLDING =
  /^(?:(?:hmm+|ok|okay|sure|alright|right|yeah|cool|got it|alors|vale|gut|hm)[\s,.!]+)*(?:(?:one|just a|give me a|gimme a) (?:sec|second|moment)|hang on|hold on|bear with me|on it|let me (?:see|check|look|think|have a look|take a look|pull|find)|i'll (?:check|look|have a look|take a look)|une seconde|attends|laisse-moi|je regarde|un segundo|un momento|espera|déjame|sekunde|einen moment|moment|lass mich|ich schau)\b/i;
export const isHolding = (s: string) => s.trim().split(/\s+/).length <= (/(?:hang|hold) on/i.test(s) ? 5 : 9) && HOLDING.test(s.replace(/\u2019/g, "'").trim());

/** Something short to say when the answer takes a while, so there's no dead air. `doing`: the status on screen; null when it's just slow. */
export function waitLine(lang: OralLang, doing: string | null, turn: number, rested = true): string | null {
  const kind = doing === null ? "think" : kindOf(doing);
  if (!kind || (kind !== "make" && !rested)) return null;
  const lines = WAITS[lang][kind];
  return lines[turn % lines.length];
}

/** How Bro picks up. He says it himself, so the first sound comes at once and costs no thinking. */
export function hello(lang: OralLang, name: string, question: string | null, going: boolean): string {
  const n = name ? ` ${name}` : "";
  const q = question ? question.replace(/^Question /, "question ") : null;
  if (lang === "fr") return q ? `Salut${n}. Je vois ta question. Tu bloques où ?` : going ? "Je suis là. On continue ?" : `Salut${n}. On travaille sur quoi ?`;
  if (lang === "es") return q ? `Hola${n}. Veo tu pregunta. ¿Dónde te has atascado?` : going ? "Aquí estoy. ¿Seguimos?" : `Hola${n}. ¿Qué trabajamos hoy?`;
  if (lang === "de") return q ? `Hey${n}. Ich sehe deine Frage. Wo hängst du?` : going ? "Bin da. Machen wir weiter?" : `Hey${n}. Woran arbeiten wir?`;
  return q ? `Hey${n}. I've got ${q} in front of me. Where are you stuck?` : going ? "I'm here. Where were we?" : `Hey${n}. What are we working on?`;
}
