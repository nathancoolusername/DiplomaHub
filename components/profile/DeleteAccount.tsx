"use client";

import { useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { deleteAccount } from "@/app/auth/actions";
import { Dialog } from "@/components/shared/Dialog";
import { Spinner } from "@/components/spinner";
import { field } from "@/components/design/kit";

/** Delete account: a quiet link, then a dialog where they type DELETE. */
export function DeleteAccount({ hasPro, demo }: { hasPro: boolean; demo?: boolean }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const close = () => {
    if (busy) return;
    setOpen(false);
    setTyped("");
    setError(null);
  };
  const ready = typed.trim().toUpperCase() === "DELETE";

  const remove = () =>
    start(async () => {
      if (demo) return;
      try {
        // On success this redirects home; it only returns when it failed.
        const result = await deleteAccount();
        if (result && !result.success) setError(result.error);
      } catch (e) {
        unstable_rethrow(e);
        setError("That didn't work. Try again, or contact us.");
      }
    });

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="self-center py-sm px-md text-label-lg font-semibold text-error hover:underline cursor-pointer">
        Delete my account
      </button>
      {open && (
        <Dialog
          title="Delete your account?"
          onClose={close}
          footer={
            <>
              <button type="button" onClick={close} className="rounded-lg px-md py-sm text-label-lg font-semibold text-on-surface-variant hover:text-on-surface cursor-pointer">
                Keep it
              </button>
              <button
                type="button"
                onClick={remove}
                disabled={!ready || busy}
                className="inline-flex items-center gap-xs rounded-lg bg-error px-md py-sm text-label-lg font-semibold text-on-error disabled:opacity-40 cursor-pointer disabled:cursor-default"
              >
                {busy && <Spinner size={14} />}
                Delete for good
              </button>
            </>
          }
        >
          <form
            className="flex flex-col gap-md"
            onSubmit={(e) => {
              e.preventDefault();
              if (ready && !busy) remove();
            }}
          >
            <p className="text-body-md text-on-surface">
              This removes your account, your practice and Hub, and everything you shared: resources, articles and comments.{hasPro && " Your DiplomaPro plan stops too."} {"It can't be undone."}
            </p>
            <label className="flex flex-col gap-xs text-label-lg font-semibold text-on-surface">
              Type DELETE to confirm
              <input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck={false} className={field} />
            </label>
            {error && (
              <p role="alert" className="text-body-md text-error">
                {error}
              </p>
            )}
          </form>
        </Dialog>
      )}
    </>
  );
}
