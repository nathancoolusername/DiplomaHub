// Every subject a resource or article can be tagged with (resources.subject_tag,
// articles.topic), grouped by IB group like the Practice subject picker.
// The tag strings are stored in the database: never rename one that has
// rows (the original 16 are kept exactly as they were). Languages are one
// tag per language, for Language A and B alike.
//
// `colorId` picks the subject colour from components/hub/subject-colors.ts
// (unknown ids fall back to a fixed palette by hash).
// `tone` is the browse-pill colour family in components/pills.tsx.

export type SubjectTagTone = "primary" | "secondary" | "tertiary";
export type SubjectTagGroup = {
  label: string;
  tone: SubjectTagTone;
  tags: { tag: string; colorId: string }[];
  /** Long groups: the tags the upload picker shows first; the rest sit behind `moreLabel`. */
  common?: string[];
  moreLabel?: string;
};

const t = (tag: string, colorId?: string) => ({ tag, colorId: colorId ?? tag.toLowerCase().replace(/[^a-z]+/g, "_") });

export const SUBJECT_TAG_GROUPS: SubjectTagGroup[] = [
  {
    label: "Group 1 & 2 · Languages",
    tone: "tertiary",
    common: ["English", "French", "Spanish", "German", "Mandarin"],
    moreLabel: "More languages",
    tags: [
      t("English"),
      t("French"),
      t("Spanish"),
      t("German"),
      t("Italian"),
      t("Portuguese"),
      t("Dutch"),
      t("Mandarin"),
      t("Japanese"),
      t("Korean"),
      t("Arabic"),
      t("Hindi"),
      t("Russian"),
      t("Turkish"),
      t("Latin"),
      t("Classical Greek"),
      t("Other Language"),
    ],
  },
  {
    label: "Group 3 · Individuals and societies",
    tone: "tertiary",
    tags: [
      t("Business", "business"),
      t("Digital Society"),
      t("Economics"),
      t("Geography"),
      t("Global Politics"),
      t("History"),
      t("Philosophy"),
      t("Psychology"),
      t("Social and Cultural Anthropology", "anthropology"),
      t("World Religions"),
    ],
  },
  {
    label: "Group 4 · Sciences",
    tone: "secondary",
    tags: [
      t("Biology"),
      t("Chemistry"),
      t("Physics"),
      t("Computer Science", "cs"),
      t("Design Technology"),
      t("ESS", "ess"),
      t("Sports Science", "sport_science"),
    ],
  },
  {
    label: "Group 5 · Mathematics",
    tone: "primary",
    tags: [t("Math AA", "math_aa"), t("Math AI", "math_ai")],
  },
  {
    label: "Group 6 · The arts",
    tone: "tertiary",
    tags: [t("Dance"), t("Film"), t("Music"), t("Theatre"), t("Visual Arts")],
  },
  {
    label: "Core and general",
    tone: "primary",
    tags: [t("TOK", "tok"), t("EE", "ee"), t("CAS", "cas"), t("General", "general")],
  },
  {
    // MYP resources (2026-12-14): the eight MYP subject groups, the Personal
    // Project and eAssessment. Every tag starts with "MYP " (isMypTag).
    label: "MYP",
    tone: "secondary",
    tags: [
      t("MYP Personal Project", "ee"),
      t("MYP Language and Literature", "english"),
      t("MYP Language Acquisition", "french"),
      t("MYP Individuals and Societies", "history"),
      t("MYP Sciences", "biology"),
      t("MYP Mathematics", "math_aa"),
      t("MYP Arts", "theatre"),
      t("MYP Design", "cs"),
      t("MYP PHE", "sport_science"),
      t("MYP eAssessment", "general"),
    ],
  },
];

/** MYP resource tags all start with "MYP " (the MYP group above). */
export function isMypTag(tag: string | null | undefined): boolean {
  return !!tag && tag.startsWith("MYP ");
}

/** HL/SL on a resource (resources.level_tag, migration 20270120120000). */
export const LEVEL_TAGS = ["HL", "SL", "HL & SL"] as const;
export type LevelTag = (typeof LEVEL_TAGS)[number];

/** Core and general tags (TOK, EE, CAS, General) have no HL or SL. */
const NO_LEVEL_TAGS = new Set(["TOK", "EE", "CAS", "General"]);
export function tagHasLevels(tag: string): boolean {
  return !!tag && !NO_LEVEL_TAGS.has(tag) && !isMypTag(tag);
}

/** Every tag, in picker order. */
export const ALL_SUBJECT_TAGS: string[] = SUBJECT_TAG_GROUPS.flatMap((g) => g.tags.map((x) => x.tag));

const BY_TAG = new Map(SUBJECT_TAG_GROUPS.flatMap((g) => g.tags.map((x) => [x.tag, { ...x, tone: g.tone }] as const)));

export function subjectTagInfo(tag: string) {
  return BY_TAG.get(tag) ?? null;
}

/**
 * Browse order for the filter pills: maths, sciences, languages, humanities,
 * arts, then core (the order the site used before the full list), then MYP.
 */
const BROWSE_GROUP_ORDER = [3, 2, 0, 1, 4, 5, 6];
export const BROWSE_SUBJECT_TAGS: string[] = BROWSE_GROUP_ORDER.flatMap((i) => SUBJECT_TAG_GROUPS[i].tags.map((x) => x.tag));

/** The MYP tags, in picker order (the /myp page lists resources by these). */
export const MYP_SUBJECT_TAGS: string[] = SUBJECT_TAG_GROUPS.find((g) => g.label === "MYP")!.tags.map((x) => x.tag);
