"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Subject, UserSubject } from "@/lib/data/types";
import { setCoreSubjectsAction } from "@/app/practice/actions";
import { Dialog } from "@/components/shared/Dialog";
import { SubjectPicker, type SubjectPick } from "../SubjectPicker";
import { Spinner } from "@/components/spinner";
import { MAX_SUBJECTS, MIN_SUBJECTS } from "@/lib/subject-count";

/** The student's subjects as picks for the SubjectPicker (custom subjects keep their own names). */
export function picksFromCore(core: UserSubject[]): SubjectPick[] {
  return core.map((c) => ({
    subjectId: c.subject.id,
    level: c.level,
    ...(c.subject.id.startsWith("custom:") ? { name: c.subject.name } : {}),
  }));
}

/** Most students take three or four at HL; said once at least six are picked. */
export function HlNudge({ picks }: { picks: SubjectPick[] }) {
  const hl = picks.filter((p) => p.level === "HL").length;
  if (picks.length < MIN_SUBJECTS || hl === 3 || hl === 4) return null;
  return (
    <p className="mt-md text-label-md text-on-tertiary-container bg-tertiary-container rounded-lg px-md py-sm">
      Most IB students take three or four subjects at HL. You have {hl}.
    </p>
  );
}

/** "Change subjects": the Hub's picker, six to eight subjects, each HL or SL. */
export function ChangeSubjects({
  core,
  catalog,
  practiceIds = null,
  label = "Change subjects",
}: {
  core: UserSubject[];
  catalog: Subject[];
  practiceIds?: string[] | null;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="text-label-md font-semibold text-primary hover:underline cursor-pointer">
        {label}
      </button>
      {open && <ChangeSubjectsDialog core={core} catalog={catalog} practiceIds={practiceIds} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The dialog on its own, for pages that open it from their own button (the Hub's Edit subjects). */
export function ChangeSubjectsDialog({
  core,
  catalog,
  practiceIds = null,
  onClose,
  onSaved,
}: {
  core: UserSubject[];
  catalog: Subject[];
  practiceIds?: string[] | null;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const router = useRouter();
  const [picks, setPicks] = useState<SubjectPick[]>(() => picksFromCore(core));
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();

  const save = () =>
    start(async () => {
      try {
        await setCoreSubjectsAction(picks);
        onClose();
        onSaved?.();
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't save your subjects");
      }
    });

  return (
    <Dialog
      title="Pick your subjects"
      onClose={onClose}
      width="max-w-160"
      footer={
        <>
          <button type="button" onClick={onClose} className="rounded-lg px-md py-sm text-label-md font-semibold text-on-surface-variant hover:text-primary cursor-pointer">
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving || picks.length < MIN_SUBJECTS}
            className="inline-flex items-center justify-center gap-xs rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:bg-primary/90 disabled:opacity-50 cursor-pointer"
          >
            {saving && <Spinner size={14} />}
            {saving ? "Saving…" : picks.length >= MIN_SUBJECTS ? "Save" : `Pick ${MIN_SUBJECTS - picks.length} more`}
          </button>
        </>
      }
    >
      <p className="text-body-md text-on-surface-variant mb-md">
        Choose the {MIN_SUBJECTS} subjects you take for the diploma, or up to {MAX_SUBJECTS} if you take extra. Practise anything else under Extra classes.
      </p>
      <SubjectPicker catalog={catalog} value={picks} onChange={setPicks} min={MIN_SUBJECTS} max={MAX_SUBJECTS} practiceIds={practiceIds} />
      <HlNudge picks={picks} />
      {error && <p className="mt-sm text-label-md text-error">{error}</p>}
    </Dialog>
  );
}
