"use client";

import { useState } from "react";
import { Check, Send } from "lucide-react";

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
}: {
  payUrl: string;
  endDate: string;
  price: string;
  className?: string;
  /** MYP students: the message talks about the MYP, not the IA, EE and TOK. */
  myp?: boolean;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  const send = async () => {
    const what = myp
      ? "It's a study site for IB students: hints when I'm stuck (never answers), my weeks planned, and coursework feedback, with a Personal Project review coming."
      : "It reviews my IA, EE and TOK drafts against the IB criteria.";
    const text = `Hi! Could you pay for DiplomaPro for me? ${what} It's free until ${endDate}, then ${price} a month or less, and it can be cancelled any time. You can add a card here, no account needed: ${payUrl}`;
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
