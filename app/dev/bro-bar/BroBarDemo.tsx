"use client";

import { useState } from "react";
import { BroBar } from "@/components/shared/bro/BroBar";
import { BroVoice } from "@/components/shared/bro/BroVoice";
import { startVoice, useBroPlacement } from "@/components/shared/bro/bro-visibility";
import type { BroCard, HubItemSnapshot } from "@/lib/bro/cards";
import type { BroChatMessage } from "@/components/shared/bro/useBroChat";

export function BroBarDemo() {
  const [on, setOn] = useState(true);
  if (on) return <BroBar onClose={() => setOn(false)} />;
  return (
    <button type="button" className="m-xl rounded-full bg-primary text-on-primary px-lg py-sm font-semibold cursor-pointer" onClick={() => setOn(true)}>
      Open Bro
    </button>
  );
}

const REPLIES = [
  "Okay, integration by parts. Pick the bit that gets simpler when you differentiate it. Which one is that here?",
  "Yes, exactly. So u is x, and d v is e to the x. What's v?",
  "One sec, I'll build it. There's a short set on your screen, all on integration by parts.",
];

const at = (d: number) => new Date(Date.UTC(2027, 0, d, 16)).toISOString();
const LONG_CARD: BroCard = {
  type: "hub_changes",
  status: "proposed",
  sets: [],
  items: Array.from({ length: 12 }, (_, i) => {
    const before: HubItemSnapshot = { title: `Study session ${i + 1}`, kind: "study", start: at(i + 5), end: at(i + 5), allDay: false };
    return { id: `demo-${i}`, action: "update" as const, before, after: { ...before, start: at(i + 6), end: at(i + 6) } };
  }),
};

/** ?voice=long: a slow answer with a long card. ?voice=1: a real microphone and voice, with scripted answers. ?voice=consent, ?voice=low: those screens. */
export function BroVoiceDemo({ kind }: { kind: string }) {
  const [on, setOn] = useState(false);
  const [why, setWhy] = useState("");
  const [messages, setMessages] = useState<BroChatMessage[]>([]);
  const chat = {
    messages,
    setMessages,
    takeBack: () => false,
    say: async (text: string, onSentence: (s: string) => void, _call: string, _lang: string, _q?: unknown, onWork?: (doing: string) => void) => {
      const n = messages.filter((m) => m.role === "user").length;
      setMessages((m) => [...m, { role: "user", text }, { role: "bro", text: "", status: "Building your set…" }]);
      if (kind === "long") onWork?.("Checking your Hub…");
      await new Promise((r) => setTimeout(r, kind === "long" ? 3500 : 900));
      const reply = REPLIES[n % REPLIES.length];
      reply.match(/[^.?!]+[.?!]/g)!.forEach((s) => onSentence(s.trim()));
      const cards = kind === "long" ? [LONG_CARD] : n % 3 === 2 ? [{ type: "set" as const, setId: "x", title: "Integration by parts", subjectName: "Math AA", questionCount: 8, timed: false, topics: ["5.16 Integration by parts"] }] : undefined;
      setMessages((m) => [...m.slice(0, -1), { role: "bro", text: reply, id: n, cards } as BroChatMessage]);
    },
  };
  return (
    <div className="p-xl flex flex-col gap-md max-w-160">
      <h1 className="text-headline-md font-semibold">Question 4</h1>
      <p className="text-body-lg">Find the integral of x·eˣ, showing your working. The page behind stays in view while you talk.</p>
      <button type="button" className="self-start rounded-full bg-primary text-on-primary px-lg py-sm font-semibold cursor-pointer" onClick={() => setOn(true)}>
        Talk to Bro
      </button>
      {why && <p role="status">{why}</p>}
      {on && (
        <BroVoice
          chat={chat}
          question={{ attemptId: "x", questionId: "x", label: "Question 4" }}
          open={async (consent) => (kind === "consent" && !consent ? { consent: true } : { session: "dev", left: kind === "low" ? 45 : 2520, name: "Sam", base: "/api/dev/oral" })}
          onClose={(w = "") => {
            setOn(false);
            setWhy(w);
          }}
        />
      )}
    </div>
  );
}

/** ?voice=host: a call started the real way (VoiceHost), to see what's left on screen when it ends. */
export function BroHostDemo() {
  const { voice, open, request } = useBroPlacement();
  return (
    <div className="p-xl flex flex-col gap-md">
      <button type="button" className="self-start rounded-full bg-primary text-on-primary px-lg py-sm font-semibold cursor-pointer" onClick={() => startVoice({ conversationId: null, messages: [], review: null, n: 0 }, null, false)}>
        Talk to Bro
      </button>
      <p role="status">{voice ? "call" : "no call"} · {open ? `chat open: ${request?.resume?.notice || "no note"}` : "chat closed"}</p>
    </div>
  );
}
