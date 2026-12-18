// Live rooms (Squads v2): the shapes the room UI works with. RoomState is what
// rm_state returns (migrations 20270130120000 and 20270131120000), so the real
// room and the dev preview feed the same components.

import type { Markscheme, MarkPoint, Question } from "@/lib/data/types";
import type { RoomActions as DeadlineActions } from "@/lib/deadline/types";

export const MAX_PEOPLE = 20;
export const COUNTS = [5, 10, 15] as const;
export const SWAP_COUNTS = [3, 5, 10, 15] as const;
/** The server keeps answers open this long past the clock (the network takes a moment). */
export const GRACE_MS = 1000;
/** Written answers and marking get a little longer: what's still being typed is sent at the bell. */
export const WRITE_GRACE_MS = 3000;
/** After an answer, the room moves on by itself if the host doesn't. */
export const AUTO_NEXT_MS = 90_000;

export type Kind = "practice" | "swap" | "flags" | "forty_five" | "deadline";
export type Phase = "lobby" | "question" | "answer" | "write" | "mark" | "review" | "race" | "tables" | "final" | "results";
/** Phases where everyone has something to finish, and nobody can chat (the answers would be in it). */
export const BUSY_PHASES: Phase[] = ["question", "write", "mark", "race"];

export type Person = {
  user_id: string;
  name: string;
  avatar_url: string | null;
  guest: boolean;
  /** The night's score: this room only, never site points. */
  score: number;
  muted: boolean;
  /** False once they haven't checked in for 45 seconds. */
  here: boolean;
  /** Done with what this phase asks of them. */
  answered: boolean;
  /** In a race: how far they are, and their place once they finish. */
  n?: number | null;
  place?: number | null;
  /** Deadline: which table they're at. */
  table?: number | null;
};

export type PodiumPlace = {
  user_id: string;
  name: string;
  avatar_url: string | null;
  correct: number | null;
  answered: number | null;
  /** A race: how long they took, if they finished. */
  ms?: number | null;
  place: number;
  gained: number;
};

export type DeadlineTable = { round: 1 | 2; n: number; players: string[]; dealt: boolean; ended: boolean; winner_id: string | null };

export type Activity = {
  id: string;
  kind: Kind;
  subject_id: string | null;
  level: "SL" | "HL" | null;
  /** The host asked for hard questions only. */
  hard?: boolean;
  total: number;
  position: number;
  seconds: number | null;
  opened_at: string | null;
  closed_at: string | null;
  /** When this phase really starts (a race counts down first) and runs out. */
  phase_at?: string | null;
  phase_ends?: string | null;
  podium: PodiumPlace[] | null;
  hardest: { subtopic_code: string; right: number; answers: number }[] | null;
  /** Swap and mark: the mark points most answers left out. */
  missed?: { text: string; got: number; answers: number }[] | null;
  /** Swap and mark: how many people wrote something for this question. */
  written?: number | null;
  tables?: DeadlineTable[] | null;
};

/** What the whole room gets (sent live): never the question, its answer or who chose what. */
export type RoomSnapshot = {
  ok: true;
  server_now: string;
  room: { id: string; code: string; host_id: string; phase: Phase; version: number; squad: { id: string; name: string } | null; saved: boolean };
  players: Person[];
  activity: Activity | null;
};

export type Ticks = Record<string, number[]>;
export type RaceGroup = { difficulty: 1 | 2 | 3 | 4; label: string; words: string[]; found: boolean; explanation: string | null };

/** The snapshot plus what's only for this player. */
export type RoomState = RoomSnapshot & {
  me: string;
  me_guest: boolean;
  in_squad: boolean;
  question?: RawQuestion;
  mine?: { choice: string; correct: boolean | null } | null;
  answer?: { correct_option: string; worked_solution_md: string | null; votes: Record<string, number> };
  /** Swap and mark: your own answer; in the review, with the marks it was given. */
  paper?: { id: string; body: Record<string, string>; done: boolean; taken: Ticks | null; marks: { id: string; ticked: Ticks; comment: string | null; own: boolean }[] | null } | null;
  markscheme?: RawMarkscheme;
  /** The answer you were handed to mark. */
  to_mark?: { id: string; body: Record<string, string>; ticked: Ticks; comment: string | null; done: boolean; own: boolean } | null;
  flags?: { codes: string[]; named: string[] };
  puzzle?: { number: number; words: string[]; knew: boolean; locked_until: string | null; groups: RaceGroup[] };
  /** The Deadline game you're in, to play or (in the final) to watch. */
  table?: { code: string; n: number; round: 1 | 2; playing: boolean } | null;
  my_result?: { correct: number | null; answered: number | null; place: number; gained: number; ms?: number | null; marked?: number; attempt_id: string | null } | null;
};

