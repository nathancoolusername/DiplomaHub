import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { YoureIn } from "@/components/pro/YoureIn";

export const metadata: Metadata = { title: "You're in (demo)", robots: { index: false } };

// Dev-only: the page after joining Pro, without joining.
//   ?name=…     their name (name= for none)
//   ?paid=1     after the launch: they just paid
//   ?bro=1      no review to use (or MYP): Bro first
export default async function ProWelcomeDemo({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = await searchParams;
  return <YoureIn firstName={(p.name ?? "Maya") || null} freeUntil={p.paid ? null : "4 January"} draftFirst={!p.bro} />;
}
