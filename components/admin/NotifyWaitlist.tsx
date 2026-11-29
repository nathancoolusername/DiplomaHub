"use client";

import { useState, useTransition } from "react";
import { Bell } from "lucide-react";
import { notifyWaitlistLaunch } from "@/app/lib/actions/admin-pro";

/** Admin → Waitlist: send the launch notification to everyone on the list who hasn't joined (once each; only after launch). */
export function NotifyWaitlist() {
  const [text, setText] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center gap-sm">
      {text && <span className="text-label-md text-on-surface-variant">{text}</span>}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            if (!confirm("Send the launch notification to everyone on the waitlist who hasn't joined yet?")) return;
            const r = await notifyWaitlistLaunch();
            setText(
              r.success
                ? `Sent to ${r.data.sent} · ${r.data.alreadyJoined} already joined · ${r.data.alreadyNotified} had it already`
                : r.error,
            );
          })
        }
        className="inline-flex items-center gap-xs rounded-lg border border-primary text-primary px-md py-xs text-label-md font-semibold hover:bg-primary-fixed disabled:opacity-60 cursor-pointer"
      >
        <Bell size={14} aria-hidden="true" /> Notify the waitlist
      </button>
    </div>
  );
}
