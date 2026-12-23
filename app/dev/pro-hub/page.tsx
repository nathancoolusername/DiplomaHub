import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProHub } from "@/components/pro/ProHub";
import { SAMPLE_ORAL } from "../oral/sample-oral";
import type { Report } from "@/lib/review/report";
import { LaunchCounter } from "@/components/pro/LaunchCounter";

export const metadata: Metadata = { title: "Pro hub (demo)", robots: { index: false } };

// Dev-only: the Pro hub (/pro for Pro students) with sample data. Not served in production.
//   ?new=1       nothing done yet
export default async function ProHubDemoPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const fresh = (await searchParams).new === "1";
  const draft = (version: number, marks: [number, number][]) => ({
    id: `d${version}`, version, fileName: "draft.pdf", status: "done" as const, precheck: null, error: null, claimedAt: null, finishedAt: null,
    report: { summary: "", criteria: marks.map(([mark_low, mark_high], i) => ({ id: "ABCDE"[i], mark_low, mark_high })) } as unknown as Report,
  });
  const iso = (days: number) => new Date(Date.UTC(2026, 10, 24) + days * 86_400_000).toISOString();
  return (
    <ProHub
      campaign={<LaunchCounter initial={63} />}
      status={{ isPro: true, plan: "monthly", expiresAt: iso(30), badgeHidden: false }}
      usage={{ bro_message: 23, opus_escalation: 2, generated_question: 0 }}
      allowance={{ used: 2, cap: 6, remaining: 4, resetsAt: iso(7), free: null }}
      firstName="Maya"
      orals={fresh ? [] : [SAMPLE_ORAL]}
      oralsLeft={{ isPro: true, full: { cap: 4, left: 3 }, warmup: { cap: 4, left: 4 }, resetsAt: iso(7) }}
      broMonth={64}
      projects={fresh ? [] : [
        { id: "a", kind: "ia", subjectId: "math_aa", level: "HL", title: "Maths AA IA", question: "", createdAt: iso(-9), updatedAt: iso(-1), drafts: [draft(2, [[3, 3], [3, 4], [2, 2], [2, 3], [4, 4]])] as never },
        { id: "b", kind: "ee", subjectId: "history", level: null, title: "History EE", question: "", createdAt: iso(-20), updatedAt: iso(-3), drafts: [] },
      ]}
      chats={[
        { id: "1", title: "Rates practice before Thursday", updatedAt: iso(-1) },
        { id: "2", title: "IA: choosing a model", updatedAt: iso(-4) },
      ]}
    />
  );
}
