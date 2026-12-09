// What students say about DiplomaPro, shown on /pro. Real quotes only, from
// real students who are OK with them being used. `featured` makes one the big
// card. Keep each one in the student's own words (slang and all): two below
// were said in passing and only turned into the first person.

export type Testimonial = {
  quote: string;
  /** First name, name and initial, or the handle they go by. */
  name: string;
  /** Their account: the card shows its current profile picture. */
  userId?: string;
  /** e.g. "DP2 · Maths AA HL": their year and the subject they're strongest in. Optional. */
  detail?: string;
  /** The one-line outcome pulled out above the quote, e.g. "Criterion C went from 2 to 4". */
  highlight?: string;
  featured?: boolean;
  /** Layout filler: shown in development only, never in production. */
  placeholder?: boolean;
};

export const TESTIMONIALS: Testimonial[] = [
  {
    featured: true,
    highlight: "“Best investment fr.”",
    quote: "DiplomaHub has highkey been carrying my IB bro. I love DiplomaPro, best investment fr.",
    name: "Thibs",
    userId: "1d908659-583b-48d8-80c5-9b2f559628b5",
    detail: "DP2 · Maths AA HL · DiplomaPro member",
  },
  {
    quote: "DiplomaHub is the reason I'm surviving the IB.",
    name: "adcanball",
    userId: "58d5c998-5dd4-480b-a3d2-b4f7944d07e1",
    detail: "DP2 · Physics HL",
  },
  {
    quote: "As much as I love the DiplomaHub games, I'm not playing about how useful the website is.",
    name: "Zain Khan",
    userId: "1f93ae67-7877-4d41-9f1d-5df2149d4ad2",
    detail: "DP2 · Economics HL",
  },
];
