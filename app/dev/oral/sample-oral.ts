import type { Oral } from "@/lib/data/supabase/orals";
import type { OralReport } from "@/lib/oral/report";
import type { OralSetup, OralWords } from "@/lib/oral/types";
import sample from "./sample.json";

export const SAMPLE: Omit<OralSetup, "name"> = {
  lang: "en",
  course: "langlit",
  issue: "How the language of honour makes war look like a duty",
  extracts: [
    {
      title: "Dulce et Decorum Est",
      by: "Wilfred Owen",
      kind: "literary",
      wider: "Owen's war poems, written 1917 to 1918, published 1920",
      text: "Bent double, like old beggars under sacks,\nKnock-kneed, coughing like hags, we cursed through sludge,\nTill on the haunting flares we turned our backs,\nAnd towards our distant rest began to trudge.\nMen marched asleep. Many had lost their boots,\nBut limped on, blood-shod. All went lame; all blind;\nDrunk with fatigue; deaf even to the hoots\nOf gas-shells dropping softly behind.",
    },
    {
      title: "Will you answer? (practice text)",
      by: "a recruitment leaflet written for this practice",
      kind: "non-literary",
      wider: "An imagined 1915 recruiting campaign of leaflets and posters in the same style",
      text: "YOUR FRIENDS HAVE ANSWERED. WILL YOU?\n\nSome men in this town have gone. Some are getting ready. And there are the others.\nWhich are YOU?\n\nIn years to come a small voice will ask what you did. Have your answer ready.\n\nHonour does not wait. Come in and be measured for your uniform today.",
    },
  ],
  outline: ["honour = who gets to define it", "Owen: similes strip soldiers of glory", "sludge / trudge: sound slows it down", "wider: other Owen poems", "leaflet: 'the others' = shame", "direct address, capitals", "campaign: same voice every time", "who is speaking, who is silent"],
};

/** Dev-only: the sample as a saved oral, sat once and marked. */
export const SAMPLE_ORAL: Oral = {
  ...SAMPLE,
  id: "sample",
  preset: null,
  updatedAt: "2026-12-20T10:00:00Z",
  sittings: [{ id: "s1", oralId: "sample", kind: "full", status: "done", startedAt: "2026-12-20T10:00:00Z", report: sample.report as OralReport, notes: null, hasWords: true }],
};

/** Dev-only: what a marked French B SL oral looks like (from a real marking of made-up words). */
export const SAMPLE_B = {
  words: {
    talk: "Sur cette affiche on voit deux jeunes qui nettoient une plage. Il y a beaucoup des déchets, surtout des bouteilles en plastique. Le mer est calme et bleu mais la plage est sale. Je pense que le message est que les jeunes doit protéger la planète. Mais je crois aussi que nettoyer ne suffit pas, il faut que les entreprises changent.",
    turns: [
      { who: "examiner", text: "As-tu déjà participé à un nettoyage ?" },
      { who: "student", text: "Oui, l'année dernière j'ai allé avec mon école. C'était fatigant mais amusant, et on a trouvé un vélo dans l'eau." },
      { who: "examiner", text: "Parlons de l'école. Comment imagines-tu ton avenir ?" },
      { who: "student", text: "Je veux étudier la biologie. Et vous, vous pensez que les études sont trop chères ?" },
    ],
    talkMs: 200_000,
    longestPauseMs: 4000,
  } satisfies OralWords,
  report: {
    summary: "A clear, well-organised presentation with an opinion of your own at the end. What holds you back most is that your answers in the conversation are short.",
    questions: "You understood every question first time, and asking one back was a great move. Most answers stop after one or two sentences.",
    criteria: [
      { id: "A", mark_low: 6, mark_high: 7, why: "Your structures are ambitious and mostly work.", strengths: ["il faut que with the right verb form"], to_raise: ["Agreement between subject and verb"] },
      { id: "B1", mark_low: 4, mark_high: 5, why: "You go past describing to what you think.", strengths: [], to_raise: ["Link the picture to a place where French is spoken"] },
      { id: "B2", mark_low: 4, mark_high: 4, why: "Your answers are relevant but short.", strengths: [], to_raise: ["Add an example each time"] },
      { id: "C", mark_low: 4, mark_high: 5, why: "You understand and keep it going.", strengths: ["You asked a question back"], to_raise: [] },
    ],
    moments: [
      { quote: "il faut que les entreprises changent", kind: "strength", criterion_id: "A", comment: "A subjunctive, used where it counts." },
      { quote: "C'était fatigant mais amusant", kind: "develop", criterion_id: "B2", comment: "Why was it fun? One more sentence here." },
    ],
    priorities: [{ title: "Say one more thing", detail: "Most answers stop just as they get interesting.", practise: "Answer five questions out loud, and add parce que to each." }],
    fixes: [
      { said: "j'ai allé", better: "je suis allé(e)", why: "Aller takes être in the passé composé." },
      { said: "beaucoup des déchets", better: "beaucoup de déchets", why: "After beaucoup, use de." },
      { said: "Le mer", better: "La mer", why: "Mer is feminine." },
    ],
  } as unknown as OralReport,
};

/** Dev-only: a drawn poster, standing in for a student's picture. */
export const PICTURE_SRC = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 420"><rect width="600" height="420" fill="#bfe3f2"/><rect y="250" width="600" height="60" fill="#5aa7c7"/><rect y="300" width="600" height="120" fill="#ecd9a8"/><g fill="#d9534f"><circle cx="190" cy="235" r="18"/><rect x="170" y="255" width="40" height="70" rx="10"/></g><g fill="#3b6fb6"><circle cx="280" cy="245" r="15"/><rect x="264" y="262" width="32" height="58" rx="8"/></g><rect x="215" y="300" width="36" height="46" rx="6" fill="#222"/><g fill="#7a8"><rect x="360" y="340" width="14" height="34"/><rect x="420" y="352" width="30" height="10"/><circle cx="500" cy="350" r="9"/></g><text x="300" y="70" font-family="Georgia" font-size="38" text-anchor="middle" fill="#143">Ma plage, mon avenir</text></svg>',
)}`;
export const PICTURE: Omit<OralSetup, "name"> = {
  lang: "fr",
  course: "b_sl",
  issue: "Partage de la planète",
  extracts: [
    {
      title: "Two young people cleaning a beach",
      by: "",
      wider: "",
      kind: "non-literary",
      visual: true,
      text: "A simple illustrated poster in bright colours. Two young people, one in red and one in blue, stand on a sandy beach with a black rubbish bag between them. Around them lie bottles and other litter. Behind them is a calm sea and a pale blue sky with nobody else in sight. Across the top it says 'Ma plage, mon avenir'.",
    },
  ],
  outline: ["affiche, deux jeunes, plage", "déchets: qui est responsable ?", "chez moi: nettoyage avec l'école", "mon opinion: les entreprises aussi"],
};
