"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Camera, Check, CheckCheck, Eye, Lightbulb, RotateCcw, X } from "lucide-react";
import type { CheckQuestion, CheckSubject } from "@/components/home/system/QuickCheck";
import { NoteThisButton } from "@/components/desk-notes/NoteThisButton";
import { hand, PenMark, PenScore } from "@/components/home/marked/pen";
import { useDrop } from "@/components/oral/usePages";
import { MarkPointList } from "@/components/practice/MarkPointList";
import { McqAnswer } from "@/components/practice/player/McqAnswer";
import { partHeading } from "@/components/practice/player/question-format";
import { BroAvatar } from "@/components/shared/BroAvatar";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { card, lift, press, pressQuiet, sm } from "@/components/design/kit";
import { PICTURE_TYPES, PictureError, toPictures } from "@/lib/pictures";
import { useArrows } from "./useArrows";
import { tickedMarks } from "@/lib/practice/marking";

// The public question pages, after the demo: the visitor's own go. One question
// at a time on the sheet, with Bro pointing at one thing to try next (answer,
// hint, photo, marking, a desk note). Nothing here needs an account
// or reaches the server: hints are written in advance (question-hints.ts),
// photos stay on the device, answers are kept in this browser.

type Work = { pick: string | null; text: Record<string, string>; ticks: Record<string, number[]>; marked: boolean };
const EMPTY: Work = { pick: null, text: {}, ticks: {}, marked: false };

/** What they've tried so far, so Bro points at the things they haven't. */
const STEPS = ["answer", "hint", "photo", "mark", "note"] as const;
type Step = (typeof STEPS)[number];
type Target = Step | "next";

const STORE = "dh-public-questions-v1";
const PHOTOS = 4;

const isMcq = (q: CheckQuestion) => q.question.type === "mcq" && !!q.question.options?.length && !!q.markscheme.correctOption;
const earnedFor = (q: CheckQuestion, w: Work) => (isMcq(q) ? (w.pick === q.markscheme.correctOption ? q.question.totalMarks : 0) : tickedMarks(q.markscheme, w.ticks));
const shortId = (q: CheckQuestion) => q.question.id.replace(/^gen-/, "").slice(0, 8);
const marksWord = (n: number) => `${n} mark${n === 1 ? "" : "s"}`;

function readStore(): { work: Record<string, Work>; tried: Step[] } {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? "null");
    if (!v || typeof v !== "object") return { work: {}, tried: [] };
    const work: Record<string, Work> = {};
    for (const [id, w] of Object.entries((v.work ?? {}) as Record<string, Partial<Work>>)) {
      if (!w || typeof w !== "object") continue;
      work[id] = { pick: typeof w.pick === "string" ? w.pick : null, text: w.text ?? {}, ticks: w.ticks ?? {}, marked: w.marked === true };
    }
    return { work, tried: STEPS.filter((s) => Array.isArray(v.tried) && v.tried.includes(s)) };
  } catch {
    return { work: {}, tried: [] };
  }
}

