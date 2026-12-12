"use client";

import { BroTasteCard } from "@/components/practice/player/BroTasteCard";

/** The taste card's three states (client: it takes a click handler). */
export function TasteDemo() {
  return (
    <>
      <BroTasteCard type="short" answered={false} onAsk={() => {}} />
      <BroTasteCard type="short" answered onAsk={() => {}} />
      <BroTasteCard type="mcq" answered onAsk={() => {}} />
    </>
  );
}
