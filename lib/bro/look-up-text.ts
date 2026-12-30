import type { AttemptResult } from "@/lib/data/types";
import { criteriaFor as oralCriteria, type OralReport } from "@/lib/oral/report";
import type { OralCourse, OralTurn } from "@/lib/oral/types";
import type { PhotoMarks } from "@/lib/practice/photo-marks";
import type { Report } from "@/lib/review/report";

// What Bro reads when he opens a student's own feedback, results or game runs
// (the look_up tool). This half only shapes text; the reading is in look-up.ts.

export const LOOK_UP_TOOL = {
  name: "look_up",
  description:
    "Open the student's own results to talk about them: what a coursework review or a mock oral said (marks, reasons, comments, priorities), how a practice set went question by question, or their game runs (Flags, Forty-Five, Deadline: tries, best, latest, how close to the next place). Use it whenever they ask about one of these, or when your advice should rest on what they actually got. Ids are in the student context; without an id you get their list or the latest one. Returns text, no card.",
  input_schema: {
    type: "object" as const,
    properties: {
      what: { type: "string", enum: ["coursework", "oral", "practice", "games"] },
      id: { type: "string", description: "The coursework, oral or practice set id" },
      draft: { type: "integer", description: "coursework: a draft number (the latest marked one if left out)" },
      pages: { type: "array", items: { type: "integer" }, description: "coursework: up to 3 page numbers, to read what the student wrote there" },
      question: { type: "integer", description: "practice: a question number, to see it in full with their answer and the markscheme" },
    },
    required: ["what"],
  },
};

