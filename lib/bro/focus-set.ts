import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import type { BuildSettings, Level, SubjectId } from "@/lib/data/types";

// A practice set narrowed to a skill inside its subtopics ("long division" inside 2.12),
// for Bro's build_set. The build_set database function only filters by subtopic and never
// gives an SL student HL-only questions, so this picks in the same way (dp_candidates:
// unseen first, then answered wrong, then the rest; one question per variant family before
// repeats) with the skill filter on top, and writes the set like build_set does.
// It runs with the service role, so every filter below is the safety: verified bank
// questions only, never someone's own, never essays, the student's id as the owner.

type Row = {
  id: string;
  type: string;
  marks: number;
  hl_only: boolean;
  difficulty: number;
  calculator: boolean;
  variant_group: string | null;
  subtopic_codes: string[] | null;
  skills: string[] | null;
  stem_md: string | null;
  parts: unknown;
  figures: unknown[] | null;
};

/** How a focus term is compared: lower case, letters and digits only. */
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Does the question's skill tags (or failing that, its text) mention any of the focus terms? */
function matches(q: Row, terms: string[]): boolean {
  const tags = (q.skills ?? []).map(norm);
  if (terms.some((t) => tags.some((tag) => tag.includes(t) || (tag.length > 3 && t.includes(tag))))) return true;
  const text = norm(`${q.stem_md ?? ""} ${JSON.stringify(q.parts ?? "")}`);
  return terms.some((t) => t.length > 3 && text.includes(t));
}

/** The parts of a question without a situation or figure of its own, as in the database's dp_part_keys:
 *  "Define the term ..." can be in several questions, and twice in a set is a repeat. */
function partKeys(q: Row): string[] {
  if ((q.stem_md ?? "").trim() || (q.figures?.length ?? 0) > 0) return [];
  return ((q.parts ?? []) as { text_md?: string }[]).map((p) => norm(p.text_md ?? "")).filter(Boolean);
}

const DIFFICULTY: Record<BuildSettings["difficulty"], [number, number]> = { easier: [1, 2], exam: [2, 4], harder: [4, 5], mixed: [1, 5] };

export type FocusPick =
  | { ok: true; setId: string; count: number; hlCount: number }
  | { ok: false; matching: number; skills: string[] };

