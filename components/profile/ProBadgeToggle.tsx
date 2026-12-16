"use client";

import { useState, useTransition } from "react";
import { Switch } from "@/components/shared/Switch";
import { setProBadgeHiddenAction } from "@/app/profile/edit/actions";

/** "Hide my Pro badge": you keep Pro; other people just don't see the badge. */
export function ProBadgeToggle({ hidden }: { hidden: boolean }) {
  const [on, setOn] = useState(hidden);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-col gap-xs">
      <Switch
        checked={on}
        onChange={(next) => {
          setOn(next);
          setError(null);
          start(async () => {
            try {
              await setProBadgeHiddenAction(next);
            } catch {
              setOn(!next);
              setError("Couldn't save that. Try again.");
            }
          });
        }}
        label={pending ? "Saving…" : "Hide my Pro badge from other people"}
      />
      {error && <p className="text-label-sm text-error">{error}</p>}
    </div>
  );
}
