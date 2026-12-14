"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Smartphone, X } from "lucide-react";
import { canInstall, promptInstall, useInstallApp } from "@/components/install-app";
import { InstallSteps } from "./InstallSteps";

// "Get the app" as a card, for phones and iPads that haven't installed it.
// Home shows it from the second visit; the Hub right after the tour. Closing
// it (or installing) hides it for good in this browser.

const VISITS_KEY = "dh-visits";
const SEEN_KEY = "dh-visit-counted"; // sessionStorage: one visit per browser session
const closedKey = (where: string) => `dh-install-card-closed-${where}`;

const COPY = {
  home: { title: "Get the app", body: "DiplomaHub on your home screen: one tap, full screen, no browser bar." },
  hub: { title: "Your deadlines, one tap away", body: "Add DiplomaHub to your home screen and the Hub opens like an app." },
} as const;

/** Counts a visit once per browser session; returns how many there have been. */
function countVisit(): number {
  try {
    let n = Number(localStorage.getItem(VISITS_KEY) ?? "0") || 0;
    if (!sessionStorage.getItem(SEEN_KEY)) {
      sessionStorage.setItem(SEEN_KEY, "1");
      n += 1;
      localStorage.setItem(VISITS_KEY, String(n));
    }
    return n;
  } catch {
    return 0;
  }
}

const noop = () => () => {};
const touchQuery = "(pointer: coarse)";

export function InstallCard({ where, minVisits = 0, floating = false, onClose }: { where: "home" | "hub"; minVisits?: number; floating?: boolean; onClose?: () => void }) {
  const install = useInstallApp();
  // Read once on the client (the server renders nothing): visits, touch, and whether it was closed.
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const [visits] = useState(() => (typeof window === "undefined" ? 0 : countVisit()));
  const [closed, setClosed] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      return localStorage.getItem(closedKey(where)) === "1";
    } catch {
      return true;
    }
  });
  const [steps, setSteps] = useState(false);

  const touch = ready && window.matchMedia(touchQuery).matches;
  if (!ready || closed || !touch || visits < minVisits || !canInstall(install.kind)) return null;

  const close = () => {
    try {
      localStorage.setItem(closedKey(where), "1");
    } catch {
      // not remembered: it may show again
    }
    setClosed(true);
    onClose?.();
  };
  const copy = COPY[where];

  return (
    <aside
      aria-label={copy.title}
      className={`rounded-xl border border-outline-variant bg-surface-container-lowest p-md flex flex-col gap-sm ${
        floating
          ? "fixed inset-x-md bottom-[calc(var(--tabbar-h)+1rem)] z-40 shadow-xl animate-[tabsheet-up_260ms_cubic-bezier(0.2,0.8,0.2,1)] max-w-[28rem] mx-auto"
          : ""
      }`}
    >
      <div className="flex items-start gap-md">
        <span className="w-10 h-10 shrink-0 rounded-xl bg-primary text-on-primary flex items-center justify-center" aria-hidden="true">
          <Smartphone size={20} />
        </span>
        <div className="flex flex-col min-w-0 flex-1">
          <p className="text-body-md font-semibold text-on-surface">{copy.title}</p>
          <p className="text-label-md text-on-surface-variant">{copy.body}</p>
        </div>
        <button type="button" onClick={close} aria-label="Not now" className="w-8 h-8 -mr-xs -mt-xs shrink-0 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container cursor-pointer">
          <X size={16} />
        </button>
      </div>
      {steps && <InstallSteps kind={install.kind} />}
      <div className="flex items-center gap-sm">
        <button
          type="button"
          onClick={async () => {
            if (install.kind !== "prompt") return setSteps((v) => !v);
            if (await promptInstall()) close();
          }}
          className="rounded-lg bg-primary text-on-primary px-md py-xs text-label-md font-semibold cursor-pointer active:translate-y-px"
        >
          {install.kind === "prompt" ? "Install" : steps ? "Hide steps" : "Show me how"}
        </button>
        <Link href="/app" className="text-label-md font-semibold text-primary hover:underline">
          More about the app
        </Link>
      </div>
    </aside>
  );
}
