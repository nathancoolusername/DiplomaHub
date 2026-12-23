import { LANGS } from "./langs";
import type { PracticeSet } from "./practice-sets";
import type { OralLang } from "./types";

// Ready-made pictures for Language B at SL, in public/oral/pictures. All from
// Unsplash (free to use, credit welcome). `text` is what the examiner knows of
// the picture, in English whatever the language of the oral. `by` starts small:
// a capital would send the credit to the listener as a name to expect.

const PHOTOS = {
  metro: {
    by: "photo by Zoshua Colah, Unsplash",
    text: "A packed underground train in winter. In front on the left, a woman in a black padded coat looks down at her phone, frowning slightly. Beside her, someone with long hair and white headphones stands with their back to us. Behind them people hold on to a yellow pole. On the right, two young people face each other and one is smiling, the only ones in the carriage who seem to be talking. A sign says not to hold the doors.",
  },
  market: {
    by: "photo by Pascal Bernardon, Unsplash",
    text: "An outdoor street market on a grey, wet day, under bare trees. On the right, a fruit stall piled with oranges under an awning with light bulbs; a customer in a red coat and a grey woolly hat stands with their back to us, facing the seller. In the middle, someone in a headscarf and a face mask waits with a bag of fruit. Another person walks away under a big rainbow umbrella, pulling a red shopping trolley. On the left, a person in a black coat carries a bag of fruit past bright printed fabrics. Several people wear face masks.",
  },
  ofrenda: {
    by: "photo by Chris Luengas, Unsplash",
    text: "A Day of the Dead altar with several steps, covered in cut paper in pink, blue, orange and purple. On the steps there are white candles in glasses, bread, bananas and other fruit, clay jugs, small decorated skulls and a bunch of paper flowers. Orange marigolds run along every step and hang in front on the right. At the top, a framed picture of the Virgin of Guadalupe. Strings of cut-paper flags hang on the left. There are no people in the picture.",
  },
  station: {
    by: "photo by Alexander Bagno, Unsplash",
    text: "A platform in Hamburg's station, with a high glass and iron roof. A dark blue double-decker regional train stands still; its display says it goes to Kiel, and its side says \"Schleswig-Holstein. Der echte Norden.\" (the real north). In front of it three travellers hurry past, blurred by their movement: one with long blond hair and a beige backpack, one in a yellow jacket pulling a suitcase, one in dark clothes with a rucksack. The train is sharp and the people are not.",
  },
  beach: {
    by: "photo by OCG Saving The Ocean, Unsplash",
    text: "A beach covered in plastic waste: cups, bottles, bags and packaging mixed with seaweed and a coconut. Six volunteers in light blue T-shirts, white caps, gloves and face masks are cleaning up. Some crouch and fill big white sacks by hand. One stands on the right holding up a phone, as if filming or taking a photo of the others. Behind them the sea is calm and someone walks along the water without looking.",
  },
};

const picture = (lang: OralLang, photo: keyof typeof PHOTOS, theme: number, title: string): PracticeSet => ({
  id: `${lang}-b-${photo}`,
  name: title,
  lang,
  course: "b_sl",
  issue: LANGS[lang].themes[theme],
  picture: `/oral/pictures/${photo}.jpg`,
  extracts: [{ title, by: PHOTOS[photo].by, kind: "non-literary", wider: "", visual: true, text: PHOTOS[photo].text }],
});

export const PICTURE_SETS: PracticeSet[] = [
  picture("en", "metro", 2, "Together, each on their own"),
  picture("en", "beach", 4, "What the tide brought back"),
  picture("fr", "market", 3, "Un jour de marché"),
  picture("fr", "beach", 4, "Ce que la mer nous rend"),
  picture("es", "ofrenda", 0, "La ofrenda"),
  picture("es", "beach", 4, "Lo que trae la marea"),
  picture("de", "station", 1, "Am Bahnsteig"),
  picture("de", "beach", 4, "Was das Meer zurückbringt"),
];
