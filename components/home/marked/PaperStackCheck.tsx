"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, RotateCcw } from "lucide-react";
import type { CheckQuestion, CheckSubject } from "@/components/home/system/QuickCheck";
import { tickedMarks } from "@/lib/practice/marking";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { MarkPointList } from "@/components/practice/MarkPointList";
import { partHeading } from "@/components/practice/player/question-format";
import { DiplomaBroMark } from "@/components/shared/bro/DiplomaBroIcon";
import { PenMark, PenScore, hand, vars } from "./pen";

// The homepage hero's "try it": three real bank questions per subject on a
// sheet of exam paper, marked in the margin in red pen. Subject tabs sit on
// the stack like index dividers; switching brings that subject's sheet to the
// front. The stack floats and tilts towards the mouse (not while typing).
// No account, nothing saved.

type Ticks = Record<string, number[]>;
const isMcq = (q: CheckQuestion) => q.question.type === "mcq" && !!q.question.options?.length && !!q.markscheme.correctOption;
const earnedFor = (q: CheckQuestion, t: Ticks, pick: string | null) =>
  isMcq(q) ? (pick === q.markscheme.correctOption ? q.question.totalMarks : 0) : tickedMarks(q.markscheme, t);

/** `tabs` names what the tabs are, for screen readers: subjects on the homepage, topics on /questions pages. */
export function PaperStackCheck({ subjects, tabs = "Subject" }: { subjects: CheckSubject[]; tabs?: string }) {
  const [id, setId] = useState(subjects[0]?.id);
  const [tilt, setTilt] = useState({ x: 0, y: 0, on: false });
  const [typing, setTyping] = useState(false);
  // Every subject opened so far stays mounted (so each keeps its place); only the
  // front one shows, plus the one shuffling to the back after a switch.
  const [visited, setVisited] = useState<string[]>(() => (subjects[0] ? [subjects[0].id] : []));
  const [leaving, setLeaving] = useState<string | null>(null);
  const [switched, setSwitched] = useState(false);
  const current = subjects.find((s) => s.id === id) ?? subjects[0];
  if (!current) return null;
  const pick = (next: string) => {
    if (next === current.id) return;
    setLeaving(current.id);
    setSwitched(true);
    setVisited((v) => (v.includes(next) ? v : [...v, next]));
    setId(next);
  };

  return (
    <div className="dm-rise w-full min-w-0" style={vars({ "--d": "250ms" })}>
      {/* Index tabs: one per subject. */}
      <div role="tablist" aria-label={tabs} className="flex gap-1 overflow-x-auto px-sm -mb-px relative z-10 [scrollbar-width:none] [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)]">
        {subjects.map((s) => {
          const on = s.id === current.id;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => pick(s.id)}
              className={`dm-motion shrink-0 rounded-t-lg border border-b-0 px-sm pt-1.5 pb-1 text-label-md transition-colors ${
                on
                  ? "bg-surface-container-lowest border-outline-variant text-on-surface font-semibold"
                  : "bg-surface-container-low border-transparent text-on-surface-variant hover:text-on-surface translate-y-0.5"
              }`}
            >
              {s.label}
            </button>
          );
        })}
      </div>

      <div style={{ perspective: "1400px" }}>
        <div className="dm-float">
          <div
            className="dm-motion relative transition-transform duration-300 ease-out"
            style={{ transformStyle: "preserve-3d", transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
            onPointerMove={(e) => {
              if (e.pointerType !== "mouse" || typing) return;
              const r = e.currentTarget.getBoundingClientRect();
              const px = (e.clientX - r.left) / r.width - 0.5;
              const py = (e.clientY - r.top) / r.height - 0.5;
              setTilt({ x: -py * 5, y: px * 7, on: true });
            }}
            onPointerLeave={() => setTilt({ x: 0, y: 0, on: false })}
            onFocusCapture={(e) => {
              if (e.target instanceof HTMLTextAreaElement) {
                setTyping(true);
                setTilt({ x: 0, y: 0, on: false });
              }
            }}
            onBlurCapture={(e) => e.target instanceof HTMLTextAreaElement && setTyping(false)}
          >
            {/* Two sheets underneath, further back in 3D. */}
            <div
              className="absolute inset-0 rounded-xl border border-outline-variant bg-surface-container-lowest"
              style={{ transform: "translate3d(14px, 14px, -60px) rotate(2deg)" }}
              aria-hidden="true"
            />
            <div
              className="absolute inset-0 rounded-xl border border-outline-variant bg-surface-container-lowest"
              style={{ transform: "translate3d(7px, 7px, -30px) rotate(1deg)" }}
              aria-hidden="true"
            />
            {/* The shuffle: the old sheet slides out and tucks in behind (translateZ keeps
                it above, then below, the new one) while the new sheet comes up from the back. */}
            {visited.map((sid) => {
              const subject = subjects.find((x) => x.id === sid);
              if (!subject) return null;
              const front = sid === current.id;
              const out = !front && sid === leaving;
              return (
                <div
                  key={sid}
                  className={front ? `relative ${switched ? "dm-sheet-in" : ""}` : out ? "dm-sheet-out absolute inset-x-0 top-0 pointer-events-none" : "hidden"}
                  aria-hidden={front ? undefined : true}
                  onAnimationEnd={(e) => out && e.target === e.currentTarget && setLeaving(null)}
                  style={{
                    filter: tilt.on && front ? "drop-shadow(0 24px 30px rgb(12 18 34 / 0.12))" : "drop-shadow(0 16px 24px rgb(12 18 34 / 0.07))",
                    transition: "filter 300ms",
                  }}
                >
                  <Sheet questions={subject.questions} />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/** One subject's sheet: its questions one at a time, then where the marks went. */
function Sheet({ questions }: { questions: CheckQuestion[] }) {
  const [i, setI] = useState(0);
  const [marking, setMarking] = useState(false);
  const [ticks, setTicks] = useState<Ticks[]>(() => questions.map(() => ({})));
  const [picks, setPicks] = useState<(string | null)[]>(() => questions.map(() => null));
  const [done, setDone] = useState(false);

  const restart = () => {
    setI(0);
    setMarking(false);
    setTicks(questions.map(() => ({})));
    setPicks(questions.map(() => null));
    setDone(false);
  };

  // The Bro line: a hint before answering; once marked, Bro marks a written answer,
  // or explains why a multiple-choice pick was right or wrong.
  type Bro = "hint" | "mark" | "why-right" | "why-wrong";
  const BRO: Record<Bro, { line: string; cta: string }> = {
    hint: { line: "Stuck? Bro gives you a hint first, not the answer.", cta: "Ask Bro →" },
    mark: { line: "Not sure what you earned? Bro can mark your answer for you.", cta: "Ask Bro to mark it →" },
    "why-right": { line: "Bro can explain why that's the right answer.", cta: "Ask Bro why →" },
    "why-wrong": { line: "Bro can explain why your answer was wrong.", cta: "Ask Bro why →" },
  };
  const shell = (margin: ReactNode, body: ReactNode, bro: Bro) => (
    <div data-snow-cap="4" className="relative rounded-xl border border-outline-variant bg-surface-container-lowest overflow-hidden">
      <span className="absolute top-0 bottom-0 left-11 sm:left-12 w-px bg-margin" aria-hidden="true" />
      <div className="absolute left-0 top-lg w-11 sm:w-12 flex flex-col items-center gap-0.5" aria-live="polite">
        {margin}
      </div>
      <div className="pl-14 sm:pl-16 pr-md sm:pr-lg">{body}</div>
      <div className="flex items-center gap-sm pl-14 sm:pl-16 pr-md sm:pr-lg py-sm border-t border-outline-variant">
        <DiplomaBroMark size={22} />
                <p key={bro} className="dm-rise flex-1 text-label-md text-on-surface-variant">
          {BRO[bro].line}
        </p>
        <Link href="/signup" className="shrink-0 whitespace-nowrap text-label-md font-semibold text-primary hover:underline">
          {BRO[bro].cta}
        </Link>
      </div>
    </div>
  );

  if (done) {
    const rows = questions.map((q, j) => {
      const earned = earnedFor(q, ticks[j], picks[j]);
      return { q, earned, lost: q.question.totalMarks - earned };
    });
    const total = rows.reduce((s, r) => s + r.q.question.totalMarks, 0);
    const got = rows.reduce((s, r) => s + r.earned, 0);
    return shell(
      <>
        <PenMark right={got === total} />
        <PenScore className="text-[1.35rem]">
          {got}/{total}
        </PenScore>
      </>,
      <div className="py-lg flex flex-col gap-md">
        <p className="text-label-md text-on-surface-variant">Where your marks went</p>
        <p className="text-headline-md font-semibold tracking-[-0.02em] text-on-surface">
          {got === total ? "Full marks. Annoyingly good." : `You'd lose ${total - got} of ${total} marks.`}
        </p>
        <ul className="flex flex-col">
          {rows.map((r) => (
            <li key={r.q.question.id} className="flex items-center justify-between gap-sm py-xs border-t border-outline-variant text-body-md">
              <span className="text-on-surface truncate">{r.q.topic}</span>
              <span className={`${hand} text-[1.25rem] leading-none text-pen shrink-0`}>
                {r.earned}/{r.q.question.totalMarks}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center gap-md">
          <Link href="/signup" className="rounded-lg bg-primary text-on-primary px-md py-sm text-body-md font-semibold shadow-[0_2px_0_rgb(0_0_0/0.25)] active:translate-y-px">
            Practise these topics, free
          </Link>
          <button type="button" onClick={restart} className="ml-auto inline-flex items-center gap-xs text-label-md font-semibold text-on-surface-variant hover:text-primary">
            <RotateCcw size={14} aria-hidden="true" /> Again
          </button>
        </div>
      </div>,
      "mark",
    );
  }

  const q = questions[i];
  const t = ticks[i];
  const mcq = isMcq(q);
  const pick = picks[i];
  const earned = earnedFor(q, t, pick);
  const toggle = (label: string, n: number) =>
    setTicks((all) =>
      all.map((x, j) => {
        if (j !== i) return x;
        const cur = x[label] ?? [];
        return { ...x, [label]: cur.includes(n) ? cur.filter((y) => y !== n) : [...cur, n] };
      }),
    );
  const next = () => {
    if (i + 1 < questions.length) {
      setI(i + 1);
      setMarking(false);
    } else setDone(true);
  };

  return shell(
    marking ? (
      <>
        <PenMark key={`m-${i}-${earned > 0}`} right={earned > 0} />
        <PenScore key={`s-${i}-${earned}`} className="text-[1.35rem]">
          {earned}/{q.question.totalMarks}
        </PenScore>
      </>
    ) : (
      <span className="text-label-md text-on-surface-variant tabular-nums">{i + 1}</span>
    ),
    <div key={i} className="dm-rise py-lg flex flex-col gap-md">
      <div className="flex items-center justify-between gap-sm text-label-md text-on-surface-variant">
        <span className="truncate">
          {q.subjectLabel} · {q.topic} · [{q.question.totalMarks} mark{q.question.totalMarks === 1 ? "" : "s"}]
        </span>
        <span className="flex items-center gap-1 shrink-0" aria-label={`Question ${i + 1} of ${questions.length}`}>
          {questions.map((_, j) => (
            <span key={j} className={`h-1.5 w-4 rounded-full ${j < i || (j === i && marking) ? "bg-primary" : j === i ? "bg-primary/40" : "bg-surface-container-high"}`} />
          ))}
        </span>
      </div>

      <div className="text-body-md text-on-surface leading-relaxed">
        <MathMarkdown>{q.question.stemMd}</MathMarkdown>
      </div>

      {mcq ? (
        <>
          {q.question.parts.map((part) => (
            <div key={part.label} className="text-body-md text-on-surface [&_p]:inline">
              <MathMarkdown>{part.textMd}</MathMarkdown>
            </div>
          ))}
          <ul className="grid sm:grid-cols-2 gap-xs" role="radiogroup" aria-label="Options">
            {q.question.options!.map((o) => {
              const right = q.markscheme.correctOption;
              const state = pick === null ? "open" : o.key === right ? "right" : o.key === pick ? "wrong" : "other";
              return (
                <li key={o.key}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={pick === o.key}
                    disabled={pick !== null}
                    onClick={() => {
                      setPicks((all) => all.map((x, j) => (j === i ? o.key : x)));
                      setMarking(true);
                    }}
                    className={`dm-motion w-full flex items-center gap-sm rounded-lg border px-sm py-xs text-left text-body-md transition-[background-color,border-color,color,opacity,transform] duration-300 ${
                      state === "right"
                        ? "border-primary bg-primary text-on-primary"
                        : state === "wrong"
                          ? "border-pen text-pen"
                          : state === "other"
                            ? "border-outline-variant text-on-surface-variant opacity-40"
                            : "border-outline-variant text-on-surface shadow-[0_1px_0_var(--color-outline-variant)] hover:border-primary hover:-translate-y-px active:translate-y-px"
                    }`}
                  >
                    <span className={`w-5 shrink-0 text-label-md ${state === "right" ? "text-on-primary/70" : "text-on-surface-variant"}`}>{o.key}</span>
                    <span className="flex-1 min-w-0">
                      <MathMarkdown>{o.textMd}</MathMarkdown>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <ol className="flex flex-col gap-md">
          {q.question.parts.map((part) => {
            const ms = q.markscheme.parts.find((p) => p.label === part.label);
            return (
              <li key={part.label} className="flex flex-col gap-xs">
                <div className="flex items-start gap-sm text-body-md text-on-surface">
                  <span className="font-semibold">{partHeading(part.label)}</span>
                  <div className="flex-1 min-w-0">
                    <MathMarkdown>{part.textMd}</MathMarkdown>
                  </div>
                  <span className="text-on-surface-variant tabular-nums">[{part.marks}]</span>
                </div>
                {!marking ? (
                  <textarea
                    rows={2}
                    placeholder="Your working (or use paper)"
                    aria-label={`Answer ${partHeading(part.label)}`}
                    className="w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-sm py-xs text-body-md text-on-surface placeholder:text-on-surface-variant resize-y focus:border-primary outline-none"
                  />
                ) : (
                  ms && (
                    <div className="rounded-lg border border-outline-variant p-xs">
                      <MarkPointList part={ms} ticked={t[part.label] ?? []} onToggle={(n) => toggle(part.label, n)} />
                    </div>
                  )
                )}
              </li>
            );
          })}
        </ol>
      )}

      <div className="flex flex-wrap items-center justify-between gap-sm min-h-9">
        {!marking ? (
          mcq ? (
            <p className="text-body-md text-on-surface-variant">Pick one. It&apos;s marked the moment you answer.</p>
          ) : (
            <button
              type="button"
              onClick={() => setMarking(true)}
              className="rounded-lg bg-primary text-on-primary px-md py-xs text-body-md font-semibold shadow-[0_2px_0_rgb(0_0_0/0.25)] active:translate-y-px"
            >
              Mark it
            </button>
          )
        ) : (
          <>
            <p className="dm-rise flex-1 text-body-md text-on-surface-variant">
              {mcq
                ? pick === q.markscheme.correctOption
                  ? "Right. That's the mark."
                  : `The answer is ${q.markscheme.correctOption}.`
                : "Tick each mark your answer earns, like an examiner would."}
            </p>
            <button type="button" onClick={next} className="inline-flex items-center gap-xs text-body-md font-semibold text-primary hover:underline">
              {i + 1 < questions.length ? "Next question" : "Where did my marks go?"} <ArrowRight size={16} aria-hidden="true" />
            </button>
          </>
        )}
      </div>
    </div>,
    !marking ? "hint" : !mcq ? "mark" : pick === q.markscheme.correctOption ? "why-right" : "why-wrong",
  );
}
