"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Dialog } from "./Dialog";
import { useViewerPrefs } from "./use-is-pro";

// Every keyboard shortcut, on one card: "?" anywhere you aren't typing, or the
// Shortcuts link in Bro. A new shortcut goes in this list.

const OPEN = "dh-shortcuts";
export const openShortcuts = () => window.dispatchEvent(new Event(OPEN));

type Row = [keys: string[], what: string];
const GROUPS: { title: string; pro?: boolean; rows: (mod: string) => Row[] }[] = [
  {
    title: "Bro",
    pro: true,
    rows: (mod) => [
      [[mod, "K"], "Open or close Bro"],
      [["Space"], "Talk to Bro, when his box is empty"],
      [["M"], "Mute yourself while you talk"],
      [["Esc"], "Hang up, or close Bro"],
      [[mod, "Shift", "O"], "New chat"],
      [["Shift", "Enter"], "New line in a message"],
    ],
  },
  {
    title: "Practice",
    rows: () => [
      [["←", "→"], "Previous or next question"],
      [["B"], "Formula booklet"],
      [["P"], "Periodic table"],
      [["D"], "Tables and diagrams"],
    ],
  },
  { title: "Anywhere", rows: () => [[["?"], "This list"]] },
];

const typing = (el: HTMLElement | null) => !!el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));

export function Shortcuts() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const isPro = useViewerPrefs()?.isPro ?? false;
  const off = pathname.startsWith("/admin");

  useEffect(() => {
    if (off) return;
    const show = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "?" || e.metaKey || e.ctrlKey || e.defaultPrevented || typing(e.target as HTMLElement | null)) return;
      e.preventDefault();
      setOpen((o) => !o);
    };
    window.addEventListener(OPEN, show);
    document.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(OPEN, show);
      document.removeEventListener("keydown", onKey);
    };
  }, [off]);

  const close = useCallback(() => setOpen(false), []);
  // Esc closes this list, not Bro behind it.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      close();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, close]);
  if (!open || off) return null;
  const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
  return (
    // Above Bro, which may be what opened it.
    <div className="relative z-[120]">
      <Dialog title="Keyboard shortcuts" onClose={close} width="max-w-112">
        <div className="flex flex-col gap-lg pt-sm">
          {GROUPS.filter((g) => !g.pro || isPro).map((g) => (
            <section key={g.title}>
              <h3 className="text-label-md font-semibold text-primary">{g.title}</h3>
              <dl className="mt-xs">
                {g.rows(mod).map(([keys, what]) => (
                  <div key={what} className="flex items-center justify-between gap-md py-xs border-b border-outline-variant last:border-0">
                    <dt className="text-body-md text-on-surface">{what}</dt>
                    <dd className="flex gap-1 shrink-0">
                      {keys.map((k) => (
                        <kbd key={k} className="min-w-7 text-center rounded-md border border-outline-variant border-b-2 bg-surface-container-low px-1.5 py-0.5 font-sans text-label-md font-semibold text-on-surface">
                          {k}
                        </kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </Dialog>
    </div>
  );
}
