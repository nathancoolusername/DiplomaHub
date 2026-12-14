import { JSX } from "react";
import { BROWSE_SUBJECT_TAGS, subjectTagInfo, type SubjectTagTone } from "@/lib/subjectTags";

// Subject pills, built from lib/subjectTags.ts (every IB subject). Keys are
// in browse order (maths, sciences, languages, humanities, arts, core).
// Each subject group keeps its colour (navy, teal, amber); written as the subject is, not in capitals.
const IDLE_TONE: Record<SubjectTagTone, string> = {
  primary: "bg-surface-container text-primary",
  secondary: "bg-secondary-container text-secondary",
  tertiary: "bg-tertiary-container text-tertiary",
};
const ACTIVE_TONE: Record<SubjectTagTone, string> = {
  primary: "bg-primary text-on-primary",
  secondary: "bg-secondary text-on-primary",
  tertiary: "bg-tertiary text-on-primary",
};

function subjectPill(tag: string, active: boolean): JSX.Element {
  const tone = subjectTagInfo(tag)?.tone ?? "primary";
  return (
    <span className={`px-md py-sm rounded-xl text-label-md ${active ? ACTIVE_TONE[tone] : IDLE_TONE[tone]} font-semibold`}>
      {tag}
    </span>
  );
}

export const SubjectTags: Record<string, JSX.Element> = Object.fromEntries(BROWSE_SUBJECT_TAGS.map((tag) => [tag, subjectPill(tag, false)]));
export const ActiveSubjectTags: Record<string, JSX.Element> = Object.fromEntries(BROWSE_SUBJECT_TAGS.map((tag) => [tag, subjectPill(tag, true)]));

/** A resource's HL/SL (resources.level_tag), next to its subject pill. Nothing when it isn't set. */
export function LevelTagPill({ level }: { level: string | null | undefined }) {
  if (!level) return null;
  return (
    <span className="px-md py-sm rounded-xl text-label-md font-bold border border-outline-variant text-on-surface" title={level === "HL & SL" ? "For HL and SL" : `For ${level}`}>
      {level}
    </span>
  );
}

export const ResourceTypeTag: Record<string, JSX.Element> = {
  "Exemplar - IA": (
    <span
      className={`px-md py-sm rounded-xl text-label-md bg-secondary-container text-secondary font-semibold`}
    >
      exemplar - ia
    </span>
  ),
  "Exemplar - EE": (
    <span
      className={`px-md py-sm rounded-xl text-label-md bg-secondary-container text-secondary font-semibold`}
    >
      exemplar - ee
    </span>
  ),
  "Exemplar - TOK": (
    <span
      className={`px-md py-sm rounded-xl text-label-md bg-secondary-container text-secondary font-semibold`}
    >
      exemplar - tok
    </span>
  ),
  Template: (
    <span
      className={`px-md py-sm rounded-xl text-label-md bg-secondary-container text-secondary font-semibold`}
    >
      template
    </span>
  ),
  Guide: (
    <span
      className={`px-md py-sm rounded-xl text-label-md bg-secondary-container text-secondary font-semibold`}
    >
      guide
    </span>
  ),
  "Subject Notes": (
    <span
      className={`px-md py-sm rounded-xl text-label-md bg-secondary-container text-secondary font-semibold`}
    >
      subject notes
    </span>
  ),
  Other: (
    <span
      className={`px-md py-sm rounded-xl text-label-md bg-secondary-container text-secondary font-semibold`}
    >
      other
    </span>
  ),
};

export const TitleTag: Record<string, JSX.Element> = {
  "IB Educator": (
    <span
      className={`flex items-center justify-center whitespace-nowrap shrink-0 px-sm py-1 rounded-xl text-label-md bg-secondary-container text-secondary font-semibold`}
    >
      IB Educator
    </span>
  ),
  "IB Student": (
    <span
      className={`flex items-center justify-center whitespace-nowrap shrink-0 px-sm py-1 rounded-xl text-label-md bg-secondary-container text-secondary font-semibold`}
    >
      IB Student
    </span>
  ),
  Alumni: (
    <span
      className={`flex items-center justify-center whitespace-nowrap shrink-0 px-sm py-1 rounded-xl text-label-md bg-secondary-container text-secondary font-semibold`}
    >
      Alumni
    </span>
  ),
};

export const YEAR_OPTIONS = ["Whole DP", "Pre IB", "Post IB"];

export function ibYearTitleTag(ib_year: string | null | undefined) {
  if (!ib_year) return null;
  if (ib_year === "Educator") return TitleTag["IB Educator"];
  if (ib_year === "Alumni") return TitleTag["Alumni"];
  return TitleTag["IB Student"];
}
