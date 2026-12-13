"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { requestCodeChange } from "@/app/lib/actions/ambassador";
import { field, pressQuiet, sm } from "@/components/design/kit";

/** /ambassador, under the code: ask Nathan for a different code (it arrives as a message in his bell and Admin). */
export function CodeChangeRequest({ demo = false }: { demo?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [wanted, setWanted] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  if (status?.ok) return <p role="status" className="text-label-md text-primary">{status.text}</p>;
  if (!open)
    return (
      <p className="text-label-md text-on-surface-variant flex flex-wrap items-center gap-sm">
        Want a different code? Nathan can change it, and everyone you brought in still counts.
        <button type="button" onClick={() => setOpen(true)} className={`${pressQuiet} ${sm}`}>
          Request a code change
        </button>
      </p>
    );
  return (
    <form
      className="flex flex-col gap-xs"
      onSubmit={(e) => {
        e.preventDefault();
        if (demo) return setStatus({ ok: true, text: "Demo: nothing was sent." });
        setStatus(null);
        start(async () => {
          const res = await requestCodeChange(wanted);
          if (!res.success) return setStatus({ ok: false, text: res.error });
          setStatus({ ok: true, text: "Sent. Nathan will change it and let you know. Until then, your current code keeps working." });
          router.refresh();
        });
      }}
    >
      <label htmlFor="wanted-code" className="text-label-md font-semibold text-on-surface">
        The code you&apos;d like <span className="font-normal text-on-surface-variant">(3–16 letters and digits, starting with a letter)</span>
      </label>
      <div className="flex flex-wrap items-center gap-sm">
        <input
          id="wanted-code"
          value={wanted}
          onChange={(e) => setWanted(e.target.value)}
          maxLength={16}
          autoComplete="off"
          spellCheck={false}
          placeholder="e.g. sarah"
          className={`${field} max-w-[14rem] lowercase`}
        />
        <button type="submit" disabled={pending || !wanted.trim()} className={`${pressQuiet} ${sm}`}>
          {pending ? "Sending…" : "Send request"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="text-label-md font-semibold text-on-surface-variant hover:underline cursor-pointer">
          Cancel
        </button>
      </div>
      {status && !status.ok && <p className="text-label-md text-error">{status.text}</p>}
    </form>
  );
}