/** dp_question_json, as the database sends it. */
export type RawQuestion = {
  id: string;
  subject_id: string;
  subtopic_code: string;
  marks: number;
  stem_md: string | null;
  parts: { label: string; marks: number; text_md: string }[] | null;
  options: { key: string; text_md: string }[] | null;
  figures?: unknown;
};

export type RawMarkscheme = {
  question_id: string;
  markscheme: { label: string; answer_md: string | null; markscheme_md: string | null; mark_points: MarkPoint[] | null }[] | null;
  worked_solution_md: string | null;
};

export type RoomQuestion = Pick<Question, "id" | "subtopicId" | "totalMarks" | "stemMd"> & { text: string; options: NonNullable<Question["options"]> };

export function toRoomQuestion(q: RawQuestion): RoomQuestion {
  return {
    id: q.id,
    subtopicId: q.subtopic_code,
    totalMarks: q.marks,
    stemMd: q.stem_md ?? "",
    text: q.parts?.[0]?.text_md ?? "",
    options: (q.options ?? []).map((o) => ({ key: o.key, textMd: o.text_md })),
  };
}

export const toParts = (m: RawMarkscheme): Markscheme["parts"] =>
  (m.markscheme ?? []).map((p) => ({ label: p.label, answerMd: p.answer_md ?? "", markschemeMd: p.markscheme_md ?? "", markPoints: p.mark_points ?? [] }));

/** How many questions at each level, and how many of them are hard (no `_hard` and no `subs` before migration 20270204120000). */
export type Counts = { sl: number; hl: number; sl_hard?: number; hl_hard?: number };
export type SubjectOption = { subject_id: string; topics: (Counts & { code: string; subs?: (Counts & { code: string })[] })[] };
export type Menu = { practice: SubjectOption[]; swap: SubjectOption[] };
/** What the host is putting together. `count` is for multiple choice, `swapCount` for swap and mark; `topics` takes topic and subtopic codes. */
export type Setup = { kind: Kind; subject: string; topics: string[]; level: "SL" | "HL"; count: number; swapCount: number; hard: boolean };
type Done = { ok: boolean; reason?: string };
export type GuessResult = Done & { result?: "correct" | "one_away" | "wrong"; locked_until?: string; finished?: boolean; place?: number | null };

/** What the room UI can ask for. The real room calls the rm_ functions; the dev preview fakes them. */
export type RoomActions = Pick<DeadlineActions, "sendChat" | "report" | "mute" | "kick" | "react" | "leave"> & {
  menu: () => Promise<Menu | null>;
  start: (setup: Setup) => Promise<Done>;
  answer: (position: number, choice: string) => Promise<Done>;
  /** Host: on to the next step (or question) from this one. */
  next: (phase: Phase, position: number) => Promise<Done>;
  /** Host: end the round now. */
  stop: () => Promise<Done>;
  /** Host: from the results back to "What's next?". */
  toLobby: () => Promise<Done>;
  saveSquad: (name: string) => Promise<Done>;
  joinSquad: () => Promise<Done>;
  /** Swap and mark: save your answer (done: hand it in), mark someone's, take your marks. */
  write: (position: number, body: Record<string, string>, done: boolean) => Promise<Done>;
  markPaper: (paper: string, ticked: Ticks, comment: string, done: boolean) => Promise<Done>;
  take: (ticked: Ticks) => Promise<Done>;
  /** Report an answer you're marking, or a comment on yours. */
  reportSwap: (id: string) => Promise<Done>;
  flag: (code: string) => Promise<Done>;
  guess: (words: string[]) => Promise<GuessResult>;
};
