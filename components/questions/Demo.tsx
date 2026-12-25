"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Camera, CheckCheck, Lightbulb, Pause, Play, RotateCcw } from "lucide-react";
import { card, lift, press, pressQuiet, sm } from "@/components/design/kit";
import { hand, PenMark, PenScore } from "@/components/home/marked/pen";
import { partHeading } from "@/components/practice/player/question-format";
import { BroAvatar } from "@/components/shared/BroAvatar";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import type { Demo as DemoData } from "@/lib/marketing/question-demos";
import { useArrows } from "./useArrows";
import "./demo.css";

// One question from start to finish, played for the visitor: a hint, working
// on paper, the photo, the red pen, a note on the desk, the next set in their
// week. It runs by itself and stops twice for a tap (and carries on alone if
// nobody taps). Built from "beats": the picture is worked out from which beat
// it's on, so it can pause, jump and replay.

type Kind = "question" | "press" | "hint" | "write" | "snap" | "tapMark" | "mark" | "fix" | "note" | "tapNext" | "plan" | "end";
type Beat = { kind: Kind; ms: number; say: string; /** Which line of working. */ n?: number };

const CHAPTERS: { label: string; from: Kind }[] = [
  { label: "Hint", from: "question" },
  { label: "Photo", from: "write" },
  { label: "Marked", from: "tapMark" },
  { label: "Note", from: "note" },
  { label: "Next set", from: "tapNext" },
];
/** Where Back and Next stop. */
const STOPS: Kind[] = ["question", "hint", "write", "snap", "mark", "fix", "note", "plan", "end"];
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri"];

function script(lines: number, fix: string): Beat[] {
  const each = (kind: Kind, ms: number, say: string): Beat[] => Array.from({ length: lines }, (_, n) => ({ kind, ms, say, n }));
  return [
    { kind: "question", ms: 2800, say: "Sit back. I'll do one with you." },
    { kind: "press", ms: 1000, say: "Stuck? Ask me for a hint." },
    { kind: "hint", ms: 5500, say: "You get a way in, not the answer." },
    ...each("write", 1150, "Work it out on paper, like in the exam."),
    { kind: "snap", ms: 2000, say: "Take a photo." },
    { kind: "tapMark", ms: 8000, say: "Ready? Tap to see it marked." },
    ...each("mark", 1000, "Line by line, like an examiner."),
    { kind: "fix", ms: 6000, say: fix },
    { kind: "note", ms: 3800, say: "I'll stick a note, so it doesn't happen twice." },
    { kind: "tapNext", ms: 8000, say: "So what happens now?" },
    { kind: "plan", ms: 4500, say: "A short set on it goes in before your test." },
    { kind: "end", ms: 0, say: "That's it. Your turn." },
  ];
}

/** Handwriting: ^{…} raised, _{…} lowered. */
function ink(text: string): ReactNode[] {
  return text.split(/([\^_]\{[^}]*\})/).map((s, i) => (s.startsWith("^{") ? <sup key={i}>{s.slice(2, -1)}</sup> : s.startsWith("_{") ? <sub key={i}>{s.slice(2, -1)}</sub> : s));
}

