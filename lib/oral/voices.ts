import type { OralLang } from "./types";

/** The examiner's voices, by language. The first of each is the default. `like`: a voice with lines of its own, for when all of these are busy. */
export const VOICES = [
  { id: "flux-jordan-en", name: "Jordan", lang: "en", from: "American", like: "aura-2-apollo-en" },
  { id: "flux-sean-en", name: "Sean", lang: "en", like: "aura-2-draco-en" },
  { id: "flux-warren-en", name: "Warren", lang: "en", like: "aura-2-draco-en" },
  { id: "flux-florence-en", name: "Florence", lang: "en", like: "aura-2-pandora-en" },
  { id: "aura-2-draco-en", name: "Draco", lang: "en" },
  { id: "aura-2-pandora-en", name: "Pandora", lang: "en" },
  { id: "flux-camille-fr", name: "Camille", lang: "fr", like: "aura-2-agathe-fr" },
  { id: "flux-julien-fr", name: "Julien", lang: "fr", like: "aura-2-hector-fr" },
  { id: "flux-pierre-fr", name: "Pierre", lang: "fr", from: "Canada", like: "aura-2-hector-fr" },
  { id: "flux-pilar-es", name: "Pilar", lang: "es", from: "Spain", like: "aura-2-diana-es" },
  { id: "flux-rafael-es", name: "Rafael", lang: "es", from: "Spain", like: "aura-2-alvaro-es" },
  { id: "flux-fernanda-es", name: "Fernanda", lang: "es", from: "Mexico", like: "aura-2-estrella-es" },
  { id: "flux-tomas-es", name: "Tomás", lang: "es", from: "Colombia", like: "aura-2-javier-es" },
  { id: "flux-verena-de", name: "Verena", lang: "de", like: "aura-2-kara-de" },
  { id: "flux-tobias-de", name: "Tobias", lang: "de", like: "aura-2-fabian-de" },
] as const satisfies readonly { id: string; name: string; lang: OralLang; like?: string; from?: string }[];

export type VoiceId = (typeof VOICES)[number]["id"];

/** Bro's own voices for talking in English: quicker and more relaxed than an examiner. In other languages he borrows theirs. */
const BRO_EN = [
  { id: "flux-jordan-en", name: "Jordan", from: "American", like: "aura-2-apollo-en" },
  { id: "flux-cole-en", name: "Cole", from: "American", like: "aura-2-apollo-en" },
  { id: "flux-jess-en", name: "Jess", from: "American", like: "aura-2-andromeda-en" },
  { id: "flux-sienna-en", name: "Sienna", from: "American", like: "aura-2-andromeda-en" },
  { id: "flux-warren-en", name: "Warren", from: "British", like: "aura-2-draco-en" },
] as const;
export type AnyVoice = VoiceId | (typeof BRO_EN)[number]["id"];
export const broVoices = (lang: OralLang): readonly { id: AnyVoice; name: string; from?: string }[] => (lang === "en" ? BRO_EN : voicesFor(lang));
export const isBroVoice = (x: unknown): x is AnyVoice => BRO_EN.some((v) => v.id === x) || VOICES.some((v) => v.id === x);
/** How fast Bro talks: 1 is the voice's own pace. Sienna is quick already. Outside English the most Deepgram takes is 1.15. */
export const broPace = (voice: string) => (voice === "flux-sienna-en" ? 1 : 1.1);
/** A similar voice with lines of its own, for when all of these are busy. */
export const standInFor = (voice: string): string => [...BRO_EN, ...VOICES].flatMap((v) => (v.id === voice && "like" in v ? [v.like as string] : []))[0] ?? voice;

export const voicesFor = (lang: OralLang) => VOICES.filter((v) => v.lang === lang);
/** The recording of them saying hello, in public/oral. */
export const sampleOf = (id: VoiceId) => `/oral/${id.split("-").at(-2)}.m4a`;
