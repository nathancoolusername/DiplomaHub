"use client";

import { useState } from "react";
import { Check, MessageSquareWarning } from "lucide-react";
import { reportQuestionAction } from "@/app/practice/actions";
import { Dialog } from "@/components/shared/Dialog";
import { REPORT_KINDS, REPORT_NOTE_MAX, type ReportKind } from "@/lib/practice/report";
import { press, sm } from "@/components/design/kit";

/** "Report a problem" under a question: what's wrong, and a few words if they like. Give it a `key` per question. */
export function ReportQuestion({ questionId }: { questionId: string }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<ReportKind | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    if (!kind) return setError("Pick what's wrong first.");
    setBusy(true);
    setError(null);
    const r = await reportQuestionAction(questionId, kind, note).catch(() => ({ ok: false as const, error: "Couldn't send it. Check your connection and try again." }));
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setSent(true);
    setOpen(false);
  };

  if (sent)
    return (
      <p role="status" className="self-start inline-flex items-center gap-xs text-label-md text-on-surface-variant">
        <Check size={14} aria-hidden="true" /> Thanks, we&apos;ll check this question.
      </p>
    );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="self-start inline-flex items-center gap-xs py-xs text-label-md text-on-surface-variant hover:text-primary cursor-pointer"
      >
        <MessageSquareWarning size={14} aria-hidden="true" /> Report a problem
      </button>
      {open && (
        <Dialog
          title="Report a problem"
          onClose={() => !busy && setOpen(false)}
          width="max-w-110"
          footer={
            <>
              <button type="button" onClick={() => setOpen(false)} disabled={busy} className="rounded-lg px-md py-sm text-label-md font-semibold text-on-surface-variant hover:text-primary cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={send} disabled={busy} className={`${press} ${sm} disabled:opacity-60 cursor-pointer`}>
                {busy ? "Sending…" : "Send"}
              </button>
            </>
          }
        >
          <fieldset className="flex flex-col gap-sm">
            <legend className="mb-sm text-body-md text-on-surface-variant">What&apos;s wrong with this question?</legend>
            {(Object.entries(REPORT_KINDS) as [ReportKind, string][]).map(([value, label]) => (
              <label key={value} className="flex items-center gap-sm text-body-md text-on-surface cursor-pointer">
                <input type="radio" name="report-kind" checked={kind === value} onChange={() => setKind(value)} className="accent-primary" />
                {label}
              </label>
            ))}
          </fieldset>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={REPORT_NOTE_MAX}
            rows={3}
            aria-label="More about it (optional)"
            placeholder="Tell us more (optional), e.g. I think the answer is C because…"
            className="mt-md w-full rounded-lg border border-outline-variant bg-surface-container-low px-md py-sm text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-2 focus:outline-primary resize-y"
          />
          {error && <p role="alert" className="mt-sm text-label-md text-error">{error}</p>}
        </Dialog>
      )}
    </>
  );
}
