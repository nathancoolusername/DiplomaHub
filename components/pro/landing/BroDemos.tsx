"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import { BroAvatar } from "@/components/shared/BroAvatar";
import { PenMark, PenScore } from "@/components/home/marked/pen";

// Two short, made-up exchanges with Bro on /pro that loop while they're in
// view: a test date turning into a week, and a question being solved with
// hints. Every step has its place from the start, so nothing on the page moves
// while they play. With reduced motion they're simply there (.demo in
// globals.css).

/** Plays its `Step`s on a loop of `seconds` while it's on screen, with a button to pause it. */
function Demo({ label, seconds, children }: { label: string; seconds: number; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [paused, setPaused] = useState(false);
  const [round, setRound] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const running = inView && !paused;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Played through: fade out, then start again. Off screen or paused, it holds where it is.
  const left = useRef(seconds * 1000);
  useEffect(() => {
    if (!running || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const started = performance.now();
    let next: ReturnType<typeof setTimeout> | undefined;
    let done = false;
    const end = setTimeout(() => {
      setLeaving(true);
      next = setTimeout(() => {
        done = true;
        setLeaving(false);
        setRound((n) => n + 1);
      }, 350);
    }, left.current);
    return () => {
      clearTimeout(end);
      clearTimeout(next);
      setLeaving(false);
      left.current = done ? seconds * 1000 : Math.max(0, left.current - (performance.now() - started));
    };
  }, [running, round, seconds]);

  return (
    <div ref={ref} className="relative rounded-xl bg-surface-container-lowest border border-outline-variant p-md md:p-lg" role="group" aria-label={label}>
      <div key={round} className={`demo flex flex-col gap-sm ${leaving ? "opacity-0 transition-opacity duration-300" : ""}`} data-wait={running ? undefined : ""}>
        {children}
      </div>
      <button
        type="button"
        onClick={() => setPaused((v) => !v)}
        className="motion-reduce:hidden mt-sm min-h-11 inline-flex items-center gap-xs text-label-md font-semibold text-on-surface-variant hover:text-on-surface cursor-pointer"
      >
        {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />} {paused ? "Play" : "Pause"}
      </button>
    </div>
  );
}

const at = (s: number) => ({ "--d": `${s}s` }) as CSSProperties;

function Step({ s, className = "", children }: { s: number; className?: string; children: ReactNode }) {
  return (
    <div className={`demo-step ${className}`} style={at(s)}>
      {children}
    </div>
  );
}

function Me({ s, children }: { s: number; children: ReactNode }) {
  return (
    <Step s={s} className="self-end max-w-[85%] rounded-lg px-md py-sm text-body-md bg-primary text-on-primary">
      {children}
    </Step>
  );
}

/** Bro types for a second, then answers. */
function Bro({ s, children }: { s: number; children: ReactNode }) {
  return (
    <div className="relative flex items-start gap-sm">
      <span className="demo-step shrink-0 mt-0.5" style={at(s - 1)}>
        <BroAvatar size={28} />
      </span>
      <span className="demo-dots absolute left-10 top-sm flex gap-1" style={at(s - 1)} aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="w-1.5 h-1.5 rounded-[50%] bg-on-surface-variant" />
        ))}
      </span>
      <Step s={s} className="flex flex-col gap-sm min-w-0 flex-1">
        {children}
      </Step>
    </div>
  );
}

const said = "self-start max-w-[92%] rounded-lg px-md py-sm text-body-md bg-surface-container text-on-surface";

/** "Test on Thursday" becomes a week with sessions in it. */
export function PlanDemo() {
  const days: { day: string; at?: number; title?: string; time?: string; test?: boolean }[] = [
    { day: "Mon" },
    { day: "Tue", at: 4.6, title: "Rates", time: "18:00" },
    { day: "Wed", at: 5.1, title: "Round 2", time: "18:00" },
    { day: "Thu", at: 3.9, title: "Test", test: true },
    { day: "Fri" },
  ];
  return (
    <Demo seconds={9.5} label="Example: DiplomaBro turns a test date into a week of study">
      <Me s={0.2}>Chem test Thursday, I keep losing marks on rates 😬</Me>
      <Bro s={2}>
        <p className={said}>It&apos;s the rate expressions, not the graphs. Start here:</p>
        <div className="rounded-lg border border-outline-variant bg-surface-container-low p-sm flex items-center gap-sm">
          <div className="flex-1 min-w-0">
            <p className="text-body-md font-semibold text-on-surface truncate">Rate expressions</p>
            <p className="text-label-md text-on-surface-variant">8 questions · 25 min</p>
          </div>
          <span className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-sm py-xs text-label-md font-semibold">
            <Play size={12} aria-hidden="true" /> Start
          </span>
        </div>
      </Bro>
      <Step s={3.4} className="pt-xs">
        <p className="text-label-md font-semibold text-on-surface-variant pb-xs">Your Hub this week</p>
        <ul className="grid grid-cols-5 gap-xs">
          {days.map((d) => (
            <li key={d.day} className="rounded-lg border border-outline-variant min-h-24 p-1 flex flex-col gap-1 min-w-0">
              <span className="text-label-sm text-on-surface-variant text-center">{d.day}</span>
              {d.at && (
                <Step
                  s={d.at}
                  className={`rounded-md px-1 py-1.5 flex-1 flex flex-col items-center justify-center text-center ${d.test ? "bg-error-container text-on-error-container" : "bg-primary text-on-primary"}`}
                >
                  <span className="text-label-sm font-semibold leading-tight">{d.title}</span>
                  {d.time && <span className="text-label-sm leading-tight">{d.time}</span>}
                </Step>
              )}
            </li>
          ))}
        </ul>
      </Step>
    </Demo>
  );
}

/** Bro on a practice question: a hint, the student's own step, marks earned. */
export function QuestionDemo() {
  return (
    <Demo seconds={10} label="Example: DiplomaBro helps with a practice question, hints first">
      <div className="rounded-lg border border-outline-variant bg-surface-container-low p-md flex flex-col gap-0.5">
        <p className="text-label-md font-semibold text-on-surface-variant">Maths AA · 6 marks</p>
        <p className="text-body-md text-on-surface">Find the stationary point of y = x·e⁻ˣ and show that it is a maximum.</p>
      </div>
      <Me s={0.6}>how do I even start?</Me>
      <Bro s={2.4}>
        <p className={said}>Stationary means dy/dx = 0. x times e⁻ˣ: which rule is that?</p>
      </Bro>
      <Me s={3.8}>product rule! e⁻ˣ − x·e⁻ˣ, so x = 1</Me>
      <Bro s={5.6}>
        <div className="flex items-center gap-md">
          <p className={said}>Yes. Now find y.</p>
          <span className="flex items-center gap-xs" aria-label="2 of 6 marks so far">
            <PenMark right size={26} />
            <PenScore className="text-[1.6rem]" delay={6000}>
              2/6
            </PenScore>
          </span>
        </div>
      </Bro>
    </Demo>
  );
}
