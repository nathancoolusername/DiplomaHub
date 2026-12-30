import "server-only";

import { createAdminClient } from "./supabase/admin";
import { getCurrentUserId } from "./get-current-user";
import { isAdmin } from "./admin";
import { REPORT_KINDS, type ReportKind } from "@/lib/practice/report";

// Admin → Practice: questions students reported ("Report a problem"), one
// entry per question. Service role after the admin check.

export type ReportedQuestion = {
  id: string;
  subject: string;
  subtopic: string;
  type: string;
  stemMd: string;
  parts: { label: string; textMd: string; answerMd: string }[];
  options: { key: string; textMd: string }[];
  correctOption: string | null;
  reports: { id: string; what: string; note: string; by: string; at: string }[];
};

const LIMIT = 200;

export async function getQuestionReports(): Promise<{ ok: true; questions: ReportedQuestion[] } | { ok: false; error: string }> {
  if (!isAdmin(await getCurrentUserId())) return { ok: false, error: "Not authorized" };
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("question_reports")
    .select("id, question_id, user_id, kind, note, created_at, question:questions(subject_id, subtopic_code, type, stem_md, parts, options, correct_option, markscheme)")
    .is("resolved_at", null)
    .order("created_at", { ascending: false })
    .limit(LIMIT);
  if (error) return { ok: false, error: error.message };

  /* eslint-disable @typescript-eslint/no-explicit-any -- question JSON columns are untyped */
  const rows = (data ?? []) as any[];
  const { data: people } = rows.length
    ? await admin.from("public_profiles").select("id, display_name").in("id", [...new Set(rows.map((r) => r.user_id as string))])
    : { data: [] };
  const names = new Map((people ?? []).map((p) => [p.id as string, p.display_name as string]));

  const byQuestion = new Map<string, ReportedQuestion>();
  for (const r of rows) {
    const q = r.question;
    const entry: ReportedQuestion = byQuestion.get(r.question_id) ?? {
      id: r.question_id,
      subject: q.subject_id,
      subtopic: q.subtopic_code,
      type: q.type,
      stemMd: q.stem_md ?? "",
      parts: (q.parts ?? []).map((p: any) => ({
        label: p.label,
        textMd: p.text_md ?? "",
        answerMd: (q.markscheme ?? []).find((m: any) => m.label === p.label)?.answer_md ?? "",
      })),
      options: (q.options ?? []).map((o: any) => ({ key: o.key, textMd: o.text_md })),
      correctOption: q.correct_option,
      reports: [],
    };
    entry.reports.push({ id: r.id, what: REPORT_KINDS[r.kind as ReportKind] ?? r.kind, note: r.note, by: names.get(r.user_id) ?? "A student", at: r.created_at });
    byQuestion.set(r.question_id, entry);
  }
  /* eslint-enable @typescript-eslint/no-explicit-any */
  // Most reported first, then newest.
  return { ok: true, questions: [...byQuestion.values()].sort((a, b) => b.reports.length - a.reports.length) };
}
