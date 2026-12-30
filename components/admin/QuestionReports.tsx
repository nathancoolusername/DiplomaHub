"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { closeQuestionReports } from "@/app/lib/actions/admin-question-reports";
import type { ReportedQuestion } from "@/app/lib/admin-question-reports";
import { refreshAdminBadges } from "@/components/admin/admin-tabs";
import { MathMarkdown } from "@/components/shared/MathMarkdown";

/** Reported questions: what students said, the question with its answer, and a button once it's dealt with. */
export function QuestionReports({ questions }: { questions: ReportedQuestion[] }) {
  return (
    <ul className="flex flex-col gap-sm">
      {questions.map((q) => (
        <Row key={q.id} q={q} />
      ))}
    </ul>
  );
}

function Row({ q }: { q: ReportedQuestion }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const close = () =>
    start(async () => {
      const r = await closeQuestionReports(q.reports.map((x) => x.id));
      if (!r.success) return setError(r.error);
      refreshAdminBadges();
      router.refresh();
    });
  return (
    <li className="rounded-lg border border-outline-variant p-md flex flex-col gap-sm">
      <div className="flex flex-wrap items-center justify-between gap-sm">
        <p className="text-label-md text-on-surface-variant">
          <span className="font-semibold text-on-surface">{q.subject}</span> · {q.subtopic} · {q.type} · <code className="select-all">{q.id}</code>
        </p>
        <button
          type="button"
          onClick={close}
          disabled={pending}
          className="inline-flex items-center gap-xs rounded-lg border border-outline-variant px-sm py-xs text-label-md font-semibold text-on-surface hover:border-primary disabled:opacity-50 cursor-pointer"
        >
          <Check size={14} aria-hidden="true" /> {pending ? "Closing…" : "Dealt with"}
        </button>
      </div>
      <ul className="flex flex-col gap-xs">
        {q.reports.map((r) => (
          <li key={r.id} className="text-body-md text-on-surface">
            <span className="font-semibold">{r.what}</span>
            {r.note && <span className="break-words">: {r.note}</span>}
            <span className="text-label-md text-on-surface-variant"> · {r.by}, {new Date(r.at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>
          </li>
        ))}
      </ul>
      <details>
        <summary className="text-label-md font-semibold text-primary cursor-pointer">See the question</summary>
        <div className="mt-sm rounded-lg bg-surface-container-low p-md flex flex-col gap-sm text-body-md text-on-surface">
          {q.stemMd && <MathMarkdown>{q.stemMd}</MathMarkdown>}
          {q.parts.map((p) => (
            <div key={p.label} className="flex flex-col gap-xs">
              <MathMarkdown>{`${p.label !== "whole" ? `**(${p.label})** ` : ""}${p.textMd}`}</MathMarkdown>
              {p.answerMd && (
                <div className="text-on-surface-variant">
                  Answer: <MathMarkdown inline>{p.answerMd}</MathMarkdown>
                </div>
              )}
            </div>
          ))}
          {q.options.map((o) => (
            <p key={o.key} className={o.key === q.correctOption ? "font-semibold" : undefined}>
              {o.key}. <MathMarkdown inline>{o.textMd}</MathMarkdown>
              {o.key === q.correctOption && " (marked as correct)"}
            </p>
          ))}
        </div>
      </details>
      {error && <p className="text-label-md text-error">{error}</p>}
    </li>
  );
}
