"use client";

import Link from "next/link";
import { BroAvatar } from "@/components/shared/BroAvatar";
import { FREE_BRO_TASTE } from "@/lib/plans";

/**
 * The free taste of DiplomaPro in the player, under every question for
 * students without Pro: Bro on the question on screen, FREE_BRO_TASTE
 * messages a day (app/api/bro/chat). It sits where students most often gave
 * up (straight after question 1), so it reads as help first, Pro second.
 */
export function BroTasteCard({
  type,
  answered,
  onAsk,
}: {
  type: "mcq" | "short" | "extended";
  answered: boolean;
  onAsk: (prompt: string) => void;
}) {
  const asks: { label: string; prompt: string }[] =
    type === "mcq"
      ? answered
        ? [{ label: "Why is that the answer?", prompt: "Explain this question step by step: why the right answer is right, and why mine was or wasn't." }]
        : [{ label: "Give me a hint", prompt: "Give me a hint for this question without telling me the answer." }]
      : type === "extended"
        ? answered
          ? [{ label: "Review my essay so far", prompt: "Give me feedback on my essay so far against the IB criteria: what's working, what to improve first, and roughly which band it's in. Comments only, don't rewrite it." }]
          : [{ label: "Help me plan it", prompt: "Help me plan this essay: what the question is really asking and how I could structure it." }]
        : answered
          ? [
              { label: "Check my answer", prompt: "Check my answer against the markscheme. Don't give me the full solution: tell me what's right, what's missing, and which marks I'd get." },
              { label: "Explain it", prompt: "Explain how to do this question step by step, like a teacher would." },
            ]
          : [
              { label: "Give me a hint", prompt: "I haven't written anything yet. Give me a hint to get started." },
              { label: "Explain it", prompt: "Explain how to do this question step by step, like a teacher would." },
            ];

  return (
    <aside
      aria-label="Ask Bro, free today"
      className="relative rounded-2xl p-px bg-[linear-gradient(120deg,var(--color-primary),var(--color-tertiary),var(--color-primary))]"
    >
      <div className="rounded-[15px] bg-surface-raised px-md py-sm flex flex-wrap items-center gap-md">
        <BroAvatar size={36} state="notification" />
        <div className="flex-1 min-w-48 flex flex-col">
          <p className="text-body-md font-semibold text-on-surface">
            Stuck? Ask Bro{" "}
            <span className="ml-xs align-middle inline-flex items-center rounded-full bg-primary text-on-primary px-1.5 py-px text-[10px] font-bold uppercase tracking-wide leading-4">
              Free today
            </span>
          </p>
          <p className="text-label-md text-on-surface-variant">
            Your DiplomaPro tutor knows this question and its markscheme. {FREE_BRO_TASTE} free messages a day;{" "}
            <Link href="/pro" className="text-primary font-semibold hover:underline">
              Pro
            </Link>{" "}
            gets Bro on every page.
          </p>
        </div>
        <div className="flex flex-wrap gap-sm">
          {asks.map((a, i) => (
            <button
              key={a.label}
              type="button"
              onClick={() => onAsk(a.prompt)}
              className={
                i === 0
                  ? "rounded-lg bg-primary text-on-primary px-md py-xs text-label-md font-semibold hover:bg-primary/90 cursor-pointer"
                  : "rounded-lg border border-primary text-primary px-md py-xs text-label-md font-semibold hover:bg-primary-fixed cursor-pointer"
              }
            >
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
