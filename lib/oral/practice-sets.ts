import { PICTURE_SETS } from "./practice-pictures";
import { MORE_SETS } from "./practice-sets-more";
import type { OralInput } from "./setup";

// Ready-made pairs, for practising without using up your own texts. The
// literary ones are out of copyright (checked against Project Gutenberg);
// the leaflets and web pages are written by us. No outline: that's the student's job.

export type PracticeSet = Omit<OralInput, "outline"> & { id: string; name: string; /** Language B at SL: where our picture is. */ picture?: string };

const OURS = "written for this practice";

const ENGLISH_A: PracticeSet[] = [
  {
    id: "honour",
    name: "War and honour",
    lang: "en",
    course: "langlit",
    issue: "How the language of honour makes war look like a duty",
    extracts: [
      {
        title: "Dulce et Decorum Est (opening)",
        by: "Wilfred Owen",
        kind: "literary",
        wider: "Owen's war poems, written 1917 to 1918",
        text: "Bent double, like old beggars under sacks,\nKnock-kneed, coughing like hags, we cursed through sludge,\nTill on the haunting flares we turned our backs,\nAnd towards our distant rest began to trudge.\nMen marched asleep. Many had lost their boots,\nBut limped on, blood-shod. All went lame; all blind;\nDrunk with fatigue; deaf even to the hoots\nOf gas-shells dropping softly behind.",
      },
      {
        title: "Will you answer? (recruitment leaflet)",
        by: OURS,
        kind: "non-literary",
        wider: "An imagined 1915 campaign of leaflets and posters in the same style",
        text: "YOUR FRIENDS HAVE ANSWERED. WILL YOU?\n\nSome men in this town have gone. Some are getting ready. And there are the others.\nWhich are YOU?\n\nIn years to come a small voice will ask what you did. Have your answer ready.\n\nHonour does not wait. Come in and be measured for your uniform today.",
      },
    ],
  },
  {
    id: "rest",
    name: "Who decides you're well?",
    lang: "en",
    course: "langlit",
    issue: "How caring language can take away a person's say over their own body",
    extracts: [
      {
        title: "The Yellow Wallpaper (from the opening)",
        by: "Charlotte Perkins Gilman",
        kind: "literary",
        wider: "The whole story, published in 1892",
        text: "John is a physician, and perhaps—(I would not say it to a living soul, of course, but this is dead paper and a great relief to my mind)—perhaps that is one reason I do not get well faster.\n\nYou see, he does not believe I am sick!\n\nAnd what can one do?\n\nIf a physician of high standing, and one's own husband, assures friends and relatives that there is really nothing the matter with one but temporary nervous depression—a slight hysterical tendency—what is one to do?\n\nMy brother is also a physician, and also of high standing, and he says the same thing.\n\nSo I take phosphates or phosphites—whichever it is, and tonics, and journeys, and air, and exercise, and am absolutely forbidden to \"work\" until I am well again.\n\nPersonally, I disagree with their ideas.\n\nPersonally, I believe that congenial work, with excitement and change, would do me good.\n\nBut what is one to do?",
      },
      {
        title: "StillWell: let us do the listening (app page)",
        by: OURS,
        kind: "non-literary",
        wider: "An imagined wellness app: its website, notifications and adverts, all in the same voice",
        text: "You've been doing too much. We can tell.\n\nStillWell reads your sleep, your steps and your mood, and decides what today should look like. No choices. No guilt. Just good days.\n\nFeeling fine? That's often the first sign. Our members told us they were fine too.\n\n★★★★★ \"My husband set it up for me. I didn't know how tired I was until it told me.\"\n\nWe'll quieten your phone when you need it. We'll let the people who love you know how you're doing. You don't have to explain.\n\nLie back. Let us worry.\n\n[Start my rest]     Maybe later (we'll remind you)",
      },
    ],
  },
  {
    id: "city",
    name: "Alone in the crowd",
    lang: "en",
    course: "lit",
    issue: "How life in a city can leave people unseen",
    extracts: [
      {
        title: "Misery (opening)",
        by: "Anton Chekhov, translated by Constance Garnett",
        kind: "literary",
        wider: "The whole story, and other short stories by Chekhov",
        text: "The twilight of evening. Big flakes of wet snow are whirling lazily about the street lamps, which have just been lighted, and lying in a thin soft layer on roofs, horses' backs, shoulders, caps. Iona Potapov, the sledge-driver, is all white like a ghost. He sits on the box without stirring, bent as double as the living body can be bent. If a regular snowdrift fell on him it seems as though even then he would not think it necessary to shake it off.... His little mare is white and motionless too. Her stillness, the angularity of her lines, and the stick-like straightness of her legs make her look like a halfpenny gingerbread horse. She is probably lost in thought. Anyone who has been torn away from the plough, from the familiar gray landscapes, and cast into this slough, full of monstrous lights, of unceasing uproar and hurrying people, is bound to think.\n\nIt is a long time since Iona and his nag have budged. They came out of the yard before dinnertime and not a single fare yet. But now the shades of evening are falling on the town. The pale light of the street lamps changes to a vivid color, and the bustle of the street grows noisier.",
      },
      {
        title: "London",
        by: "William Blake",
        kind: "literary",
        wider: "Songs of Innocence and of Experience",
        text: "I wander through each chartered street,\nNear where the chartered Thames does flow,\nA mark in every face I meet,\nMarks of weakness, marks of woe.\n\nIn every cry of every man,\nIn every infant's cry of fear,\nIn every voice, in every ban,\nThe mind-forged manacles I hear:\n\nHow the chimney-sweeper's cry\nEvery blackening church appals,\nAnd the hapless soldier's sigh\nRuns in blood down palace-walls.\n\nBut most, through midnight streets I hear\nHow the youthful harlot's curse\nBlasts the new-born infant's tear,\nAnd blights with plagues the marriage hearse.",
      },
    ],
  },
];

export const PRACTICE_SETS: PracticeSet[] = [...ENGLISH_A, ...MORE_SETS, ...PICTURE_SETS];

/** Our picture, for an oral started from a ready-made one, unless they've put in their own. */
export function presetPicture(oral: Pick<OralInput, "extracts"> & { preset: string | null }): string | null {
  const set = PRACTICE_SETS.find((s) => s.id === oral.preset);
  const [e] = oral.extracts;
  return set?.picture && !e?.pages?.length && e?.by === set.extracts[0].by ? set.picture : null;
}
