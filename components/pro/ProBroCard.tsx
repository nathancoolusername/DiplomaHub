"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUp } from "lucide-react";
import { card, h2 } from "@/components/design/kit";
import { BroAvatar } from "@/components/shared/BroAvatar";
import { openBro } from "@/components/shared/bro/bro-visibility";
import { BRO_MAX_MESSAGE } from "@/lib/bro/limits";

const ASKS = ["What should I do first this week?", "Build me a set on my weakest topic", "Quiz me for my next test"];

/** Bro on the Pro desk: ask right here, and it opens with the answer on its way. */
export function ProBroCard({ chats }: { chats: { id: string; title: string }[] }) {
  const [text, setText] = useState("");
  const ask = (prompt: string) => {
    const p = prompt.trim();
    if (!p) return;
    setText("");
    openBro({ prompt: p, newChat: true });
  };
  return (
    <section className={`${card} p-lg flex flex-col gap-md`} aria-labelledby="hub-bro">
      <div className="flex items-center gap-sm">
        <BroAvatar size={40} />
        <h2 id="hub-bro" className={h2}>
          Ask Bro
        </h2>
      </div>
      <form
        className="flex items-center gap-sm rounded-lg border border-outline-variant bg-surface-container-low pl-md pr-xs py-xs focus-within:border-primary"
        onSubmit={(e) => {
          e.preventDefault();
          ask(text);
        }}
      >
        <input
          value={text}
          maxLength={BRO_MAX_MESSAGE}
          onChange={(e) => setText(e.target.value)}
          aria-label="Message Bro"
          placeholder="Anything about your studies"
          className="flex-1 min-w-0 bg-transparent outline-none py-1.5 text-body-md text-on-surface placeholder:text-on-surface-variant"
        />
        <button type="submit" disabled={!text.trim()} aria-label="Send" className="rounded-[50%] bg-primary text-on-primary p-sm disabled:opacity-40 cursor-pointer disabled:cursor-default">
          <ArrowUp size={16} aria-hidden="true" />
        </button>
      </form>
      <ul className="flex flex-wrap gap-xs">
        {ASKS.map((a) => (
          <li key={a}>
            <button type="button" onClick={() => ask(a)} className="rounded-full border border-outline-variant px-md py-1 text-label-lg text-on-surface hover:border-primary hover:text-primary cursor-pointer">
              {a}
            </button>
          </li>
        ))}
      </ul>
      {chats.length > 0 && (
        <ul className="mt-auto flex flex-col border-t border-outline-variant pt-sm" aria-label="Recent chats">
          {chats.map((c) => (
            <li key={c.id}>
              <Link href={`/bro?c=${c.id}`} className="block truncate py-1.5 text-body-md text-on-surface-variant hover:text-primary">
                {c.title}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
