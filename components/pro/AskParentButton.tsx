"use client";

import { useState } from "react";
import { Check, Send } from "lucide-react";
import { trackPro } from "@/lib/pro-events";

/** The plan the student picked, so the message names one price and the page opens on it. */
export type ParentChoice = { plan: "monthly" } | { plan: "until_exams"; sessionId: string; sessionLabel: string; total: string };

/** "It's €39.96 once, until my May 2027 exams, and it never renews." */
function costLine(choice: ParentChoice | undefined, price: string, endDate: string | null): string {
  if (choice?.plan === "until_exams") {
    const once = `${choice.total} once${endDate ? " or less" : ""}, for Pro until my ${choice.sessionLabel} exams`;
    return `${endDate ? `It's free until ${endDate}, then ${once}` : `It's ${once}`}. It never renews.`;
  }
  const monthly = endDate ? `It's free until ${endDate}, then ${price} a month or less` : `It's ${price} a month`;
  return `${monthly}${choice || endDate ? "" : ", or less if you pay once until my exams"}, and it can be cancelled any time.`;
}

/**
 * Sends a parent the student's "pay for me" link (lib/stripe/parent-link.ts):
 * the share sheet on phones, the clipboard elsewhere. The full reasons are on
 * the page the link opens, so the message stays short.
 */
export function AskParentButton({
  payUrl,
  endDate,
  price,
  className,
  myp = false,
  label = "Ask a parent to pay",
  choice,
}: {
  payUrl: string;
  /** Free until then; null when joining means paying today. */
  endDate: string | null;
  price: string;
  className?: string;
  /** MYP students: the message talks about the MYP, not the IA, EE and TOK. */
  myp?: boolean;
  label?: string;
  /** On the plan cards: the plan and exam session it sits under. */
  choice?: ParentChoice;
}) {
  const [copied, setCopied] = useState(false);

  const send = async () => {
    trackPro("parent_click", choice?.plan === "until_exams" ? `until_exams ${choice.sessionLabel}` : (choice?.plan ?? null));
    // Only which plan opens first: the parent's page works out the price itself.
    const url = !choice ? payUrl : `${payUrl}?${new URLSearchParams({ plan: choice.plan, ...(choice.plan === "until_exams" ? { session: choice.sessionId } : {}) })}`;
    const what = myp
      ? "It's a study site for IB students: hints when I'm stuck (never answers), my weeks planned, and coursework feedback, with a Personal Project review coming."
      : "It reviews my IA, EE and TOK drafts against the IB criteria and gives me mock orals with feedback.";
    const text = `Hi! Could you pay for DiplomaPro for me? ${what} ${costLine(choice, price, endDate)} You can ${endDate ? "add a card" : "pay"} here, no account needed: ${url}`;
    if (typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if ((e as Error).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <button type="button" onClick={send} className={className}>
      {copied ? <Check size={16} aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
      {copied ? "Copied: paste it to them" : label}
      <span className="sr-only" aria-live="polite">
        {copied ? "Message with your link copied" : ""}
      </span>
    </button>
  );
}
