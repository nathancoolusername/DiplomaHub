"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import Link from "next/link";
import { Play } from "lucide-react";
import type { Demo as DemoData } from "@/lib/marketing/question-demos";
import { Demo } from "./Demo";
import { GuidedPlayer } from "./GuidedPlayer";

const SEEN = "dh-question-demo-seen";

/** The demo first, then the real questions. Someone who has seen it (or follows a desk note back to a question) starts on the questions. */
export function Tour({ demo, ...player }: { demo: DemoData | null } & ComponentProps<typeof GuidedPlayer>) {
  const [watching, setWatching] = useState(!!demo);
  const top = useRef<HTMLDivElement>(null);
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    let seen = false;
    try {
      seen = localStorage.getItem(SEEN) === "1";
    } catch {
      // Storage blocked: they see the demo.
    }
    if (seen || window.location.hash.startsWith("#q-")) setWatching(false);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */
  const start = () => {
    setWatching(false);
    try {
      localStorage.setItem(SEEN, "1");
    } catch {
      // Only means the demo plays again next time.
    }
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  return (
    <div ref={top} className="scroll-mt-20 flex flex-col gap-md">
      {demo && watching ? (
        <>
          <Demo demo={demo} onDone={start} />
          <p className="text-label-sm text-on-surface-variant">
            Bro marking photos and planning your week are part of{" "}
            <Link href="/pro?ref=demo" prefetch={false} className="font-semibold text-primary hover:underline">
              DiplomaPro
            </Link>
            . The questions are free.
          </p>
        </>
      ) : (
        <>
          <GuidedPlayer {...player} />
          {demo && (
            <button type="button" onClick={() => setWatching(true)} className="self-start inline-flex items-center gap-xs text-label-lg font-semibold text-on-surface-variant hover:text-primary cursor-pointer">
              <Play size={14} aria-hidden="true" /> Watch the demo
            </button>
          )}
        </>
      )}
    </div>
  );
}
