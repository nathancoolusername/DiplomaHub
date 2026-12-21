"use client";

import { useState, type ReactNode } from "react";
import { CreditCard } from "lucide-react";
import { AskParentButton } from "./AskParentButton";
import { card, kicker, md, press, pressQuiet } from "@/components/design/kit";

/**
 * /pro/join for MYP students: a parent pays. First the question (is a parent
 * okay with it?) with sending them the link as the main button; the card form
 * only opens once they say a parent is there with their card.
 */
export function MypParentGate({ payUrl, endDate, price, children }: { payUrl: string; endDate: string | null; price: string; children: ReactNode }) {
  const [withParent, setWithParent] = useState(false);

  if (withParent) {
    return (
      <div className="flex flex-col gap-sm">
        <p className="text-body-md text-on-surface-variant">
          Fill this in with your parent next to you, using their card.{" "}
          <button type="button" onClick={() => setWithParent(false)} className="font-semibold text-primary hover:underline cursor-pointer">
            Send them the link instead
          </button>
        </p>
        {children}
      </div>
    );
  }

  return (
    <section className={`${card} p-lg md:p-xl flex flex-col gap-md max-w-[46rem] mx-auto w-full`} aria-labelledby="myp-parent">
      <p className={kicker}>You&apos;re in the MYP</p>
      <h2 id="myp-parent" className="font-semibold tracking-[-0.02em] text-headline-lg text-on-surface">
        Is a parent okay with you getting DiplomaPro?
      </h2>
      <p className="text-body-lg text-on-surface-variant">
        For MYP students, a parent pays. Send them your link: they see what Pro does and add their card for you, no account needed.
      </p>
      <div className="flex flex-wrap items-center gap-sm">
        <AskParentButton payUrl={payUrl} endDate={endDate} price={price} myp label="Send the link to my parent" className={`${press} ${md}`} />
        <button type="button" onClick={() => setWithParent(true)} className={`${pressQuiet} ${md}`}>
          <CreditCard size={16} aria-hidden="true" /> My parent is here with their card
        </button>
      </div>
      <p className="text-label-md text-on-surface-variant">
        Not sure yet? Ask them first.{" "}
        {endDate ? `It's free until ${endDate}, and nothing is charged if it's cancelled before then.` : `It's ${price} a month, and it can be cancelled any time.`}
      </p>
    </section>
  );
}
