import type { WrappedData } from "./wrapped";

// A made-up year for the homepage and the dev preview. Every number is a sample.
export const SAMPLE_WRAPPED: WrappedData = {
  year: 2026,
  tz: "Europe/Dublin",
  name: "Maya",
  practice: { questions: 2846, marks: 8120, maxMarks: 10_480, seconds: 412_000, days: 131, subjects: 6, sets: 241, points: 15_380, streak: 23, activeDays: 164 },
  previous: { questions: 0, marks: 0 },
  won: { year: 611, total: 611 },
  comeback: { subjectName: "Economics", name: "Price elasticity of demand", won: 18, first: { score: 2, max: 9 }, best: { score: 9, max: 9 } },
  top: [
    { subjectName: "Economics", name: "Price elasticity of demand", questions: 64, marks: 188, maxMarks: 230 },
    { subjectName: "Physics", name: "Waves", questions: 51, marks: 140, maxMarks: 190 },
    { subjectName: "Maths AA", name: "Integration", questions: 47, marks: 151, maxMarks: 200 },
    { subjectName: "Economics", name: "Market failure", questions: 39, marks: 98, maxMarks: 140 },
    { subjectName: "Physics", name: "Kinematics", questions: 33, marks: 101, maxMarks: 120 },
  ],
  byMonth: {
    questions: [96, 118, 164, 241, 388, 102, 21, 40, 233, 412, 446, 585],
    won: [12, 20, 31, 48, 74, 9, 0, 2, 51, 96, 143, 125],
  },
  hours: [61, 20, 0, 0, 0, 0, 0, 14, 28, 21, 42, 56, 70, 49, 35, 63, 98, 126, 147, 182, 210, 434, 616, 609],
  weekdays: [480, 401, 422, 376, 455, 338, 374],
  resets: 4,
  coursework: { reviews: 5, redrafts: 2, fixes: 14, projects: ["Physics IA", "Economics IA", "History EE"] },
  games: {
    fortyFive: { games: 41, total: 1452, best: 45, perfect: 6, solved: 35, fastestS: 98, bestS: 104 },
    flags: { sprints: 22, flags: 386, bestAll: 0, bestDaily: { correct: 20, total: 20, seconds: 47 } },
    deadline: { games: 17, wins: 7, points: 590, answers: 108 },
  },
  squad: {
    name: "The Paper 2 Survivors",
    rank: 1,
    size: 6,
    points: 15380,
    top: [
      { name: "Maya", points: 15_380, isMe: true },
      { name: "Leo", points: 12_910, isMe: false },
      { name: "Aarav", points: 7240, isMe: false },
    ],
  },
  standing: { ahead: 2, students: 3120 },
  years: [2026],
};

/** A thin year (a few questions, one Forty-Five), for checking how Wrapped looks when there isn't much. */
export const SAMPLE_THIN: WrappedData = {
  ...SAMPLE_WRAPPED,
  name: "Sam",
  practice: { questions: 12, marks: 21, maxMarks: 40, seconds: 1500, days: 2, subjects: 1, sets: 2, points: 60, streak: 1, activeDays: 3 },
  previous: { questions: 0, marks: 0 },
  won: { year: 1, total: 1 },
  comeback: null,
  top: [{ subjectName: "Biology", name: "Enzymes", questions: 12, marks: 21, maxMarks: 40 }],
  byMonth: { questions: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 12], won: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1] },
  hours: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 6, 6, 0, 0, 0, 0, 0],
  weekdays: [0, 6, 0, 6, 0, 0, 0],
  resets: 0,
  coursework: { reviews: 0, redrafts: 0, fixes: 0, projects: [] },
  games: {
    fortyFive: { games: 1, total: 27, best: 27, perfect: 0, solved: 0, fastestS: null, bestS: 312 },
    flags: { sprints: 0, flags: 0, bestAll: 0, bestDaily: null },
    deadline: { games: 0, wins: 0, points: 0, answers: 0 },
  },
  squad: null,
  standing: { ahead: 1400, students: 3120 },
  years: [2026],
};
