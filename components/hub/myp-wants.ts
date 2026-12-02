// The MYP tools a student can ask for. Keep in step with the CHECK on
// public.myp_interest.wants (migration 20270102120000).
export const MYP_WANTS = ["pp_review", "eportfolio_review", "bro", "question_bank", "exam_techniques"] as const;
export type MypWant = (typeof MYP_WANTS)[number];

export const MYP_WANT_LABELS: Record<MypWant, string> = {
  pp_review: "Personal Project review",
  eportfolio_review: "ePortfolio review",
  bro: "Bro for MYP",
  question_bank: "Topic question bank",
  exam_techniques: "Exam techniques",
};
