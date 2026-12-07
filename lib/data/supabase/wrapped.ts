import "server-only";

import { findSubtopic, subjectById } from "@/lib/catalog";
import type { SubjectId } from "@/lib/data/types";
import type { WrappedData } from "@/lib/wrapped";
import { rpc } from "./client";

// DiplomaHub Wrapped (migration 20270106120000): one security-definer call
// that reads only the signed-in student's own year.

type Row = {
  year: number;
  tz: string;
  name: string | null;
  practice: { questions: number; marks: number; max_marks: number; seconds: number; days: number; subjects: number; sets: number; points: number; streak: number; active_days?: number };
  previous: { questions: number; marks: number };
  won: { year: number; total: number };
  comeback: { subject_id: string; subtopic_code: string; won: number; first: { score: number; max: number } | null; best: { score: number; max: number } | null } | null;
  top: { subject_id: string; subtopic_code: string; questions: number; marks: number; max_marks: number }[];
  hours: number[];
  weekdays: number[];
  by_month: { questions: number[]; won: number[] } | null;
  resets: number;
  coursework?: { reviews: number; redrafts: number; fixes: number; projects: { kind: string; subject_id: string | null }[] } | null;
  games: {
    forty_five: { games: number; total: number; best: number; perfect: number; solved: number; fastest_s: number | null; best_s?: number | null };
    flags: { sprints: number; flags: number; best_all: number; best_daily: { correct: number; total: number; seconds: number } | null };
    deadline: { games: number; wins: number; points: number; answers: number };
  };
  squad: { name: string; rank: number; size: number; points: number; top: { name: string; points: number; is_me: boolean }[] | null } | null;
  standing: { ahead: number; students: number } | null;
  years: number[];
};

const subjectName = (id: string) => subjectById(id as SubjectId)?.shortName ?? id;
const topicName = (subject: string, code: string) => findSubtopic(subject as SubjectId, code)?.shortName ?? code;
const n = (x: unknown) => Number(x) || 0;

/** The signed-in student's year; null before the migration has run. */
export async function getWrapped(year: number, tz: string): Promise<WrappedData | null> {
  let r: Row;
  try {
    r = await rpc<Row>("my_wrapped", { p_year: year, p_tz: tz });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/hasn't happened/.test(msg)) throw e;
    if (!/function .*my_wrapped|schema cache/i.test(msg)) console.error("my_wrapped failed:", msg);
    return null;
  }
  const p = r.practice;
  const g = r.games;
  return {
    year: n(r.year),
    tz: r.tz,
    name: r.name,
    practice: { questions: n(p.questions), marks: n(p.marks), maxMarks: n(p.max_marks), seconds: n(p.seconds), days: n(p.days), subjects: n(p.subjects), sets: n(p.sets), points: n(p.points), streak: n(p.streak), activeDays: p.active_days != null ? n(p.active_days) : Math.max(n(p.days), n(p.streak)) },
    previous: { questions: n(r.previous?.questions), marks: n(r.previous?.marks) },
    won: { year: n(r.won?.year), total: n(r.won?.total) },
    comeback: r.comeback
      ? { subjectName: subjectName(r.comeback.subject_id), name: topicName(r.comeback.subject_id, r.comeback.subtopic_code), won: n(r.comeback.won), first: r.comeback.first, best: r.comeback.best }
      : null,
    top: (r.top ?? []).map((t) => ({ subjectName: subjectName(t.subject_id), name: topicName(t.subject_id, t.subtopic_code), questions: n(t.questions), marks: n(t.marks), maxMarks: n(t.max_marks) })),
    hours: (r.hours ?? []).map(n),
    weekdays: (r.weekdays ?? []).map(n),
    byMonth: { questions: (r.by_month?.questions ?? []).map(n), won: (r.by_month?.won ?? []).map(n) },
    resets: n(r.resets),
    coursework: {
      reviews: n(r.coursework?.reviews),
      redrafts: n(r.coursework?.redrafts),
      fixes: n(r.coursework?.fixes),
      projects: (r.coursework?.projects ?? []).map((p) =>
        p.kind === "ia" ? `${subjectName(p.subject_id ?? "")} IA` : p.kind === "ee" ? `${subjectName(p.subject_id ?? "")} EE` : p.kind === "tok_essay" ? "TOK essay" : "TOK exhibition",
      ),
    },
    games: {
      fortyFive: { games: n(g.forty_five?.games), total: n(g.forty_five?.total), best: n(g.forty_five?.best), perfect: n(g.forty_five?.perfect), solved: n(g.forty_five?.solved), fastestS: g.forty_five?.fastest_s ?? null, bestS: g.forty_five?.best_s ?? null },
      flags: { sprints: n(g.flags?.sprints), flags: n(g.flags?.flags), bestAll: n(g.flags?.best_all), bestDaily: g.flags?.best_daily ? { correct: n(g.flags.best_daily.correct), total: n(g.flags.best_daily.total), seconds: n(g.flags.best_daily.seconds) } : null },
      deadline: { games: n(g.deadline?.games), wins: n(g.deadline?.wins), points: n(g.deadline?.points), answers: n(g.deadline?.answers) },
    },
    squad: r.squad ? { name: r.squad.name, rank: n(r.squad.rank), size: n(r.squad.size), points: n(r.squad.points), top: (r.squad.top ?? []).map((m) => ({ name: m.name, points: n(m.points), isMe: !!m.is_me })) } : null,
    standing: r.standing ? { ahead: n(r.standing.ahead), students: n(r.standing.students) } : null,
    years: (r.years ?? []).map(n),
  };
}
