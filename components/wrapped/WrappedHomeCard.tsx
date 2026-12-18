"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Sparkles } from "lucide-react";
import { WRAPPED_ON, wrappedYear } from "@/lib/wrapped";

const noop = () => () => {};

/** Home: from 1 December to 15 January, the year's Wrapped is waiting. Worked out in the browser (the student's date). */
export function WrappedHomeCard() {
  const when = useSyncExternalStore(noop, () => new Date().getMonth() * 100 + new Date().getDate(), () => null);
  if (!WRAPPED_ON || when === null || !(when >= 1101 || when <= 15)) return null;
  const y = wrappedYear();
  return (
    <Link
      href={`/wrapped?year=${y}`}
      className="rise group relative overflow-hidden flex items-center gap-md rounded-2xl bg-[#1a1446] text-white px-lg py-md hover:ring-2 hover:ring-[#c6ff3d]"
    >
      <span className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-[#6d4bff] opacity-50 blur-2xl" aria-hidden="true" />
      <span className="relative w-11 h-11 shrink-0 rounded-2xl bg-[#c6ff3d] text-[#1a1446] flex items-center justify-center" aria-hidden="true">
        <Sparkles size={20} />
      </span>
      <span className="relative flex-1 min-w-0">
        <span className="block font-serif font-black text-headline-md">Your {y} Wrapped is here</span>
        <span className="block text-body-md opacity-85">Your year in practice and games: marks won back, study personality, squad. Made for your story.</span>
      </span>
      <span className="relative shrink-0 rounded-full bg-white text-[#1a1446] px-md py-sm text-label-lg font-semibold">Open</span>
    </Link>
  );
}
