// Shared by the Squads pages (client) and the invite page (server).
export const SQUAD_MAX = 20;

/** The week's Quest: what the whole squad works on together. It grows with the squad (5 people: 150 questions, 30 marks won back). */
export function squadQuest(members: { questionsWeek: number; wonWeek: number }[]) {
  const n = Math.min(10, Math.max(2, members.length));
  const sum = (f: (m: { questionsWeek: number; wonWeek: number }) => number) => members.reduce((s, m) => s + f(m), 0);
  return { questions: { done: sum((m) => m.questionsWeek), target: 30 * n }, won: { done: sum((m) => m.wonWeek), target: 6 * n } };
}

export const SESSION_MESSAGES: Record<string, string> = {
  past: "That time has already gone.",
  too_far: "Plan it within the next two months.",
  too_many: "Five sessions are planned already. Call one off first.",
  blocked: "That note has words we don't allow.",
  muted: "You can't plan sessions right now.",
  over: "That session is over.",
  not_found: "That session isn't there any more.",
};
export const LEAGUE_MESSAGES: Record<string, string> = {
  not_owner: "Only the squad's owner can do that.",
  blocked: "That squad name can't go on a public list. Rename the squad first.",
  hidden: "This squad was taken off the league by DiplomaHub.",
};
export const NOTE_MESSAGES: Record<string, string> = {
  waiting: "Your last note is still up. They take it down when they've read it.",
  blocked: "That has words we don't allow.",
  muted: "You can't leave notes right now.",
  closed: "They don't take notes from you.",
  not_friends: "You can only leave notes for people in your squads.",
  empty: "Write something first.",
};

export const JOIN_MESSAGES: Record<string, string> = {
  rate_limited: "Too many wrong codes. Try again in an hour.",
  not_found: "No squad has that code. Check it with your friend.",
  full: "That squad is full (20 people).",
  too_many: "You're already in 5 squads. Leave one to join this.",
};
