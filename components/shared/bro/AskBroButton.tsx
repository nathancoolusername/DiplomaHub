"use client";

import { BroAvatar } from "../BroAvatar";
import { openBro } from "./bro-visibility";

/**
 * "Ask Bro" on one practice question (marking, results): opens the bar with
 * that question attached. Without Pro it's the free taste (a few messages a
 * day, about this question only), marked "Free".
 */
export function AskBroButton({ attemptId, questionId, label, isPro }: { attemptId: string; questionId: string; label: string; isPro: boolean }) {
  return (
    <button
      type="button"
      onClick={() => openBro({ question: { attemptId, questionId, label } })}
      className="inline-flex items-center gap-xs rounded-full border border-outline-variant px-sm py-0.5 text-label-md font-semibold text-on-surface hover:border-primary hover:text-primary cursor-pointer"
    >
      <BroAvatar size={16} /> Ask Bro
      {!isPro && (
        <span className="rounded-full bg-primary text-on-primary px-1.5 py-px text-[10px] font-bold uppercase tracking-wide leading-4">Free</span>
      )}
    </button>
  );
}
