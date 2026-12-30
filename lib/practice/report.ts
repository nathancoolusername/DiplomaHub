/** What a student can report about a question (question_reports.kind). */
export const REPORT_KINDS = {
  wrong_answer: "The answer or markscheme is wrong",
  unclear: "The question is confusing",
  typo: "Typo or broken maths",
  picture: "Something's wrong with the diagram",
  syllabus: "It isn't in my syllabus",
  other: "Something else",
} as const;

export type ReportKind = keyof typeof REPORT_KINDS;

export const REPORT_NOTE_MAX = 1000;
