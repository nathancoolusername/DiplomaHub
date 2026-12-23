"use client";

import "./oral.css";
import { useEffect, useRef, useState } from "react";
import { Play, RotateCcw, Square } from "lucide-react";
import { DiplomaBroMark } from "@/components/shared/bro/DiplomaBroIcon";
import { hand, PenMark, vars } from "@/components/home/marked/pen";
import exchange from "@/lib/oral/exchange.json";
import { quiet } from "./ui";

const LINES = exchange as { who: string; text: string; from: number; to: number }[];
const END = LINES[LINES.length - 1].to;

/** The examiner's pen under a few words, once they've come up. */
function Pen({ on, children }: { on: boolean; children: string }) {
  return <span className={`underline decoration-2 underline-offset-4 transition-colors duration-500 ${on ? "decoration-[#d93a2f]" : "decoration-transparent"}`}>{children}</span>;
}

/**
 * A look into the oral room: 45 seconds of a student and the examiner, to play, with the notes in red
 * at the end. For Home, Pro and /oral. The recording is made by scripts/oral/make-exchange.mts.
 */
export function RoomScene({ className = "" }: { className?: string }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"idle" | "on" | "done">("idle");
  const [at, setAt] = useState(0);
  useEffect(() => () => audio.current?.pause(), []);

  const toggle = () => {
    if (!audio.current) {
      const a = new Audio("/oral/exchange.m4a");
      a.ontimeupdate = () => setAt(a.currentTime);
      a.onended = () => setState("done");
      audio.current = a;
    }
    const a = audio.current;
    if (state === "on") {
      a.pause();
      return setState("idle");
    }
    a.currentTime = 0;
    setAt(0);
    setState("on");
    a.play().catch(() => setState("idle"));
  };

  // The line being said, or the one before it in a pause. Before playing: the examiner's first question.
  const n = state === "on" ? Math.max(0, LINES.findLastIndex((l) => at >= l.from)) : 1;
  const line = LINES[n];
  const examiner = line.who === "examiner";
  const speaking = state === "on" && examiner && at < line.to;
  const heard = (i: number) => state === "done" || (state === "on" && n >= i);
  const left = Math.max(0, Math.ceil(END - at));

  return (
    <figure className={`oral-table relative overflow-hidden flex flex-col items-center text-center px-lg pt-md ${className}`} aria-label="A mock oral, to listen to">
      <div className="self-stretch flex items-center justify-between text-label-md text-[#a7adbd]" aria-hidden="true">
        <span className="inline-flex items-center gap-xs">
          <span className={`w-2 h-2 rounded-[50%] bg-[#e2574c] ${state === "on" ? "oral-rec" : ""}`} /> Mock oral
        </span>
        <span className="tabular-nums text-body-lg font-semibold text-[#f3ead8]">{state === "on" ? `0:${String(left).padStart(2, "0")}` : "4:12"}</span>
      </div>
      <span className="pt-md">
        <DiplomaBroMark size={84} state={speaking ? "answering" : "idle"} />
      </span>
      <div className="w-full min-h-[11rem] pt-sm flex flex-col items-center justify-center">
        {state === "done" ? (
          <ul className={`oral-sheet oral-in max-w-[25rem] px-md py-sm flex flex-col gap-xs text-left ${hand} text-[1.25rem] leading-[1.2] !text-[#d93a2f]`}>
            <li className="flex gap-xs">
              <span className="shrink-0 w-[22px]">
                <PenMark right size={22} />
              </span>
              “Beggars”: you say what the word does, not just that it&apos;s there.
            </li>
            <li className="flex gap-xs">
              <span className="shrink-0 w-[22px] text-center text-[1.5rem] leading-none">?</span>
              Left out, yes. Now, which words in the leaflet turn that into a duty?
            </li>
          </ul>
        ) : (
          <>
            <p className="text-label-md font-semibold text-[#a7adbd]">{examiner ? "Examiner" : "Student"}</p>
            <p key={n} className={`pt-xs max-w-[27rem] text-body-lg text-balance ${examiner ? "font-medium" : "text-[#ffd9a0]"} ${state === "on" ? "oral-in" : ""}`} style={vars({ animationDuration: "300ms" })}>
              {line.text}
            </p>
          </>
        )}
      </div>
      <button type="button" className={`${quiet} mt-xs`} onClick={toggle}>
        {state === "on" ? <Square size={14} fill="currentColor" aria-hidden="true" /> : state === "done" ? <RotateCcw size={15} aria-hidden="true" /> : <Play size={15} fill="currentColor" aria-hidden="true" />}
        {state === "on" ? "Stop" : state === "done" ? "Hear it again" : "Hear 45 seconds of an oral"}
      </button>
      <p className="pt-sm text-label-sm text-[#a7adbd]">Our examiner&apos;s real questions. The student is a computer voice.</p>
      {/* Two texts on the table, running off its edge. */}
      <div className="w-full max-w-[30rem] mt-md grid grid-cols-2 gap-md h-[8.5rem] text-left" aria-hidden="true">
        <div className="oral-sheet p-md rotate-[-2deg] h-[11rem]">
          <p className="text-label-sm text-[#596177]">Wilfred Owen</p>
          <p className="oral-lines pt-xs text-[0.8rem]">
            Bent double, like old <Pen on={state === "idle" || heard(2)}>beggars</Pen> under sacks,{"\n"}Knock-kneed, coughing like hags, we cursed through sludge
          </p>
        </div>
        <div className="oral-sheet p-md rotate-[1.5deg] h-[11rem]">
          <p className="text-label-sm text-[#596177]">Recruitment leaflet</p>
          <p className="pt-xs text-[0.95rem] font-bold leading-snug">YOUR FRIENDS HAVE ANSWERED. WILL YOU?</p>
          <p className="oral-lines pt-xs text-[0.8rem]">
            Some are getting ready. <Pen on={heard(3)}>And there are the others.</Pen>
          </p>
        </div>
      </div>
    </figure>
  );
}