export function GuidedPlayer({
  sheets,
  hints,
  subject,
  path,
}: {
  /** One sheet per topic. */
  sheets: CheckSubject[];
  /** Bro's hint per question id. */
  hints: Record<string, string>;
  subject: { id: string; name: string };
  /** This page's address, for the link on a desk note. */
  path: string;
}) {
  const [topic, setTopic] = useState(0);
  /** Which question; one past the last is the topic's result. */
  const [at, setAt] = useState(0);
  const [work, setWork] = useState<Record<string, Work>>({});
  const [tried, setTried] = useState<Step[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [photos, setPhotos] = useState<Record<string, string[]>>({});
  const [said, setSaid] = useState<Record<string, "hint" | "why">>({});
  const top = useRef<HTMLDivElement>(null);

  // Answers from an earlier visit, and the question a desk note links back to (read after hydration).
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    const kept = readStore();
    setWork(kept.work);
    setTried(kept.tried);
    setLoaded(true);
    const jump = () => {
      const id = /^#q-([0-9a-f]{8})$/.exec(window.location.hash)?.[1];
      if (!id) return;
      sheets.forEach((s, t) => {
        const i = s.questions.findIndex((q) => shortId(q) === id);
        if (i < 0) return;
        setTopic(t);
        setAt(i);
        top.current?.scrollIntoView({ block: "start" });
      });
    };
    jump();
    window.addEventListener("hashchange", jump);
    return () => window.removeEventListener("hashchange", jump);
  }, [sheets]);
  /* eslint-enable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORE, JSON.stringify({ work, tried }));
    } catch {
      // Storage full or blocked: this visit still works.
    }
  }, [loaded, work, tried]);

  const go = (t: number, i: number) => {
    setTopic(t);
    setAt(i);
    // Only when the top of the sheet has scrolled away.
    if ((top.current?.getBoundingClientRect().top ?? 0) < 0) top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  };
  const sheet = sheets[topic];
  const count = sheet?.questions.length ?? 0;
  // Back, and on as far as the topic's result.
  useArrows(top, () => at > 0 && go(topic, at - 1), () => at < count && go(topic, at + 1));
  if (!sheet) return null;
  const { questions } = sheet;
  const q = questions[at];
  const id = q?.question.id ?? "";
  const w = work[id] ?? EMPTY;
  const mcq = !!q && isMcq(q);
  const shots = photos[id] ?? [];
  const hasWork = shots.length > 0 || Object.values(w.text).some((t) => t.trim());
  const earned = q ? earnedFor(q, w) : 0;
  const lost = q ? q.question.totalMarks - earned : 0;

  const done = (step: Step) => setTried((t) => (t.includes(step) ? t : [...t, step]));
  const patch = (p: Partial<Work>) => setWork((all) => ({ ...all, [id]: { ...(all[id] ?? EMPTY), ...p } }));
  const reveal = () => {
    done("answer");
    patch({ marked: true });
  };
  const hint = () => {
    done("hint");
    setSaid((s) => ({ ...s, [id]: "hint" }));
  };
  const restart = () => {
    const ids = questions.map((x) => x.question.id);
    const without = <T,>(all: Record<string, T>) => Object.fromEntries(Object.entries(all).filter(([k]) => !ids.includes(k)));
    setWork(without);
    setPhotos(without);
    setSaid(without);
    go(topic, 0);
  };

  const last = at === questions.length - 1;
  const nextTopic = sheets.findIndex((s, t) => t !== topic && s.questions.some((x) => !work[x.question.id]?.marked));

  // Bro's one next thing to try, from what's on screen and what they've already done.
  const tip = ((): { say: string; at: Target } => {
    if (!q) return { say: "", at: "next" };
    if (!w.marked) {
      if (mcq) return tried.includes("hint") ? { say: "Pick one. It's marked the moment you do.", at: "answer" } : { say: "Pick an answer. Not sure? Ask me for a hint first.", at: "hint" };
      if (hasWork) return { say: "Finished? Open the markscheme and mark it like an examiner.", at: "mark" };
      if (!tried.includes("photo")) return { say: "Do this one on paper, then add a photo of your working. Or just type it.", at: "photo" };
      return tried.includes("hint") ? { say: "Your turn. Type it, or use paper.", at: "answer" } : { say: "Stuck? Ask me for a way in.", at: "hint" };
    }
    if (!mcq && !tried.includes("mark")) return { say: "You're the examiner now. Tick each point your answer earned.", at: "mark" };
    if (!mcq && lost > 0 && !tried.includes("note")) return { say: `${earned} of ${q.question.totalMarks} so far. Ticked them all? Stick a note about what you dropped.`, at: "note" };
    if (lost > 0 && !tried.includes("note")) return { say: "Dropped that one. Stick a note on your desk so it doesn't happen twice.", at: "note" };
    return last ? { say: "That's the topic. See where your marks went.", at: "next" } : { say: lost === 0 ? "Full marks. Next one." : "Good. Next one.", at: "next" };
  })();
  const point = (t: Target) => (loaded && tip.at === t ? "ring-2 ring-primary ring-offset-2 ring-offset-surface-container-lowest" : "");

  return (
    <div ref={top} className="scroll-mt-20 flex flex-col gap-md">
      {sheets.length > 1 && (
        <div role="tablist" aria-label="Topic" className="-mx-md px-md flex gap-xs overflow-x-auto [scrollbar-width:none]">
          {sheets.map((s, t) => {
            const all = s.questions.every((x) => work[x.question.id]?.marked);
            return (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={t === topic}
                onClick={() => go(t, Math.max(0, s.questions.findIndex((x) => !work[x.question.id]?.marked)))}
                className={`shrink-0 inline-flex items-center gap-1 rounded-lg border px-sm py-1.5 text-label-lg font-semibold cursor-pointer ${
                  t === topic ? "border-primary text-primary" : "border-outline-variant text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {all && <Check size={14} aria-hidden="true" />}
                {s.label}
              </button>
            );
          })}
        </div>
      )}

      {q ? (
        <article className={`${card} ${lift} relative min-w-0`} aria-label={`Question ${at + 1} of ${questions.length}`}>
          <span className="absolute top-0 bottom-0 left-10 md:left-14 w-px bg-margin" aria-hidden="true" />

          {/* Bro leads: one thing to do next. */}
          <div className="sticky top-14 sm:top-16 z-20 rounded-t-xl border-b border-outline-variant bg-surface-container-low flex items-center gap-sm md:gap-md pl-xs md:pl-sm pr-md py-sm">
            <BroAvatar size={32} state="notification" />
            <p key={tip.say} aria-live="polite" className="dm-rise flex-1 min-w-0 text-body-md font-medium text-on-surface">
              {tip.say}
            </p>
          </div>

          <div className="relative py-lg pr-md md:pr-xl pl-14 md:pl-20 flex flex-col gap-lg">
            <div className="absolute left-0 w-10 md:w-14 top-lg flex flex-col items-center gap-1" aria-live="polite">
              {w.marked ? (
                <>
                  <PenMark key={`m-${id}-${earned > 0}`} right={earned > 0} />
                  <PenScore key={`s-${id}-${earned}`} className="text-[1.35rem]">
                    {earned}/{q.question.totalMarks}
                  </PenScore>
                </>
              ) : (
                <span className="text-title-lg font-semibold text-on-surface tabular-nums">{at + 1}.</span>
              )}
            </div>

            <header className="flex items-start justify-between gap-sm">
              <p className="pt-1 text-label-md text-on-surface-variant">
                {q.topic} · {marksWord(q.question.totalMarks)}
                {q.question.hlOnly && " · HL"}
              </p>
              <NoteThisButton
                key={id}
                guest
                highlight={loaded && tip.at === "note"}
                suggestion={w.marked && lost > 0 ? `${q.topic}: dropped ${marksWord(lost)}. Redo this one.` : ""}
                link={{ href: `${path}#q-${shortId(q)}`, label: `${subject.name} · ${q.topic}`.slice(0, 80) }}
                onStuck={() => done("note")}
              />
            </header>

            {q.question.stemMd && (
              <div className="text-body-lg text-on-surface overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
                <MathMarkdown>{q.question.stemMd}</MathMarkdown>
              </div>
            )}

            {mcq ? (
              <>
                {q.question.parts.map((p) => (
                  <div key={p.label} className="text-body-lg text-on-surface overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
                    <MathMarkdown>{p.textMd}</MathMarkdown>
                  </div>
                ))}
                <McqAnswer
                  key={id}
                  options={q.question.options!}
                  selected={w.pick}
                  correctOption={w.marked ? q.markscheme.correctOption : null}
                  onSelect={(pick) => {
                    done("answer");
                    patch({ pick, marked: true });
                  }}
                />
              </>
            ) : (
              <>
                <ol className="flex flex-col gap-lg">
                  {q.question.parts.map((p, n) => {
                    const ms = q.markscheme.parts.find((x) => x.label === p.label);
                    const text = w.text[p.label] ?? "";
                    return (
                      <li key={p.label} className="flex flex-col gap-sm">
                        <div className="flex items-start gap-sm text-body-lg text-on-surface">
                          {partHeading(p.label) && <span className="font-semibold">{partHeading(p.label)}</span>}
                          <div className="flex-1 min-w-0 overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
                            <MathMarkdown>{p.textMd}</MathMarkdown>
                          </div>
                          <span className="font-semibold tabular-nums">[{p.marks}]</span>
                        </div>
                        {!w.marked ? (
                          shots.length === 0 && (
                            <textarea
                              value={text}
                              onChange={(e) => patch({ text: { ...w.text, [p.label]: e.target.value } })}
                              rows={2}
                              placeholder="Type your answer"
                              aria-label={`Answer ${partHeading(p.label)}`}
                              className="w-full rounded-lg border border-outline-variant bg-surface-container-low px-md py-sm text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-2 focus:outline-primary resize-y"
                            />
                          )
                        ) : (
                          <>
                            {n === 0 && shots.length > 0 && <Shots shots={shots} />}
                            {text.trim() && <p className="rounded-lg bg-surface-container-low px-md py-sm text-body-md text-on-surface whitespace-pre-wrap">{text}</p>}
                            {ms && (
                              <div className={`rounded-lg border border-outline-variant p-xs ${point("mark")}`}>
                                <MarkPointList
                                  part={ms}
                                  ticked={w.ticks[p.label] ?? []}
                                  onToggle={(k) => {
                                    done("mark");
                                    const cur = w.ticks[p.label] ?? [];
                                    patch({ ticks: { ...w.ticks, [p.label]: cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k] } });
                                  }}
                                />
                              </div>
                            )}
                          </>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </>
            )}

            {/* Bro's hint, or the explanation once it's marked. */}
            {said[id] && (
              <div key={said[id]} className="dm-rise flex items-start gap-sm">
                <BroAvatar size={28} className="mt-1" />
                <div className="min-w-0 flex-1 rounded-xl rounded-tl-sm border border-primary/30 bg-surface-container-low px-md py-sm text-body-md text-on-surface overflow-x-auto overflow-y-hidden [scrollbar-width:none]">
                  <MathMarkdown>{said[id] === "why" ? q.markscheme.workedSolutionMd : (hints[id] ?? "")}</MathMarkdown>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-sm">
              {!w.marked ? (
                <>
                  {!mcq && (
                    <button type="button" onClick={reveal} className={`${hasWork ? press : pressQuiet} ${sm} ${point("mark")} cursor-pointer`}>
                      {hasWork ? <CheckCheck size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                      {hasWork ? "Mark it" : "Show markscheme"}
                    </button>
                  )}
                  {hints[id] && said[id] !== "hint" && (
                    <button type="button" onClick={hint} className={`${pressQuiet} ${sm} ${point("hint")} cursor-pointer`}>
                      <Lightbulb size={16} aria-hidden="true" /> Hint
                    </button>
                  )}
                  {!mcq && (
                    <AddPhotos
                      key={id}
                      shots={shots}
                      className={point("photo")}
                      onShots={(next) => {
                        if (next.length > 0) done("photo");
                        setPhotos((all) => ({ ...all, [id]: next }));
                      }}
                    />
                  )}
                </>
              ) : (
                q.markscheme.workedSolutionMd &&
                said[id] !== "why" && (
                  <button type="button" onClick={() => setSaid((s) => ({ ...s, [id]: "why" }))} className={`${pressQuiet} ${sm} cursor-pointer`}>
                    <Lightbulb size={16} aria-hidden="true" /> {mcq ? "Why is that the answer?" : "Show the solution"}
                  </button>
                )
              )}
            </div>
            {w.marked && shots.length > 0 && (
              <p className="text-label-md text-on-surface-variant">
                Rather not mark it yourself? With{" "}
                <Link href="/pro?ref=photo" className="font-semibold text-primary hover:underline">
                  DiplomaPro
                </Link>
                , Bro reads your handwriting and marks it.
              </p>
            )}
          </div>

          <footer className="relative border-t border-outline-variant rounded-b-xl bg-surface-container-lowest px-md py-sm flex items-center justify-between gap-sm">
            <button type="button" onClick={() => go(topic, at - 1)} disabled={at === 0} aria-label="Previous question" className={`${pressQuiet} ${sm} disabled:opacity-40 cursor-pointer`}>
              <ArrowLeft size={16} aria-hidden="true" /> <span className="hidden sm:inline">Back</span>
            </button>
            <span className="flex items-center gap-1.5">
              {questions.map((x, i) => (
                <button
                  key={x.question.id}
                  type="button"
                  onClick={() => go(topic, i)}
                  aria-label={`Question ${i + 1}${work[x.question.id]?.marked ? ", marked" : ""}`}
                  aria-current={i === at ? "step" : undefined}
                  className={`h-8 w-8 rounded-full border text-label-md font-semibold tabular-nums cursor-pointer ${
                    work[x.question.id]?.marked ? "bg-primary text-on-primary border-primary" : "border-outline-variant text-on-surface-variant"
                  } ${i === at ? "ring-2 ring-primary ring-offset-2 ring-offset-surface-container-lowest" : ""}`}
                >
                  {i + 1}
                </button>
              ))}
            </span>
            <button type="button" onClick={() => go(topic, at + 1)} className={`${w.marked ? press : pressQuiet} ${sm} cursor-pointer`}>
              {last ? "My marks" : "Next"} <ArrowRight size={16} aria-hidden="true" />
            </button>
          </footer>
        </article>
      ) : (
        <Result
          sheet={sheet}
          work={work}
          subject={subject}
          next={nextTopic >= 0 ? { label: sheets[nextTopic].label, go: () => go(nextTopic, Math.max(0, sheets[nextTopic].questions.findIndex((x) => !work[x.question.id]?.marked))) } : null}
          onOpen={(i) => go(topic, i)}
          onRestart={restart}
        />
      )}
    </div>
  );
}

/** Where the topic's marks went, and what DiplomaHub would do about it. */
function Result({
  sheet,
  work,
  subject,
  next,
  onOpen,
  onRestart,
}: {
  sheet: CheckSubject;
  work: Record<string, Work>;
  subject: { id: string; name: string };
  next: { label: string; go: () => void } | null;
  onOpen: (i: number) => void;
  onRestart: () => void;
}) {
  const rows = sheet.questions.map((q) => {
    const w = work[q.question.id] ?? EMPTY;
    return { q, marked: w.marked, got: earnedFor(q, w), of: q.question.totalMarks };
  });
  const marked = rows.filter((x) => x.marked);
  const got = marked.reduce((n, x) => n + x.got, 0);
  const of = marked.reduce((n, x) => n + x.of, 0);
  const worst = [...marked].sort((a, b) => b.of - b.got - (a.of - a.got))[0];
  const weak = worst && worst.got < worst.of ? worst.q.topic : null;
  return (
    <section className={`${card} ${lift} dm-rise relative py-lg pr-md md:pr-xl pl-14 md:pl-20 flex flex-col gap-lg`} aria-label="Where your marks went">
      <span className="absolute top-0 bottom-0 left-10 md:left-14 w-px bg-margin" aria-hidden="true" />
      <div className="flex items-end justify-between gap-md">
        <div>
          <p className="text-label-md text-on-surface-variant">{sheet.label}</p>
          <h2 className="text-headline-lg font-semibold tracking-[-0.02em] text-on-surface">
            {marked.length === 0 ? "Nothing marked yet" : got === of ? "Full marks. Annoyingly good." : `${marksWord(of - got)} to win back`}
          </h2>
        </div>
        {marked.length > 0 && (
          <PenScore className="text-[2.5rem]">
            {got}/{of}
          </PenScore>
        )}
      </div>
      <ul className="border-t border-outline-variant">
        {rows.map((x, i) => (
          <li key={x.q.question.id} className="border-b border-outline-variant">
            <button type="button" onClick={() => onOpen(i)} className="w-full py-sm flex items-center justify-between gap-md text-left text-body-md text-on-surface hover:text-primary cursor-pointer">
              <span className="truncate">{x.q.topic}</span>
              {x.marked ? <span className={`${hand} text-[1.35rem] leading-none text-pen`}>{x.got}/{x.of}</span> : <span className="shrink-0 text-label-md text-on-surface-variant">Not done yet</span>}
            </button>
          </li>
        ))}
      </ul>
      <div className="flex items-start gap-sm">
        <BroAvatar size={32} />
        <p className="flex-1 text-body-md text-on-surface">
          {weak
            ? `Start with ${weak}. With a free account you get sets on exactly that, until the marks come back.`
            : `That's how every set works. With an account you pick any ${subject.name} topic, and your strengths and gaps build up as you go.`}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-sm">
        <Link href={`/signup?next=${encodeURIComponent(`/practice/${subject.id}`)}`} prefetch={false} className={`${press} ${sm}`}>
          {weak ? "Win them back, free" : "Carry on, free"}
        </Link>
        {next && (
          <button type="button" onClick={next.go} className={`${pressQuiet} ${sm} max-w-full cursor-pointer`}>
            <span className="truncate">Try {next.label}</span> <ArrowRight size={16} className="shrink-0" aria-hidden="true" />
          </button>
        )}
        {marked.length > 0 && (
          <button type="button" onClick={onRestart} className="inline-flex items-center gap-xs px-sm py-1.5 text-label-lg font-semibold text-on-surface-variant hover:text-primary cursor-pointer">
            <RotateCcw size={14} aria-hidden="true" /> Again
          </button>
        )}
      </div>
    </section>
  );
}

/** Their pages, big enough to mark from. */
function Shots({ shots }: { shots: string[] }) {
  return (
    <div className="flex flex-col gap-sm">
      {shots.map((s, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- made in this browser
        <img key={i} src={s} alt={`Your working, page ${i + 1}`} className="max-h-72 sm:max-h-[32rem] w-full rounded-lg border border-outline-variant bg-surface-container-low object-contain" />
      ))}
    </div>
  );
}

/** Photos of working done on paper: the camera or gallery on a phone, picked or dropped on a computer. Kept on this page only. */
function AddPhotos({ shots, onShots, className }: { shots: string[]; onShots: (shots: string[]) => void; className: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const add = async (files: File[]) => {
    if (files.length === 0 || busy) return;
    setBusy(true);
    setError("");
    try {
      if (shots.length >= PHOTOS) throw new PictureError(`${PHOTOS} pages at most. Take one away first.`);
      const r = await toPictures(files, { most: PHOTOS - shots.length, maxChars: 1_500_000 });
      if (r.ask) throw new PictureError(`That PDF has ${r.pages} pages. Add ${PHOTOS} at most.`);
      onShots([...shots, ...r.pictures.map((p) => `data:image/jpeg;base64,${p}`)]);
    } catch (e) {
      setError(e instanceof PictureError ? e.message : "That file didn't open. Use a photo, a screenshot or a PDF.");
    } finally {
      setBusy(false);
    }
  };
  const { over, drop } = useDrop((f) => void add(f));
  return (
    <div className={`flex flex-wrap items-center gap-sm rounded-lg ${over ? "outline-2 outline-dashed outline-primary outline-offset-4" : ""}`} {...drop}>
      <input
        ref={input}
        type="file"
        accept={PICTURE_TYPES}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          void add([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      <button type="button" onClick={() => input.current?.click()} disabled={busy} className={`${pressQuiet} ${sm} ${className} cursor-pointer`}>
        <Camera size={16} aria-hidden="true" /> {busy ? "Opening…" : shots.length > 0 ? "Another page" : "Add a photo"}
      </button>
      {shots.map((s, i) => (
        <span key={i} className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- made in this browser */}
          <img src={s} alt={`Page ${i + 1}`} className="h-14 w-auto rounded border border-outline-variant" />
          <button type="button" onClick={() => onShots(shots.filter((_, k) => k !== i))} aria-label={`Take page ${i + 1} away`} className="absolute -top-2 -right-2 rounded-full border border-outline-variant bg-surface-container-lowest p-1 text-on-surface cursor-pointer">
            <X size={12} aria-hidden="true" />
          </button>
        </span>
      ))}
      {shots.length > 0 && <span className="text-label-md text-on-surface-variant">Stays on your device.</span>}
      {error && <span role="alert" className="text-label-md text-error">{error}</span>}
    </div>
  );
}
