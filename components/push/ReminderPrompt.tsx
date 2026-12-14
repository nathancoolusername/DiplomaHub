"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { BellRing, X } from "lucide-react";
import { permission, prepare, pushSupport, turnOn } from "./push-client";

// On the Hub, for signed-in students whose browser can get reminders and
// who haven't said yes or no yet: "Get a reminder the evening before".
// Closing it (or turning reminders on) hides it for good in this browser.
// iPhones in Safari don't see it: the install card comes first there.

const CLOSED = "dh-reminder-prompt-closed";
const noop = () => () => {};

export function ReminderPrompt() {
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const [closed, setClosed] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      return localStorage.getItem(CLOSED) === "1";
    } catch {
      return true;
    }
  });
  const [state, setState] = useState<"ask" | "busy" | "done" | { error: string }>("ask");
  // Ready before the tap (Safari only allows subscribing straight from it).
  const show = ready && !closed && !!process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && pushSupport() === "ok" && permission() === "default";
  useEffect(() => {
    if (show) void prepare()?.catch(() => {});
  }, [show]);

  if (!ready || closed || !process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY) return null;
  if (state === "ask" && (pushSupport() !== "ok" || permission() !== "default")) return null;

  const close = () => {
    try {
      localStorage.setItem(CLOSED, "1");
    } catch {
      // shows again next time
    }
    setClosed(true);
  };
  const on = async () => {
    setState("busy");
    const r = await turnOn();
    if (r.ok) {
      setState("done");
      try {
        localStorage.setItem(CLOSED, "1");
      } catch {}
    } else setState({ error: r.error });
  };

  return (
    <aside aria-label="Reminders" className="rounded-xl border border-outline-variant bg-surface-container-lowest p-md flex items-start gap-md">
      <span className="w-10 h-10 shrink-0 rounded-xl bg-primary text-on-primary flex items-center justify-center" aria-hidden="true">
        <BellRing size={20} />
      </span>
      <div className="flex flex-col gap-sm min-w-0 flex-1">
        {state === "done" ? (
          <p className="text-body-md text-on-surface">
            Done. You&apos;ll hear from us the evening before.{" "}
            <Link href="/reminders" className="font-semibold text-primary hover:underline">
              Choose which reminders
            </Link>
          </p>
        ) : (
          <>
            <div className="flex flex-col">
              <p className="text-body-md font-semibold text-on-surface">Get a reminder the evening before</p>
              <p className="text-label-md text-on-surface-variant">A notification at 18:00 when something here is due tomorrow. Nothing else unless you ask.</p>
            </div>
            <div className="flex flex-wrap items-center gap-sm">
              <button type="button" onClick={on} disabled={state === "busy"} className="rounded-lg bg-primary text-on-primary px-md py-xs text-label-md font-semibold cursor-pointer active:translate-y-px disabled:opacity-60">
                Turn on
              </button>
              <Link href="/reminders" className="text-label-md font-semibold text-primary hover:underline">
                Settings
              </Link>
            </div>
            {typeof state === "object" && <p className="text-label-md text-error">{state.error}</p>}
          </>
        )}
      </div>
      <button type="button" onClick={close} aria-label="Not now" className="w-8 h-8 -mr-xs -mt-xs shrink-0 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container cursor-pointer">
        <X size={16} />
      </button>
    </aside>
  );
}