type Day = (iso: string) => string;
const clip = (s: string, n: number) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};
const range = (lo: number, hi: number) => (lo === hi ? `${lo}` : `${lo}–${hi}`);
const list = (label: string, xs: string[] | undefined, n = 260) => (xs?.length ? `  ${label}: ${xs.map((x) => clip(x, n)).join(" / ")}` : "");
const lines = (xs: string[]) => xs.filter(Boolean).join("\n");
export const minutes = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s) % 60).padStart(2, "0")}`;

export type NamedCriteria = Record<string, { name: string; max: number }>;
const total = (r: Report, names: NamedCriteria) => {
  const cs = r.criteria.filter((c) => !c.not_assessed);
  const max = cs.reduce((n, c) => n + (names[c.id]?.max ?? 0), 0);
  return `${range(cs.reduce((n, c) => n + c.mark_low, 0), cs.reduce((n, c) => n + c.mark_high, 0))}${max ? ` out of ${max}` : ""}`;
};

/** One coursework review: `draft` is the one opened, `all` every marked draft (for the trend). */
export function reviewText(w: { kind: string; title: string; question: string }, draft: { version: number; at: string; report: Report; done: number[] }, all: { version: number; report: Report }[], names: NamedCriteria, day: Day): string {
  const r = draft.report;
  const name = (id: string) => (names[id] ? names[id].name : id);
  return lines([
    `${w.kind} "${w.title}"${w.question ? `, question: ${clip(w.question, 300)}` : ""}. Review of draft ${draft.version}, ${day(draft.at)}: ${total(r, names)}. The marks are DiplomaHub's estimate, not the IB's.`,
    all.length > 1 ? `All marked drafts: ${[...all].sort((a, b) => a.version - b.version).map((d) => `draft ${d.version}: ${total(d.report, names)}`).join("; ")}` : "",
    `Summary: ${clip(r.summary, 900)}`,
    r.progress?.summary ? `Since the draft before: ${clip(r.progress.summary, 500)}` : "",
    "What to fix first:",
    ...r.priorities.map((p, i) => `${i + 1}. ${p.title}${draft.done.includes(i) ? " (they ticked this off)" : ""}: ${clip(p.detail, 450)}`),
    "Criteria:",
    ...r.criteria.map((c) => (c.not_assessed ? `- ${name(c.id)}: not assessed` : lines([`- ${name(c.id)}: ${range(c.mark_low, c.mark_high)}${names[c.id] ? ` of ${names[c.id].max}` : ""}. ${clip(c.why, 500)}`, list("Good", c.strengths, 180), list("To raise it", c.to_raise)]))),
    "Comments on the pages:",
    ...r.comments.slice(0, 40).map((c) => `- p. ${c.page} (${c.kind}, ${name(c.criterion_id)})${c.quote ? ` "${clip(c.quote, 120)}"` : ""}: ${clip(c.comment, 280)}`),
  ]);
}

export type OralSat = { at: string; kind: "full" | "warmup"; report: OralReport | null };
export function oralText(o: { course: OralCourse; issue: string; texts: string[]; extracts?: { title: string; text: string; visual?: boolean }[]; outline?: string[] }, sat: OralSat, all: OralSat[], said: { turns: OralTurn[]; talk: string } | null, day: Day): string {
  const names = Object.fromEntries(oralCriteria(o.course).map((c) => [c.id, c]));
  const sum = (r: OralReport) => `${range(r.criteria.reduce((n, c) => n + c.mark_low, 0), r.criteria.reduce((n, c) => n + c.mark_high, 0))} of ${oralCriteria(o.course).reduce((n, c) => n + c.max, 0)}`;
  const r = sat.report;
  const marked = all.filter((x) => x.report && x.report.criteria.length);
  return lines([
    `Mock oral "${clip(o.issue || o.texts[0] || "Untitled", 120)}"${o.texts.length ? ` on ${o.texts.map((t) => clip(t, 80)).join(" and ")}` : ""}. Sat ${all.length} time${all.length === 1 ? "" : "s"}. This one: ${day(sat.at)}, ${sat.kind === "full" ? "full oral" : "warm-up (no marks)"}${r?.criteria.length ? `, ${sum(r)} (DiplomaHub's estimate, not the IB's)` : ""}.`,
    marked.length > 1 ? `All marks, oldest first: ${[...marked].sort((a, b) => a.at.localeCompare(b.at)).map((x) => `${day(x.at)} ${sum(x.report!)}`).join("; ")}` : "",
    ...(r
      ? [
          `Summary: ${clip(r.summary, 900)}`,
          "What to work on:",
          ...r.priorities.map((p, i) => `${i + 1}. ${p.title}: ${clip(p.detail, 400)} Practise: ${clip(p.practise, 250)}`),
          r.criteria.length ? "Criteria:" : "",
          ...r.criteria.map((c) => lines([`- ${names[c.id]?.name ?? c.id}: ${range(c.mark_low, c.mark_high)} of ${names[c.id]?.max ?? "?"}. ${clip(c.why, 450)}`, list("Good", c.strengths, 180), list("To raise it", c.to_raise)])),
          r.questions ? `How the questions went: ${clip(r.questions, 500)}` : "",
          ...r.moments.slice(0, 10).map((m) => `- They said "${clip(m.quote, 140)}": ${clip(m.comment, 240)}`),
          ...(r.fixes ?? []).slice(0, 10).map((f) => `- Language: "${clip(f.said, 100)}" → "${clip(f.better, 100)}" (${clip(f.why, 140)})`),
        ]
      : ["No written feedback on this one."]),
    said?.turns.length ? `The questions and answers:\n${said.turns.slice(0, 16).map((t) => `${t.who === "examiner" ? "Examiner" : "Student"}: ${clip(t.text, 900)}`).join("\n")}` : "",
    said?.talk ? `Their talk, as it was heard: ${clip(said.talk, 9000)}` : "",
    o.outline?.some((x) => x.trim()) ? `Their notes: ${clip(o.outline.filter((x) => x.trim()).join(" / "), 1500)}` : "",
    ...(o.extracts ?? []).filter((x) => x.text.trim()).map((x) => `${x.visual ? "The picture, in words" : "The extract"}${x.title ? ` (${clip(x.title, 80)})` : ""}: ${clip(x.text, 5000)}`),
  ]);
}

export function setText(r: AttemptResult, photos: PhotoMarks | null, day: Day): string {
  const marked = r.attempt.status === "marked";
  return lines([
    `"${r.set.title}" (${r.subject.shortName}), finished ${day(r.attempt.finishedAt ?? r.attempt.startedAt)}: ${marked ? `${r.marksEarned}/${r.marksPossible} marks` : "not marked yet, they tick the markscheme on the marking page"}. ${minutes(r.timeTakenS)} min, exam pace is ${minutes(r.examPaceS)}.`,
    r.strengthChanges.length ? `Strength: ${r.strengthChanges.map((s) => `${s.subtopic.code} ${s.subtopic.shortName} ${s.before.score === null ? "new" : `${Math.round(s.before.score * 100)}%`} → ${s.after.score === null ? "?" : `${Math.round(s.after.score * 100)}%`}`).join("; ")}` : "",
    "Questions (ask for one by number to see it in full):",
    ...r.items.map((it, i) => {
      const a = it.answer;
      const missed = a.marksAwarded === null || !it.markscheme ? [] : it.markscheme.parts.flatMap((p) => p.markPoints.filter((_, k) => !(a.tickedPoints[p.label] ?? []).includes(k)).map((m) => clip(m.text, 110)));
      const notes = Object.values(photos?.parts[it.question.id] ?? {}).map((p) => p.comment).filter(Boolean);
      const mcq = it.question.type === "mcq";
      return `${i + 1}. ${it.subtopic.code} ${it.subtopic.shortName}, ${mcq ? "MCQ" : it.question.type === "extended" ? "essay" : "written"}: ${a.marksAwarded === null ? "not marked" : `${a.marksAwarded}/${it.question.totalMarks}`}${mcq && a.marksAwarded === 0 ? ` (chose ${a.selectedOption ?? "nothing"}, right was ${it.markscheme?.correctOption ?? "?"})` : ""}${!mcq && missed.length && (a.marksAwarded ?? 0) < it.question.totalMarks ? `; marks missed: ${missed.slice(0, 4).join(" / ")}` : ""}${notes.length ? `; your note from their photo: ${clip(notes.join(" "), 300)}` : ""}`;
    }),
  ]);
}

export type FlagRun = { at: string; correct: number; total: number; seconds: number; counted: boolean; missed: string[] };
/** A place on the board. */
export type Place = { correct: number; seconds: number } | null;
export type FlagMode = { label: string; cap: number; tries: number; runs: FlagRun[]; rank: number | null; next: Place; tenth: Place; first: Place };

const better = (a: FlagRun, b: FlagRun) => b.correct - a.correct || a.seconds - b.seconds;
/** How far their best is from a place on the board, in words. */
export function gap(best: { correct: number; seconds: number }, to: { correct: number; seconds: number }): string {
  const flags = to.correct - best.correct;
  if (flags > 0) return `${flags} more flag${flags === 1 ? "" : "s"} (they got ${to.correct} in ${minutes(to.seconds)})`;
  const s = best.seconds - to.seconds;
  return s > 0 ? `${s} second${s === 1 ? "" : "s"} (they took ${minutes(to.seconds)})` : "level";
}

export function flagText(m: FlagMode, day: Day): string {
  if (!m.runs.length) return `Flags, ${m.label}: never finished one.`;
  const best = [...m.runs].sort(better)[0];
  const last = m.runs[0];
  const often = new Map<string, number>();
  for (const r of m.runs) for (const c of r.missed) often.set(c, (often.get(c) ?? 0) + 1);
  const stuck = [...often].filter(([, n]) => m.runs.length === 1 || n > 1).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([c]) => c);
  const board = [...m.runs].filter((r) => r.counted).sort(better)[0];
  const run = (r: FlagRun) => `${r.correct}/${r.total} in ${minutes(r.seconds)}${r.seconds >= m.cap ? " (ran out of time)" : ""}`;
  return lines([
    `Flags, ${m.label}: ${m.tries} finished ${m.tries === 1 ? "try" : "tries"}. Best ${run(best)}, ${day(best.at)}. Latest ${run(last)}, ${day(last.at)}${last === best && m.runs.length > 1 ? " (a new best)" : ""}.`,
    best.correct === best.total ? "  They've named every flag, so only the time counts now." : `  From a full board: ${best.total - best.correct} flags.`,
    m.runs.length > 1 ? `  Last runs, newest first: ${m.runs.slice(0, 6).map(run).join("; ")}` : "",
    board && m.rank ? `  Leaderboard: #${m.rank}.${m.rank > 1 && m.next ? ` To the next place up: ${gap(board, m.next)}.` : ""}${m.rank > 10 && m.tenth ? ` To the top 10: ${gap(board, m.tenth)}.` : ""}${m.rank > 1 && m.first ? ` To first: ${gap(board, m.first)}.` : ""}` : "",
    stuck.length ? `  Flags they ${m.runs.length > 1 ? "keep missing" : "missed"}: ${stuck.join(", ")}` : "",
  ]);
}
