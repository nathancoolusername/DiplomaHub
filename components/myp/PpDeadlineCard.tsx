"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { setPersonalProjectDeadline, type PpDeadline } from "@/app/lib/actions/myp";
import { card, field, press, pressQuiet, sm } from "@/components/design/kit";
import { Spinner } from "@/components/spinner";
import { useNow } from "@/components/shared/use-now";

const DAY = 86_400_000;

/** "2027-03-12" in the student's own time zone. */
function toDateInput(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * The Personal Project deadline: a countdown once it's set, otherwise a date
 * box. Saving puts it on the Hub as a deadline with the Home countdown on.
 */
export function PpDeadlineCard({ initial }: { initial: PpDeadline | null }) {
  const [deadline, setDeadline] = useState<PpDeadline | null>(initial);
  const [editing, setEditing] = useState(initial === null);
  const [date, setDate] = useState(initial ? toDateInput(initial.startsAt) : "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // null until the browser's clock is known (no server/client mismatch).
  const now = useNow();

  async function save() {
    if (!date) return setError("Pick a date");
    const [y, m, d] = date.split("-").map(Number);
    // 08:00 to 09:00 on the day, the student's own time zone.
    const start = new Date(y, m - 1, d, 8, 0);
    const end = new Date(y, m - 1, d, 9, 0);
    setSaving(true);
    setError(null);
    const res = await setPersonalProjectDeadline(start.toISOString(), end.toISOString());
    setSaving(false);
    if (!res.success) return setError(res.error);
    setDeadline(res.data);
    setEditing(false);
  }

  const days = deadline && now !== null ? Math.ceil((new Date(deadline.startsAt).getTime() - now) / DAY) : null;

  return (
    <div className={`${card} p-lg flex flex-col gap-sm md:w-80`}>
      <p className="inline-flex items-center gap-xs text-label-md font-semibold text-on-surface-variant">
        <CalendarClock size={16} aria-hidden="true" /> Personal Project report
      </p>
      {!editing && deadline ? (
        <>
          <p className="text-on-surface">
            <span className="text-[2.5rem] leading-none font-semibold tracking-[-0.03em] tabular-nums">{days === null ? "–" : Math.max(days, 0)}</span>{" "}
            <span className="text-body-lg text-on-surface-variant">{days === 1 ? "day left" : "days left"}</span>
          </p>
          <p className="text-label-md text-on-surface-variant">
            Due {new Date(deadline.startsAt).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" })}. It&apos;s on your{" "}
            <Link href="/hub" prefetch={false} className="font-semibold text-primary hover:underline">
              Hub
            </Link>{" "}
            with a countdown on Home.
          </p>
          <button type="button" onClick={() => setEditing(true)} className="self-start text-label-md font-semibold text-primary hover:underline cursor-pointer">
            Change the date
          </button>
        </>
      ) : (
        <>
          <p className="text-body-md text-on-surface-variant">When is your report due? We&apos;ll put it on your Hub and count down on Home.</p>
          <div className="flex gap-sm">
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label="Personal Project report due date"
              className={`${field} flex-1 min-w-0`}
            />
            <button type="button" onClick={save} disabled={saving || !date} className={`${press} ${sm}`}>
              {saving && <Spinner size={14} />} Save
            </button>
          </div>
          {deadline && (
            <button type="button" onClick={() => setEditing(false)} className={`${pressQuiet} ${sm} self-start`}>
              Cancel
            </button>
          )}
          {error && <p className="text-label-md text-error">{error}</p>}
        </>
      )}
    </div>
  );
}