export function Demo({ demo, onDone }: { demo: DemoData; /** To the real questions. */ onDone: () => void }) {
  const { question: q, lines } = demo;
  const beats = useMemo(() => script(lines.length, demo.fix), [lines.length, demo.fix]);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const box = useRef<HTMLElement>(null);
  /** They've used the controls, so scrolling into view no longer starts it. */
  const touched = useRef(false);
  const beat = beats[i];
  const first = (k: Kind) => beats.findIndex((b) => b.kind === k);
  const past = (k: Kind) => i >= first(k);
  /** How many lines are written or marked so far. */
  const count = (k: "write" | "mark") => (past(k) ? (beat.kind === k ? beat.n! + 1 : lines.length) : 0);

  // It starts when it's on screen and waits when it isn't. Not by itself for people who asked for less motion.
  useEffect(() => {
    const el = box.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver(([e]) => !touched.current && setPlaying(e.isIntersecting), { threshold: 0.25 });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  useEffect(() => {
    if (!playing || !beat.ms) return;
    const t = setTimeout(() => setI((x) => Math.min(x + 1, beats.length - 1)), beat.ms);
    return () => clearTimeout(t);
  }, [playing, beat, beats.length]);

  const jump = (to: number) => {
    setI(to);
    if (!touched.current) return;
    setPlaying(true);
  };
  const tap = () => {
    show();
    setPlaying(true);
    setI(i + 1);
  };
  const end = beat.kind === "end";
  const stop = STOPS.reduce((c, k, n) => (past(k) ? n : c), 0);
  /** On a short screen the arrows cover the end of the paper: bring the whole demo up once they're using it. */
  const show = () => {
    const at = box.current?.getBoundingClientRect();
    if (at && at.top > 100 && at.bottom > window.innerHeight - 64) {
      box.current?.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  };
  /** Back or Next: plays on from there, or shows the finished step while it's paused. */
  const step = (by: 1 | -1) => {
    if (end && by > 0) return onDone();
    const to = STOPS[stop + by];
    show();
    if (to) setI(playing ? first(to) : beats.findLastIndex((b) => b.kind === to));
  };
  useArrows(box, () => step(-1), () => step(1));
  const written = count("write");
  const marked = count("mark");
  const got = lines.slice(0, marked).filter((l) => l.got).length;
  const shot = past("snap");
  const plan = past("plan");
  const chapter = CHAPTERS.reduce((c, x, n) => (past(x.from) ? n : c), 0);

  return (
    <section ref={box} aria-label="How it works, on one question" className={`${card} ${lift} relative min-w-0 scroll-mt-16`}>
      <div className="rounded-t-xl border-b border-outline-variant bg-surface-container-low flex items-center gap-sm md:gap-md px-sm md:px-md py-sm min-h-24 md:min-h-20">
        <BroAvatar size={36} state="notification" />
        <p key={beat.say} aria-live="polite" className="dm-rise flex-1 min-w-0 text-body-md md:text-body-lg font-medium text-on-surface">
          {beat.say}
        </p>
        {!end && (
          <button
            type="button"
            onClick={() => {
              touched.current = true;
              setPlaying(!playing);
            }}
            aria-label={playing ? "Pause" : "Play"}
            className="shrink-0 p-2 rounded-full text-on-surface-variant hover:text-primary cursor-pointer"
          >
            {playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
          </button>
        )}
      </div>

      <div className="px-md md:px-xl py-lg grid gap-lg md:grid-cols-[1fr_1.15fr] md:gap-xl items-start">
        {/* The question, and Bro's hint under it. */}
        <div className="min-w-0 flex flex-col gap-md">
          <div className="flex items-start justify-between gap-md">
            <p className="text-label-md text-on-surface-variant">
              {q.topic} · {q.question.totalMarks} mark{q.question.totalMarks === 1 ? "" : "s"}
            </p>
            {!end && (
              <button type="button" onClick={onDone} className="shrink-0 -my-2 py-2 text-label-lg font-semibold text-primary hover:underline cursor-pointer">
                Skip
              </button>
            )}
          </div>
          <div className="flex flex-col gap-sm text-body-md md:text-body-lg text-on-surface">
            {q.question.stemMd && <MathMarkdown>{q.question.stemMd}</MathMarkdown>}
            {q.question.parts.map((p) => (
              <div key={p.label} className="flex gap-sm">
                {q.question.parts.length > 1 && partHeading(p.label) && <span className="font-semibold">{partHeading(p.label)}</span>}
                <div className="min-w-0 flex-1 overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
                  <MathMarkdown>{p.textMd}</MathMarkdown>
                </div>
              </div>
            ))}
          </div>
          {/* Phones: the hint gives its place to the working, so everything stays on one screen. */}
          <div className={`flex-col gap-sm ${past("write") ? "hidden md:flex" : "flex"}`}>
            <span key={beat.kind === "press" ? "p" : "q"} className={`self-start ${pressQuiet} ${sm} ${beat.kind === "press" ? "gd-press" : ""}`} aria-hidden="true">
              <Lightbulb size={16} /> Hint
            </span>
            {past("hint") && (
              <div className="dm-rise rounded-xl rounded-tl-sm border border-primary/30 bg-surface-container-low px-md py-sm text-body-md text-on-surface">
                <MathMarkdown>{demo.hint}</MathMarkdown>
              </div>
            )}
          </div>
        </div>

        {/* The page of working, then the week it leads to. Both keep their place, so nothing jumps. */}
        <div className={`min-w-0 grid ${past("write") ? "" : "hidden md:grid"}`}>
          <div className={`[grid-area:1/1] relative transition-opacity duration-500 ${past("write") && !plan ? "" : "invisible opacity-0"}`} aria-hidden={plan || undefined}>
            <div className="relative m-1.5 mb-[4.75rem]">
              <div className="gd-paper rounded-sm px-sm sm:px-md pt-3 pb-5" data-shot={shot || undefined}>
                <ol className={`${hand} text-[1.3rem] sm:text-[1.55rem] leading-none`}>
                  {lines.map((l, n) => {
                    const on = n < marked;
                    return (
                      <li key={n} className="gd-line flex items-end justify-between gap-sm pb-1">
                        <span className={`gd-ink min-w-0 truncate py-1 -my-1 ${on && !l.got ? "underline decoration-wavy decoration-[#d1332e] decoration-[1.5px] underline-offset-4" : ""}`} data-on={n < written || undefined} style={beat.kind === "write" ? undefined : { transitionDuration: "150ms" }}>
                          {ink(l.text)}
                        </span>
                        <span className="shrink-0 flex items-end gap-1 text-[#d1332e] [--color-pen:#d1332e]">
                          {on && (
                            <>
                              {l.code !== "✓" && <span className="dm-pop text-[1.15rem]">{l.got ? l.code : `${l.code.slice(0, 1)}0`}</span>}
                              <PenMark right={l.got} size={24} />
                            </>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </div>
              {beat.kind === "snap" && (
                <span aria-hidden="true">
                  <span className="gd-corner -top-1 -left-1 border-r-0! border-b-0!" />
                  <span className="gd-corner -top-1 -right-1 border-l-0! border-b-0!" />
                  <span className="gd-corner -bottom-1 -left-1 border-r-0! border-t-0!" />
                  <span className="gd-corner -bottom-1 -right-1 border-l-0! border-t-0!" />
                  <span className="gd-flash absolute inset-0 rounded-sm bg-white" style={{ animationDelay: "800ms" }} />
                </span>
              )}
              {(beat.kind === "snap" || beat.kind === "tapMark" || beat.kind === "tapNext") && (
                <div className="absolute inset-0 flex items-center justify-center">
                  {beat.kind === "snap" ? (
                    <span className="dm-rise inline-flex items-center gap-xs rounded-full bg-primary px-md py-1.5 text-label-lg font-semibold text-on-primary" style={{ animationDelay: "1000ms" }}>
                      <Camera size={16} aria-hidden="true" /> Photo added
                    </span>
                  ) : (
                    <button type="button" onClick={tap} className={`gd-tap ${press} px-xl py-3 text-body-lg cursor-pointer`}>
                      {beat.kind === "tapMark" && <CheckCheck size={18} aria-hidden="true" />}
                      {beat.kind === "tapMark" ? "Mark it" : "Show me"}
                    </button>
                  )}
                </div>
              )}
              {past("fix") && (
                <PenScore key="score" className="absolute -top-7 -right-1 rounded-full bg-[#fdfcf6] border-2 border-[#d1332e] text-[#d1332e]! px-2 py-1.5 text-[1.5rem]">
                  {got}/{lines.length}
                </PenScore>
              )}
              {past("note") && (
                <div className={`gd-note absolute right-1 -bottom-[4.75rem] w-40 rounded-sm px-sm pt-sm pb-md shadow-[0_12px_22px_-10px_rgb(0_0_0/0.5)] ${hand} text-[1.25rem] leading-tight`} style={{ background: "linear-gradient(to bottom, #f4dc6a80 0, transparent 1.2rem), #fff1a8", color: "#26232e" }}>
                  {demo.note}
                </div>
              )}
            </div>
          </div>

          {plan && (
            <div className="[grid-area:1/1] dm-rise self-start flex flex-col gap-md">
              <p className="inline-flex items-center gap-xs text-label-lg font-semibold text-on-surface">
                <CalendarDays size={16} aria-hidden="true" /> Your week
              </p>
              <ol className="border-t border-outline-variant">
                {WEEK.map((d) => (
                  <li key={d} className={`${d === "Mon" || d === "Tue" ? "hidden md:flex" : "flex"} min-h-12 border-b border-outline-variant items-center gap-md py-1`}>
                    <span className="w-9 text-label-md text-on-surface-variant">{d}</span>
                    {d === "Wed" && (
                      <span className="gd-drop min-w-0 flex-1 truncate rounded-lg bg-primary px-sm py-1.5 text-label-lg font-semibold text-on-primary">
                        15 min · {q.topic}
                      </span>
                    )}
                    {d === "Fri" && <span className="min-w-0 flex-1 truncate rounded-lg border border-pen/60 px-sm py-1.5 text-label-lg font-semibold text-pen">{q.subjectLabel} test</span>}
                  </li>
                ))}
              </ol>
              {end && (
                <div className="dm-rise flex flex-wrap items-center gap-sm">
                  <button type="button" onClick={() => jump(0)} className="inline-flex items-center gap-xs py-1.5 text-label-lg font-semibold text-on-surface-variant hover:text-primary cursor-pointer">
                    <RotateCcw size={14} aria-hidden="true" /> Again
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <footer className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] lg:static z-20 rounded-b-xl bg-surface-container-lowest border-t border-outline-variant px-sm md:px-md py-sm flex items-center gap-sm md:gap-md">
        <button type="button" onClick={() => step(-1)} disabled={stop === 0} aria-label="Back" className={`${pressQuiet} ${sm} shrink-0 disabled:opacity-40 cursor-pointer`}>
          <ArrowLeft size={16} aria-hidden="true" />
        </button>
        <ol className="flex-1 min-w-0 flex gap-xs">
          {CHAPTERS.map((c, n) => (
            <li key={c.label} className="flex-1 min-w-0">
              <button
                type="button"
                onClick={() => {
                  touched.current = true;
                  jump(first(c.from));
                }}
                aria-label={c.label}
                aria-current={n === chapter ? "step" : undefined}
                className="w-full py-3 sm:py-1 flex flex-col gap-1 text-left cursor-pointer group"
              >
                <span className={`h-1 rounded-full transition-colors duration-500 ${n < chapter || end ? "bg-primary" : n === chapter ? "bg-primary/55" : "bg-surface-container-high"}`} aria-hidden="true" />
                <span className={`hidden sm:block truncate text-label-md ${n === chapter ? "font-semibold text-on-surface" : "text-on-surface-variant group-hover:text-on-surface"}`}>{c.label}</span>
              </button>
            </li>
          ))}
        </ol>
        <button type="button" onClick={() => step(1)} className={`${end ? `${press} gd-tap` : pressQuiet} ${sm} shrink-0 cursor-pointer`}>
          {end ? "My turn" : "Next"} <ArrowRight size={16} aria-hidden="true" />
        </button>
      </footer>
    </section>
  );
}
