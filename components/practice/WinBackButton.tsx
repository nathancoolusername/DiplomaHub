"use client";

import { useTransition } from "react";
import { ArrowRight } from "lucide-react";
import { winBackAction } from "@/app/practice/actions";
import { Spinner } from "@/components/spinner";

/** One tap to 3 questions on a topic that lost marks: builds the set and opens it, no settings. */
export function WinBackButton({ attemptId, subtopicId, className, children }: { attemptId: string; subtopicId: string; className: string; children: React.ReactNode }) {
  const [busy, start] = useTransition();
  return (
    <button type="button" disabled={busy} onClick={() => start(() => winBackAction(attemptId, subtopicId))} className={`${className} disabled:opacity-60 cursor-pointer`}>
      {busy ? "Building…" : children} {busy ? <Spinner size={16} /> : <ArrowRight size={16} aria-hidden="true" />}
    </button>
  );
}
