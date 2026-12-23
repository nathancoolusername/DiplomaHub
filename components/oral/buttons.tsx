"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { deleteOralAction, deleteSittingAction, startFromSetAction, withdrawConsentAction, type OralResult } from "@/app/oral/actions";
import { press, pressQuiet, sm } from "@/components/design/kit";

const plain = "text-label-md text-on-surface-variant underline hover:text-on-surface cursor-pointer disabled:opacity-60";

/** Asks once more in place, then does it. */
function Sure({ label, ask, run, to }: { label: string; ask: string; run: () => Promise<OralResult>; to?: string }) {
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");
  const [busy, go] = useTransition();
  if (!asking)
    return (
      <button type="button" className={plain} onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  return (
    <span className="inline-flex flex-wrap items-center gap-sm text-label-md text-on-surface">
      {error || ask}
      <button
        type="button"
        disabled={busy}
        className={`${plain} font-semibold`}
        onClick={() =>
          go(async () => {
            const r = await run();
            if (!r.ok) return setError(r.error);
            setAsking(false);
            if (to) router.push(to);
          })
        }
      >
        Yes
      </button>
      <button type="button" className={plain} onClick={() => setAsking(false)}>
        No
      </button>
    </span>
  );
}

export const DeleteOral = ({ id }: { id: string }) => <Sure label="Delete this oral" ask="Delete it, with every sitting and its feedback?" run={() => deleteOralAction(id)} to="/oral" />;
export const DeleteSitting = ({ id, oral }: { id: string; oral: string }) => <Sure label="Delete this sitting" ask="Delete what you said and the feedback?" run={() => deleteSittingAction(id)} to={`/oral/${oral}`} />;
export const TakeBackConsent = () => <Sure label="Take back microphone permission" ask="You'll be asked again before you next speak. Take it back?" run={withdrawConsentAction} />;

export function UseSet({ id }: { id: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, go] = useTransition();
  return (
    <>
      <button
        type="button"
        disabled={busy}
        className={`${pressQuiet} ${sm} self-start`}
        onClick={() =>
          go(async () => {
            const r = await startFromSetAction(id);
            if (r.ok) router.push(`/oral/${r.data}`);
            else setError(r.error);
          })
        }
      >
        Use this one
      </button>
      {error && (
        <p role="alert" className="text-label-md text-error">
          {error}
        </p>
      )}
    </>
  );
}

/** Asks for the feedback on a sitting that was cut off, or whose feedback failed. */
export function GetFeedback({ session, label }: { session: string; label: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-col items-start gap-xs">
      <button
        type="button"
        disabled={busy}
        className={`${press} ${sm}`}
        onClick={async () => {
          setBusy(true);
          const res = await fetch(`/api/oral/${session}/finish`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
          if (res?.ok) router.refresh();
          else setError("That didn't work. Try again in a moment.");
          setBusy(false);
        }}
      >
        {busy ? "One moment" : label}
      </button>
      {error && (
        <p role="alert" className="text-label-md text-error">
          {error}
        </p>
      )}
    </div>
  );
}

/** Looks again every few seconds while feedback is being written. */
export function LookAgain() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