export async function buildFocusSet(opts: {
  userId: string;
  subjectId: SubjectId;
  level: Level;
  /** HL-only questions allowed: an HL student, or an SL student who asked for HL. */
  includeHl: boolean;
  settings: BuildSettings;
  focus: string[];
  title: string;
}): Promise<FocusPick> {
  const admin = createAdminClient();
  const s = opts.settings;
  const [lo, hi] = DIFFICULTY[s.difficulty];
  let q = admin
    .from("questions")
    .select("id, type, marks, hl_only, difficulty, calculator, variant_group, subtopic_codes, skills, stem_md, parts, figures")
    .eq("subject_id", opts.subjectId)
    .eq("status", "verified")
    .is("owner_id", null)
    .in("subtopic_code", s.subtopicIds)
    .neq("type", "extended")
    .gte("difficulty", lo)
    .lte("difficulty", hi)
    .limit(1000);
  if (s.questionType !== "mix") q = q.eq("type", s.questionType);
  if (!opts.includeHl) q = q.eq("hl_only", false);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  // A mixed-topic question needs all its topics to be picked, like dp_candidates.
  const rows = ((data ?? []) as Row[]).filter((r) => (r.subtopic_codes ?? []).every((c) => s.subtopicIds.includes(c)));

  const terms = opts.focus.map(norm).filter((t) => t.length > 1);
  const hits = terms.length ? rows.filter((r) => matches(r, terms)) : rows;
  if (hits.length < Math.min(3, s.count)) {
    // Tell Bro which skills these subtopics do have, so it can pick a better focus or drop it.
    const tally = new Map<string, number>();
    for (const r of rows) for (const k of r.skills ?? []) tally.set(k, (tally.get(k) ?? 0) + 1);
    return { ok: false, matching: hits.length, skills: [...tally].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k]) => k) };
  }

  // Their history on these questions: never answered first, then the ones they lost marks on.
  const { data: hist } = await admin
    .from("attempt_answers")
    .select("question_id, marks_awarded, attempts!inner(user_id, status)")
    .eq("attempts.user_id", opts.userId)
    .eq("attempts.status", "marked")
    .in("question_id", hits.map((h) => h.id));
  const best = new Map<string, number>();
  for (const h of (hist ?? []) as { question_id: string; marks_awarded: number | null }[]) {
    const marks = hits.find((x) => x.id === h.question_id)?.marks || 1;
    best.set(h.question_id, Math.max(best.get(h.question_id) ?? 0, (h.marks_awarded ?? 0) / marks));
  }
  const grp = (r: Row) => (!best.has(r.id) ? 0 : (best.get(r.id) ?? 0) < 1 ? 1 : 2);
  // Same order as dp_candidates: one of each kind they never had, then a new version of kinds they
  // lost marks on, then of kinds they got right; exact questions return only when nothing unseen is left.
  const famBest = new Map<string, number>();
  for (const r of hits) {
    const b = best.get(r.id);
    const fam = r.variant_group ?? r.id;
    if (b !== undefined) famBest.set(fam, Math.max(famBest.get(fam) ?? 0, b));
  }
  const seenParts = new Set(hits.filter((r) => best.has(r.id)).flatMap(partKeys));
  const rankInFam = new Map<string, number>();
  const ordered = hits
    .map((r) => ({ r, k: Math.random() }))
    .sort((a, b) => a.k - b.k)
    .map(({ r, k }) => {
      const fam = r.variant_group ?? r.id;
      const g = grp(r);
      const rank = (rankInFam.get(`${g}:${fam}`) ?? 0) + 1;
      rankInFam.set(`${g}:${fam}`, rank);
      const fb = famBest.get(fam);
      const order = g === 1 ? 6 : g === 2 ? 7 : rank > 2 ? 5 : rank === 2 ? 4 : fb === undefined ? (partKeys(r).some((k) => seenParts.has(k)) ? 2 : 0) : fb < 1 ? 1 : 3;
      return { r, order, rank, k };
    })
    .sort((a, b) => a.order - b.order || a.rank - b.rank || a.k - b.k);
  // Unseen questions that share a part with the set wait until nothing else unseen is left.
  const inSet = new Set<string>();
  const unseen: Row[] = [];
  const later: Row[] = [];
  for (const { r, order } of ordered) {
    if (order >= 6) continue;
    const keys = partKeys(r);
    if (unseen.length >= s.count || keys.some((k) => inSet.has(k))) later.push(r);
    else {
      unseen.push(r);
      keys.forEach((k) => inSet.add(k));
    }
  }
  const picked = [...unseen, ...later, ...ordered.filter((x) => x.order >= 6).map(({ r }) => r)].slice(0, s.count);

  const { data: set, error: e2 } = await admin
    .from("practice_sets")
    .insert({
      owner_id: opts.userId,
      subject_id: opts.subjectId,
      practice_type: "mcq_short",
      title: opts.title,
      saved: true,
      settings: {
        level: opts.level,
        timer: s.timer,
        mcqFeedback: s.mcqFeedback,
        answerOn: s.answerOn,
        build: {
          count: s.count,
          includeHl: opts.includeHl,
          calculator: s.calculator,
          difficulty: s.difficulty,
          subtopicIds: s.subtopicIds,
          questionType: s.questionType,
        },
      },
    })
    .select("id")
    .single();
  if (e2) throw new Error(e2.message);
  const setId = (set as { id: string }).id;
  const { error: e3 } = await admin.from("practice_set_questions").insert(picked.map((r, i) => ({ set_id: setId, position: i, question_id: r.id })));
  if (e3) {
    await admin.from("practice_sets").delete().eq("id", setId);
    throw new Error(e3.message);
  }
  return { ok: true, setId, count: picked.length, hlCount: picked.filter((r) => r.hl_only).length };
}
