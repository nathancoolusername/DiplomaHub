import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BroBarDemo, BroHostDemo, BroVoiceDemo } from "./BroBarDemo";

export const metadata: Metadata = { title: "Bro bar (dev)", robots: { index: false } };

// Dev-only: the Bro bar, open, with no account (its requests come back "sign in").
export default async function BroBarDevPage({ searchParams }: { searchParams: Promise<{ voice?: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { voice } = await searchParams;
  if (voice === "host") return <BroHostDemo />;
  return voice ? <BroVoiceDemo kind={voice} /> : <BroBarDemo />;
}
