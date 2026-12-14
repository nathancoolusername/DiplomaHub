"use client";

import { Share, SquarePlus } from "lucide-react";
import type { InstallKind } from "@/components/install-app";

const num = "w-6 h-6 shrink-0 rounded-full bg-surface-container flex items-center justify-center text-label-sm font-bold text-on-surface";

/** The steps where there's no install prompt: Share on an iPhone or iPad, File → Add to Dock in Safari on a Mac. */
export function InstallSteps({ kind, className = "" }: { kind: InstallKind; className?: string }) {
  if (kind !== "ios" && kind !== "mac") return null;
  return (
    <ol className={`flex flex-col gap-xs text-body-md text-on-surface-variant list-none ${className}`}>
      {kind === "ios" ? (
        <>
          <li className="flex items-center gap-sm">
            <span className={num}>1</span>
            <span>
              Tap <Share size={16} aria-label="Share" className="inline -mt-1 text-primary" /> Share in the browser bar.
            </span>
          </li>
          <li className="flex items-center gap-sm">
            <span className={num}>2</span>
            <span>
              Choose <SquarePlus size={16} aria-hidden="true" className="inline -mt-1 text-primary" /> <strong className="text-on-surface">Add to Home Screen</strong>, then Add.
            </span>
          </li>
        </>
      ) : (
        <>
          <li className="flex items-center gap-sm">
            <span className={num}>1</span>
            <span>
              In Safari&apos;s menu bar, open <strong className="text-on-surface">File</strong>.
            </span>
          </li>
          <li className="flex items-center gap-sm">
            <span className={num}>2</span>
            <span>
              Choose <strong className="text-on-surface">Add to Dock</strong>, then Add.
            </span>
          </li>
        </>
      )}
    </ol>
  );
}
