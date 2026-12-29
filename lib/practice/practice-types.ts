import type { PracticeType, Subject } from "@/lib/data/types";
import { links } from "./links";

export const PRACTICE_TYPES: Record<PracticeType, { title: string; description: string; pro: boolean }> = {
  mcq_short: {
    title: "MCQ & short answer",
    description: "Quick or structured questions by topic, marked against the markscheme.",
    pro: false,
  },
  essay: {
    title: "Essays",
    description: "Extended-response prompts with markbands to plan and write against.",
    pro: false,
  },
  mock: {
    title: "Full mock paper",
    description: "A timed paper at exam pace, on the whole syllabus or the topics you pick, marked at the end.",
    pro: false,
  },
  grade_own: {
    title: "On paper, marked by Bro",
    description: "Answer a set by hand, take a photo of your pages, and Bro marks them and shows where the marks went.",
    pro: true,
  },
};

/** Display order of the practice boxes. */
export const PRACTICE_TYPE_ORDER: PracticeType[] = ["mcq_short", "essay", "mock", "grade_own"];

/** "On paper, marked by Bro" is an ordinary set answered by hand: the form opens with Paper chosen. */
export const onPaper = (subject: Subject) => `${links.build(subject.id, subject.supportedTypes.includes("mcq_short") ? "mcq_short" : "essay")}?on=paper`;
