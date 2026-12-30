import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { findSubtopic, subjectById } from "@/lib/catalog";
import { toAnswer, toMarkscheme, toQuestion } from "@/lib/data/supabase/map";
import { mergeMarks } from "@/lib/data/supabase/photo-marks";
import type { SubjectId } from "@/lib/data/types";
import { figureText } from "@/lib/practice/figure-text";
import type { PhotoMarks, PhotoPart } from "@/lib/practice/photo-marks";

// Grounding for Bro: the question a student has open (player, marking or
// results page), with their answer and, when they're allowed to see it,
// its markscheme. Loaded on the server from the attempt id: the
// attempt must be theirs and the question must be in it, so Bro can never
// be used to read the question bank. The same lock as reveal_markscheme():
// a timed set or an essay still in progress gets the question only.

export type QuestionRef = { attemptId: string; questionId: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function questionRef(v: unknown): QuestionRef | null {
  if (!v || typeof v !== "object") return null;
  const { attemptId, questionId } = v as Record<string, unknown>;
  if (typeof attemptId !== "string" || !UUID.test(attemptId)) return null;
  if (typeof questionId !== "string" || questionId.length > 100) return null;
  return { attemptId, questionId };
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** The question block for Bro and the set's name, or null when it isn't the student's. */
export async function loadQuestionForBro(userId: string, ref: QuestionRef): Promise<{ block: string; setTitle: string } | null> {
  const admin = createAdminClient();
  const { data: attempt } = await admin.from("attempts").select("id, user_id, timed, finished_at, status, set:practice_sets(title)").eq("id", ref.attemptId).maybeSingle();
  if (!attempt || attempt.user_id !== userId) return null;
  const [{ data: row }, { data: ans }, { data: marked }] = await Promise.all([
    admin.from("questions").select("*").eq("id", ref.questionId).maybeSingle(),
    admin.from("attempt_answers").select("*").eq("attempt_id", ref.attemptId).eq("question_id", ref.questionId).maybeSingle(),
    // What Bro said when he marked it: the same comments the student sees.
    admin.from("photo_marks").select("result").eq("attempt_id", ref.attemptId).eq("user_id", userId).not("result", "is", null).order("created_at"),
  ]);
  if (!row || !ans) return null; // not in this attempt

  const setTitle = ((attempt as unknown as { set: { title: string } | null }).set?.title ?? "Practice").slice(0, 70);
  const q = toQuestion(row);
  const finished = !!attempt.finished_at;
  const locked = !finished && (attempt.timed || q.type === "extended");
  const marks = marked?.length ? marked.map((m) => m.result as PhotoMarks).reduce(mergeMarks) : null;
  const byBro = marks?.parts[ref.questionId] ? { parts: marks.parts[ref.questionId], essay: marks.essays[ref.questionId] } : null;
  return { block: questionBlock(row, toAnswer(ans), finished ? "set finished, reviewing it" : "set in progress", locked, byBro), setTitle };
}

/**
 * A question from a live room, for "Ask Bro" between questions. Only once that
 * question has closed (everyone has answered or the clock ran out), and only
 * for someone who was in the room for it: never a way to see one early, or any
 * other question in the bank. Their answer comes from the room, not an attempt.
 */
export type RoomQuestionRef = { activityId: string; position: number };

export function roomQuestionRef(v: unknown): RoomQuestionRef | null {
  if (!v || typeof v !== "object") return null;
  const { activityId, position } = v as Record<string, unknown>;
  if (typeof activityId !== "string" || !UUID.test(activityId)) return null;
  if (typeof position !== "number" || !Number.isInteger(position) || position < 0 || position > 50) return null;
  return { activityId, position };
}

export async function loadRoomQuestionForBro(userId: string, ref: RoomQuestionRef): Promise<{ block: string; setTitle: string } | null> {
  const admin = createAdminClient();
  const [{ data: rq }, { data: act }] = await Promise.all([
    admin.from("rm_questions").select("question_id, closed_at").eq("activity_id", ref.activityId).eq("position", ref.position).maybeSingle(),
    admin.from("rm_activities").select("room_id, kind, subject_id").eq("id", ref.activityId).maybeSingle(),
  ]);
  if (!rq?.closed_at || !act) return null; // still open, or no such question
  const [{ data: player }, { data: choice }, { data: paper }, { data: row }] = await Promise.all([
    admin.from("rm_players").select("user_id").eq("room_id", act.room_id).eq("user_id", userId).maybeSingle(),
    admin.from("rm_answers").select("choice, correct").eq("activity_id", ref.activityId).eq("position", ref.position).eq("user_id", userId).maybeSingle(),
    admin.from("rm_papers").select("body, accepted").eq("activity_id", ref.activityId).eq("position", ref.position).eq("author_id", userId).maybeSingle(),
    admin.from("questions").select("*").eq("id", rq.question_id).maybeSingle(),
  ]);
  if (!row || (!player && !choice && !paper)) return null; // they weren't there for it

  const accepted = (paper?.accepted ?? null) as Record<string, number[]> | null;
  const answer = toAnswer({
    question_id: row.id,
    selected_option: choice?.choice ?? null,
    part_answers: paper?.body ?? {},
    ticked_points: accepted ?? {},
    marks_awarded: choice ? (choice.correct ? row.marks : 0) : accepted ? ticked(row, accepted) : null,
    marked_by: null, // swap and mark: someone else marked it and they took those marks (the line above says so)
  });
  const how = act.kind === "swap" ? "a swap and mark round in a live room: everyone wrote an answer and marked someone else's" : "a practice round in a live room";
  return { block: questionBlock(row, answer, `${how}; this question is over, they're reviewing it before the next one`, false), setTitle: "Live room" };
}

/** Marks for the ticked points, each part capped at its marks (as dp_ticked_marks). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a questions row
function ticked(row: any, picks: Record<string, number[]>): number {
  const cap = new Map(toQuestion(row).parts.map((p) => [p.label, p.marks]));
  return toMarkscheme(row).parts.reduce((sum, p) => {
    const got = [...new Set(picks[p.label] ?? [])].reduce((n, i) => n + (p.markPoints[i]?.marks ?? 0), 0);
    return sum + Math.min(got, cap.get(p.label) ?? got);
  }, 0);
}

/** Bro's own marking of one question, by part; essays also have a mark per criterion. */
export type BroMarking = { parts: Record<string, PhotoPart>; essay?: Record<string, number> };

/** The question, their answer and (unless locked) the markscheme, as Bro reads it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- a questions row, as toQuestion takes it
export function questionBlock(row: any, answer: ReturnType<typeof toAnswer>, where: string, locked: boolean, byBro: BroMarking | null = null): string {
  const q = toQuestion(row);
  const subject = subjectById(q.subjectId as SubjectId)?.shortName ?? q.subjectId;
  const sub = findSubtopic(q.subjectId as SubjectId, q.subtopicId);

  const lines: string[] = [];
  lines.push(
    `The student has this question open (${where}): ${subject}, ${q.paper}, ${q.totalMarks} marks, ${
      q.calculator ? "calculator allowed" : "no calculator"
    }, subtopic ${q.subtopicId}${sub ? ` ${sub.shortName}` : ""}, ${q.type === "mcq" ? "multiple choice" : q.type === "extended" ? "essay" : "written"}.`,
  );
  lines.push("QUESTION:");
  if (q.stemMd) lines.push(clip(q.stemMd, 4000));
  for (const f of q.figures ?? []) lines.push(`[Diagram: ${figureText(f)}]`);
  if (q.figures?.length)
    lines.push(
      "(They see the diagram itself; you have it in words, with what's printed on it. Work from those numbers, and check what they read off it against them. Where something isn't in the words, ask what they see: never say they misread it on a guess.)",
    );
  for (const p of q.parts) lines.push(`(${p.label}) [${p.marks} mark${p.marks === 1 ? "" : "s"}] ${clip(p.textMd, 2000)}`);
  if (q.options) for (const o of q.options) lines.push(`Option ${o.key}: ${clip(o.textMd, 500)}`);

  const theirs: string[] = [];
  if (answer.selectedOption) theirs.push(`chose option ${answer.selectedOption}`);
  // Essays get room for the whole essay (about 2,000 words); written answers 2,000 characters a part.
  const room = q.type === "extended" ? 14000 : 2000;
  for (const [label, text] of Object.entries(answer.partAnswers)) if (text?.trim() && label !== "__plan") theirs.push(`(${label}) ${clip(text.trim(), room)}`);
  const plan = answer.partAnswers.__plan?.trim();
  if (plan) theirs.push(`Their plan: ${clip(plan, 2000)}`);
  if (answer.onPaper) theirs.push("worked on paper (not typed here)");
  lines.push(theirs.length ? `THEIR ANSWER: ${theirs.join("\n")}` : "THEIR ANSWER: nothing typed yet.");
  if (answer.marksAwarded !== null) lines.push(`MARKS: ${answer.marksAwarded}/${q.totalMarks}${answer.markedBy === "self" ? " (they marked it themselves)" : answer.markedBy === "bro" ? " (you marked it)" : ""}.`);
  const perCriterion = Object.entries(answer.criterionMarks);
  if (perCriterion.length) lines.push(`Marks by criterion: ${perCriterion.map(([name, m]) => `${name} ${m}`).join("; ")}.`);

  if (locked) {
    lines.push(
      "MARKSCHEME: locked. This is a timed set or an essay that isn't finished yet, so the markscheme only unlocks when they finish. Don't give or work out the answer: hints about the method only.",
    );
    return lines.join("\n");
  }

  const ms = toMarkscheme(row);
  lines.push("MARKSCHEME (DiplomaHub's own for this question, not an official IB one; ground your help in it):");
  if (ms.correctOption) lines.push(`Correct option: ${ms.correctOption}`);
  for (const p of ms.parts) {
    const ticked = answer.tickedPoints[p.label] ?? [];
    lines.push(`(${p.label}) Answer: ${clip(p.answerMd, 1500)}`);
    if (p.markschemeMd) lines.push(clip(p.markschemeMd, 2500));
    p.markPoints.forEach((m, i) =>
      lines.push(`  ${m.implied ? `(${m.code})` : m.code}: ${clip(m.text, 600)}${m.note ? ` [note: ${clip(m.note, 300)}]` : ""}${answer.marksAwarded !== null ? (ticked.includes(i) ? " ✓ awarded" : " ✗ not awarded") : ""}`),
    );
  }
  for (const c of ms.criteria ?? []) lines.push(`Criterion "${c.name}", out of ${c.maxMarks}:`, ...c.bands.map((b) => `  ${b.min} to ${b.max}: ${clip(b.descriptor, 900)}`));
  if (ms.feedbackPoints?.length) lines.push(`A strong answer includes: ${ms.feedbackPoints.map((f) => clip(f, 400)).join("; ")}`);
  if (ms.workedSolutionMd) lines.push(`WORKED SOLUTION: ${clip(ms.workedSolutionMd, 4000)}`);
  if (byBro) {
    lines.push("YOUR MARKING OF THIS (they've read it, so stay consistent with it; if you now think it was wrong, say so plainly):");
    for (const [label, p] of Object.entries(byBro.parts)) {
      const points = ms.parts.find((x) => x.label === label)?.markPoints ?? [];
      const got = p.points.reduce((n, i) => n + (points[i]?.marks ?? 0), 0);
      const max = q.parts.find((x) => x.label === label)?.marks;
      const given = byBro.essay ? Object.entries(byBro.essay).map(([name, m]) => `${name} ${m}`).join("; ") : p.check ? "you couldn't read it well enough to mark" : `${max === undefined ? got : Math.min(got, max)}${max === undefined ? "" : `/${max}`}`;
      const now = answer.partAnswers[label]?.trim();
      lines.push(`(${label}) ${given}${p.comment ? `. You said: ${clip(p.comment, 900)}` : ""}${now && now !== p.work.trim() ? " (They've changed this answer since.)" : ""}`);
    }
  }
  return lines.join("\n");
}
