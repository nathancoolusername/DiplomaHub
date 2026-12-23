"use client";

import { MicConsent } from "./MicConsent";
import "./oral.css";
import Link from "next/link";
import { soundFor, soundReady, stayAwake } from "./awake";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DiplomaBroMark } from "@/components/shared/bro/DiplomaBroIcon";
import { useBroOverride } from "@/components/shared/bro/bro-visibility";
import { hand } from "@/components/home/marked/pen";
import { OralSession, TIMING, type OralState } from "@/lib/oral/session";
import { clock, delivery, takeSentences } from "@/lib/oral/speech";
import { isB, oralLength, prepMinutes, type OralCourse, type OralAsk, type OralExtract, type OralKind, type OralSetup, type OralWords } from "@/lib/oral/types";
import type { OralMarks, OralNotes } from "@/lib/oral/report";
import type { OralOffer } from "@/lib/oral/offer";
import { FullOralOffer, WarmupNotes } from "./WarmupEnd";
import { MarkSheet } from "./MarkSheet";
import { courseName } from "@/lib/oral/langs";
import { sampleOf, voicesFor, type VoiceId } from "@/lib/oral/voices";
import { inkLink, quiet, solid } from "./ui";
import { liveEar, naturalVoice, openSound, type Ear, type Voice } from "./voice";


/** The examiner's words from the server, handed over a sentence at a time so they can start talking early. */
async function stream(base: string, body: OralAsk, onSentence: (s: string) => void, signal: AbortSignal) {
  const res = await fetch(base, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal });
  if (!res.ok || !res.body) throw new Error(`oral ${res.status}`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const { ready, rest } = takeSentences(buffer + value);
    buffer = rest;
    ready.forEach(onSentence);
  }
  if (buffer.trim()) onSentence(buffer.trim());
}

type Run = { base: string; session: OralSession; voice: Voice; ear: Ear | null; stop: AbortController; ctx: AudioContext };

/** Names and unusual words from the texts, so they're heard right. */
function terms(setup: OralSetup): string[] {
  const names = setup.extracts.flatMap((e) => [e.title.replace(/\s*\(.*\)/, ""), ...(/^\p{Lu}/u.test(e.by) ? [e.by, e.by.split(" ").at(-1)!] : [])]);
  // A learner's own words matter more than the text's: hearing the "right" word would tidy up what they said.
  if (isB(setup.course)) return [...new Set(setup.course === "b_hl" ? names : [])];
  const long = setup.extracts.flatMap((e) => e.text.match(/\p{L}+-\p{L}+|\p{L}{6,}/gu) ?? []);
  return [...new Set([...names, ...long])].slice(0, 40);
}

const post = (url: string, body: unknown, keepalive = false) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive });

type Pretend = { marks?: OralMarks; notes?: OralNotes };

export type OralRoomProps = {
  setup: OralSetup;
  kind?: OralKind;
  /** A saved oral. Without it (the dev preview) nothing is claimed or kept. */
  oral?: { id: string; consented: boolean };
  /** They haven't agreed to the microphone yet: asked once, on its own screen, when they first go in to speak. */
  askConsent?: boolean;
  /** Shorter than the real thing, in seconds (dev preview). */
  talkSeconds?: number;
  questionSeconds?: number;
  /** Pictures of their pages, one list per text. */
  pictures?: string[][];
  /** Dev preview: pretend these come back at the end. */
  pretend?: Pretend;
  /** What the end of a warm-up says about Pro. Null for students who have it. */
  offer?: OralOffer | null;
  /** Back to the page behind the room. */
  onLeave?: () => void;
};

export function OralRoom({ setup: given, kind = "full", oral, talkSeconds = oralLength(given.course, kind).talk, questionSeconds = oralLength(given.course, kind).questions, pictures, pretend, offer = null, askConsent = !!oral && !oral.consented, onLeave }: OralRoomProps) {
  useBroOverride(true);
  const [run, setRun] = useState<Run | null>(null);
  // Language B: the notes made in the preparation time go on the table.
  const [notes, setNotes] = useState(given.outline);
  const [preparing, setPreparing] = useState(false);
  const [prepared, setPrepared] = useState(false);
  const [asking, setAsking] = useState<VoiceId | null>(null);
  const [agreed, setAgreed] = useState(false);
  const setup = { ...given, outline: notes };
  const { questions: usual, general } = oralLength(given.course, kind);
  const [speaking, setSpeaking] = useState(false);
  const [captions, setCaptions] = useState(false);
  const [typing, setTyping] = useState(false);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState("");
  /** Whether written feedback is on its way; null until the sitting is over. */
  const [marking, setMarking] = useState<boolean | null>(null);
  /** The same for a warm-up's two notes. */
  const [noting, setNoting] = useState(false);
  const muted = useRef(false);
  /** A call or a locked phone took the sound: one tap brings it back. */
  const [cut, setCut] = useState(false);

  useEffect(() => {
    if (!run) return;
    const { session, base } = run;
    const tick = setInterval(() => session.tick(), 100);
    // If the tab dies, at most half a minute is lost.
    const keep = setInterval(() => {
      const { phase } = session.get();
      if (oral && (phase === "talk" || phase === "questions")) void post(`${base}/finish`, { ...session.words(), soFar: true }).catch(() => {});
    }, 30_000);
    const gone = () => session.leave();
    window.addEventListener("pagehide", gone);
    const rest = stayAwake(run.ctx, setCut);
    return () => {
      rest();
      soundFor("over");
      window.removeEventListener("pagehide", gone);
      clearInterval(tick);
      clearInterval(keep);
      session.leave();
      run.stop.abort();
      run.ear?.stop();
      void run.ctx.close();
    };
  }, [run, oral]);

  const enter = async (type: boolean, voiceId: VoiceId, consent: boolean) => {
    setOpening(true);
    setProblem("");
    // Made in the tap itself: browsers allow sound only after one.
    soundFor(type ? "typing" : "talking");
    const ctx = openSound();
    void ctx.resume();
    let base = "/api/dev/oral";
    if (oral) {
      const res = await post("/api/oral/start", { oral: oral.id, kind, consent }).catch(() => null);
      const got = (await res?.json().catch(() => null)) as { session?: string; error?: string } | null;
      if (!got?.session) {
        void ctx.close();
        setProblem(got?.error ?? "Couldn't start. Check your connection and try again.");
        return setOpening(false);
      }
      base = `/api/oral/${got.session}`;
    }
    const stop = new AbortController();
    const voice = naturalVoice(ctx, base, () => voiceId, setSpeaking, () => muted.current);
    // The microphone question comes before the greeting, not over it.
    let hear: OralSession["hear"] = () => {};
    const ear = type ? null : await liveEar(ctx, base, terms(setup), setup.lang, { onWords: (t, f) => hear(t, f), onLost: () => setTyping(true) });
    if (ear) await soundReady(ctx, performance.now());
    const save = async (w: OralWords) => {
      if (!oral) {
        setNoting(!!pretend?.notes && kind === "warmup");
        return setMarking(!!pretend?.marks && kind === "full");
      }
      // Typed: no pace or pauses to speak of.
      const words = ear ? w : { ...w, talkMs: 0, longestPauseMs: 0 };
      for (let tries = 0; tries < 4; tries++) {
        const res = await post(`${base}/finish`, words, true).catch(() => null);
        if (res?.ok) {
          const next = (await res.json()) as { marking: boolean; noting?: boolean };
          setNoting(!!next.noting);
          return setMarking(next.marking);
        }
        await new Promise((r) => setTimeout(r, 1500 * (tries + 1)));
      }
      setMarking(false);
      setProblem("This oral couldn't be saved. Check your connection before you leave.");
    };
    const session = new OralSession(
      setup,
      {
        speak: voice.speak,
        prepare: voice.prepare,
        hush: voice.hush,
        now: () => performance.now(),
        random: Math.random,
        ask: (b, on) => stream(base, b, on, stop.signal),
        hearsEndings: !!ear,
        onEnd: (w) => void save(w),
      },
      { ...TIMING, talkMs: talkSeconds * 1000, questionsMs: questionSeconds * 1000, generalMs: general === null ? null : (general / usual) * questionSeconds * 1000 },
    );
    hear = session.hear.bind(session);
    setMarking(null);
    setNoting(false);
    setTyping(!ear);
    setOpening(false);
    setRun({ base, session, voice, ear, stop, ctx });
    void session.start();
  };

  const leave = () => {
    run?.session.leave();
    setRun(null);
    onLeave?.();
  };

  return (
    <div className="oral fixed inset-0 z-[90] overflow-y-auto overscroll-contain" data-no-rise>
      {run ? (
        <Room
          run={run}
          pictures={pictures}
          pretend={pretend}
          setup={setup}
          speaking={speaking}
          captions={captions || typing}
          onCaptions={() => setCaptions((c) => !c)}
          typing={typing}
          onType={() => {
            run.ear?.stop();
            setTyping(true);
          }}
          onLeave={leave}
          kind={kind}
          marking={marking}
          noting={noting}
          offer={offer}
          problem={problem}
          feedback={oral ? `/oral/feedback/${run.base.split("/").at(-1)}` : null}
        />
      ) : preparing ? (
        <Prep
          setup={setup}
          pictures={pictures?.[0] ?? []}
          onDone={(n) => {
            setNotes(n);
            setPreparing(false);
            setPrepared(true);
          }}
        />
      ) : asking ? (
        <MicConsent
          onAgree={() => {
            setAgreed(true);
            setAsking(null);
            void enter(false, asking, true);
          }}
          onType={() => {
            setAsking(null);
            void enter(true, asking, false);
          }}
          onBack={() => setAsking(null)}
        />
      ) : (
        <Door setup={setup} prepared={prepared} onPrepare={() => setPreparing(true)} kind={kind} opening={opening} problem={problem} onEnter={(type, voice) => (askConsent && !agreed && !type ? setAsking(voice) : void enter(type, voice, agreed && !type))} onMute={(m) => (muted.current = m)} onBack={onLeave} talkSeconds={talkSeconds} questionSeconds={questionSeconds} />
      )}
      {run && cut && (
        <div className="fixed inset-0 z-10 bg-[#0d1320]/90 flex flex-col items-center justify-center gap-md px-md text-center" role="alertdialog" aria-label="The sound was cut off">
          <p className="text-[1.6rem] font-semibold tracking-[-0.02em]">Your phone cut the sound.</p>
          <p className="text-body-lg text-[#c9ccd6] max-w-[26rem]">That happens after a call or a locked screen. Everything you said is still here.</p>
          <button type="button" autoFocus className={solid} onClick={() => void run.ctx.resume().then(() => setCut(false)).catch(() => {})}>
            Carry on
          </button>
        </div>
      )}
    </div>
  );
}

function minutes(s: number) {
  return s % 60 === 0 ? `${s / 60} minute${s === 60 ? "" : "s"}` : `${s} seconds`;
}

/** Outside the door: what's about to happen, and nothing else to decide. */
type DoorProps = {
  setup: OralSetup;
  /** Language B: they've had their preparation time. */
  prepared: boolean;
  onPrepare: () => void;
  kind: OralKind;
  opening: boolean;
  problem: string;
  onEnter: (type: boolean, voice: VoiceId) => void;
  onMute: (m: boolean) => void;
  onBack?: () => void;
  talkSeconds: number;
  questionSeconds: number;
};

function Door({ setup, prepared, onPrepare, kind, opening, problem, onEnter, onMute, onBack, talkSeconds, questionSeconds }: DoorProps) {
  const [voice, setVoice] = useState<VoiceId>(voicesFor(setup.lang)[0].id);
  const b = isB(setup.course);
  const prepFirst = b && !prepared && kind === "full";
  return (
    <main className="min-h-full flex flex-col items-center justify-center gap-md md:gap-lg px-md pt-[max(1rem,env(safe-area-inset-top))] pb-lg md:py-xl text-center">
      <div className="oral-in flex flex-col items-center gap-md max-w-[36rem]">
        <DiplomaBroMark size={72} />
        <h1 className="text-[clamp(2rem,5vw,3.25rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-balance">Your examiner is ready for you.</h1>
        <p className="text-body-md md:text-body-lg text-[#c9ccd6]">
          {b
            ? `You present for ${minutes(talkSeconds)}, then you talk together for ${minutes(questionSeconds)}: first about your ${setup.course === "b_sl" ? "picture" : "extract"}, then about something else.`
            : `You speak for ${minutes(talkSeconds)} without interruption, then answer questions for ${minutes(questionSeconds)}.`}{" "}
          The clock starts at your first word. Say &ldquo;stop&rdquo; whenever you want to stop.{kind === "full" ? " Your written feedback follows a couple of minutes later." : " Then you talk it through with Bro."}
        </p>
      </div>
      <div className="oral-in oral-sheet w-full max-w-[34rem] p-lg text-left flex flex-col gap-sm" style={{ animationDelay: "140ms" }}>
        <p className="text-label-md font-semibold text-[#596177]">{b ? courseName(setup.lang, setup.course) : "Your global issue"}</p>
        <p className="text-body-lg font-semibold">{setup.issue}</p>
        <ul className="border-t border-[#dfdccf] pt-sm flex flex-col gap-1 text-body-md">
          {setup.extracts.map((e) => (
            <li key={e.title}>
              {e.title !== setup.issue && e.title}
              {e.by && <span className="text-[#596177]">{e.title !== setup.issue ? ", " : ""}{e.by}</span>}
            </li>
          ))}
        </ul>
      </div>
      <div className="oral-in flex flex-col items-center gap-md" style={{ animationDelay: "240ms" }}>
        <div className="flex flex-wrap justify-center gap-sm">
          {prepFirst && (
            <button type="button" className={solid} disabled={opening} onClick={onPrepare}>
              Prepare first, {prepMinutes(setup.course)} minutes
            </button>
          )}
          <button type="button" className={`${prepFirst ? quiet : solid} disabled:opacity-50 disabled:cursor-not-allowed`} disabled={opening} onClick={() => onEnter(false, voice)}>
            {opening ? "One moment" : prepFirst ? "Go in now" : "Go in"}
          </button>
          <button type="button" className={quiet} disabled={opening} onClick={() => onEnter(true, voice)}>
            Type instead of speaking
          </button>
        </div>
        {problem && (
          <p role="alert" className="text-body-md font-semibold text-[#ffb4a9]">
            {problem}
          </p>
        )}
        <VoicePicker lang={setup.lang} voice={voice} onPick={setVoice} />
        <label className="inline-flex items-center gap-xs text-label-md text-[#a7adbd] cursor-pointer">
          <input type="checkbox" onChange={(e) => onMute(e.target.checked)} /> No sound, captions only
        </label>
        <p className="text-label-md text-[#a7adbd] max-w-[34rem]">Just talk: there&apos;s nothing to press, and you can talk over your examiner&apos;s questions. Headphones help. No recording is kept.</p>
        {onBack && (
          <button type="button" className="text-label-md text-[#a7adbd] hover:text-white cursor-pointer" onClick={onBack}>
            Back
          </button>
        )}
      </div>
    </main>
  );
}

/** Hear each examiner say a line, and choose. */
function VoicePicker({ lang, voice, onPick }: { lang: OralSetup["lang"]; voice: VoiceId; onPick: (v: VoiceId) => void }) {
  const playing = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => playing.current?.pause(), []);
  return (
    <div className="flex flex-wrap justify-center items-center gap-xs" role="radiogroup" aria-label="Your examiner's voice">
      <span className="text-label-md text-[#a7adbd] mr-1">Voice</span>
      {voicesFor(lang).map((v) => (
        <button
          key={v.id}
          type="button"
          role="radio"
          aria-checked={voice === v.id}
          className={`rounded-full px-3 py-1 text-label-md cursor-pointer border ${voice === v.id ? "border-[#f3ead8] text-white" : "border-transparent text-[#a7adbd] hover:text-white"}`}
          onClick={() => {
            onPick(v.id);
            playing.current?.pause();
            playing.current = new Audio(sampleOf(v.id));
            void playing.current.play().catch(() => {});
          }}
        >
          {v.name}
          {"from" in v && <span className="opacity-70"> · {v.from}</span>}
        </button>
      ))}
    </div>
  );
}

/** Language B's supervised preparation: the picture or the extract, a blank page for ten notes, and the clock. */
function Prep({ setup, pictures, onDone }: { setup: OralSetup; pictures: string[]; onDone: (notes: string[]) => void }) {
  const total = prepMinutes(setup.course) * 60_000;
  const [text, setText] = useState(setup.outline.join("\n"));
  const [left, setLeft] = useState(total);
  const end = useRef(0);
  useEffect(() => {
    end.current ||= Date.now() + total;
    const t = setInterval(() => setLeft(Math.max(0, end.current - Date.now())), 500);
    return () => clearInterval(t);
  }, [total]);
  const notes = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const sl = setup.course === "b_sl";
  return (
    <main className="min-h-full flex flex-col gap-md px-md md:px-xl py-lg max-w-[1240px] mx-auto w-full">
      <header className="sticky top-0 z-10 -mx-md md:-mx-xl px-md md:px-xl py-sm -my-sm bg-[#141925]/95 flex items-center justify-between gap-md">
        <span className="text-body-md text-[#c9ccd6]">{left === 0 ? "Time's up. In you go." : "Preparation time"}</span>
        <span className="tabular-nums text-[1.6rem] font-semibold text-[#f3ead8]" role="timer" aria-label="Preparation time left">
          {clock(left)}
        </span>
        <button type="button" className={solid} disabled={notes.length > 10} onClick={() => onDone(notes)}>
          I&apos;m ready
        </button>
      </header>
      <div className="grid gap-md lg:grid-cols-[1.5fr_1fr] items-start">
        <Extract big className="md:!max-h-none" e={setup.extracts[0]} n={0} label={sl ? setup.issue : undefined} pictures={pictures} />
        <div className="oral-sheet p-lg flex flex-col gap-sm">
          <label htmlFor="prep-notes" className="flex items-baseline justify-between text-label-md font-semibold text-[#596177]">
            Your notes <span className={`tabular-nums ${notes.length > 10 ? "text-[#b3261e]" : ""}`}>{notes.length}/10</span>
          </label>
          <textarea
            id="prep-notes"
            rows={10}
            className={`oral-area ${hand} text-[1.35rem] leading-[1.4]`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="One short point per line, not whole sentences"
          />
          <p className="border-t border-[#dfdccf] pt-sm text-label-md text-[#596177]">
            {sl
              ? "Say what the picture shows, link it to its theme and to places where the language is spoken, and give your own opinion."
              : "Sum up the extract, place it in the book in a sentence or two, then spend most of your time on its people and ideas and what you think of them."}{" "}
            No dictionary, like on the day.
          </p>
        </div>
      </div>
    </main>
  );
}

type AfterInfo = { course: OralCourse; lang: OralSetup["lang"]; pretend?: Pretend; offer: OralOffer | null; kind: OralKind; marking: boolean | null; noting: boolean; problem: string; feedback: string | null; onLeave: () => void };
type RoomProps = Omit<AfterInfo, "course" | "lang"> & { pictures?: string[][]; run: Run; setup: OralSetup; speaking: boolean; captions: boolean; onCaptions: () => void; typing: boolean; onType: () => void };

function Room({ pictures, run, setup, speaking, captions, onCaptions, typing, onType, ...rest }: RoomProps) {
  const { session, ear, voice } = run;
  const s = useSyncExternalStore(session.subscribe, session.get, session.get);

  // Phones show one sheet at a time, so the clock and the examiner stay in view.
  const [sheet, setSheet] = useState(0);
  const b = isB(setup.course);
  const sheets = b ? [setup.course === "b_sl" ? "Picture" : "Extract", "Notes"] : ["Text 1", "Text 2", "Outline"];
  const onPhone = (n: number) => (sheet === n ? "max-md:flex-1 max-md:min-h-0" : "max-md:hidden");

  const listening = s.who === "student" && !typing;
  const over = s.phase === "done";
  useEffect(() => {
    if (over) ear?.stop();
  }, [over, ear]);

  if (over || s.phase === "after") return <After course={setup.course} lang={setup.lang} s={s} typing={typing} speaking={speaking} run={run} onType={onType} {...rest} />;

  const left = s.phase === "talk" ? s.talkLeftMs : s.questionsLeftMs;
  const status =
    s.who === "student" ? (s.phase === "talk" && left === null ? "Start when you're ready" : "Listening") : s.who === "thinking" ? "" : "";

  // The question stays up while it's being answered.
  const asked = s.phase === "questions" ? s.turns.at(-1) : undefined;
  const caption = s.who === "examiner" ? s.caption : s.who === "student" && asked?.who === "examiner" ? asked.text : "";

  return (
    <main className="h-full md:h-auto md:min-h-full grid grid-rows-[auto_auto_minmax(0,1fr)] md:grid-rows-[auto_1fr_auto] gap-sm md:gap-md px-md md:px-xl pt-[max(1rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between gap-md text-label-md text-[#a7adbd]">
        <span className="inline-flex items-center gap-xs">
          <span className="oral-rec w-2 h-2 rounded-[50%] bg-[#e2574c]" aria-hidden="true" /> Mock oral
        </span>
        <span className="tabular-nums text-[1.35rem] font-semibold text-[#f3ead8]" role="timer" aria-label="Time left">
          {left === null ? "" : clock(left)}
        </span>
        <span className="flex gap-md">
          <button type="button" className="py-3 -my-3 hover:text-white cursor-pointer" aria-pressed={captions} onClick={onCaptions}>
            {captions ? "Hide captions" : "Captions"}
          </button>
          <button type="button" className="py-3 -my-3 px-2 -mx-2 hover:text-white cursor-pointer" onClick={() => (s.phase === "intro" ? rest.onLeave() : session.stopNow())}>
            Stop
          </button>
        </span>
      </header>

      <section className="flex flex-col items-center justify-center gap-xs md:gap-md md:min-h-[15rem]" aria-label="Your examiner">
        <button type="button" className="relative cursor-pointer rounded-[50%] max-md:[zoom:0.62] max-md:mt-md" onClick={() => session.cutIn()} aria-label="Your examiner. You can also tap to cut in">
          <Halo voice={voice} />
          <span className="oral-face block" data-who={s.who}>
            <DiplomaBroMark size={132} state={speaking ? "answering" : s.who === "thinking" ? "thinking" : "idle"} />
          </span>
        </button>
        <p className="h-6 text-label-md text-[#a7adbd]">{status}</p>
        <p className={`${captions ? "min-h-[4.5rem]" : ""} md:min-h-[3.5rem] max-w-[40rem] text-center text-body-lg text-balance`} aria-live="polite">
          {captions ? caption : ""}
        </p>
        {listening && ear && <Level ear={ear} />}
      </section>

      <section className={`max-md:min-h-0 max-md:flex max-md:flex-col grid gap-sm md:gap-md md:grid-cols-2 ${b ? "lg:grid-cols-[1fr_1fr_19rem]" : "lg:grid-cols-[1fr_1fr_17rem]"} items-start max-w-[1240px] w-full mx-auto`} aria-label="On the table">
        {typing && s.who === "student" && <Typed session={session} live={s.hearing} />}
        <div className="md:hidden shrink-0 w-full grid grid-flow-col auto-cols-fr rounded-lg bg-white/8 p-1" role="group" aria-label="On the table">
          {sheets.map((name, i) => (
            <button key={name} type="button" aria-pressed={sheet === i} onClick={() => setSheet(i)} className={`rounded-md py-2 text-label-lg font-semibold cursor-pointer ${sheet === i ? "bg-[#f3ead8] text-[#171d2c]" : "text-[#c3c7d3]"}`}>
              {name}
            </button>
          ))}
        </div>
        {setup.extracts.map((e, i) => (
          <Extract key={i} className={`${onPhone(i)} ${b ? "md:col-span-2" : ""}`} e={e} n={b ? 0 : i + 1} label={setup.course === "b_sl" ? setup.issue : undefined} pictures={pictures?.[i] ?? []} />
        ))}
        <div className={`${onPhone(b ? 1 : 2)} w-full oral-in oral-sheet p-md md:col-span-2 lg:col-span-1 lg:max-h-[38vh] overflow-y-auto`} style={{ animationDelay: "260ms" }}>
          <p className="text-label-md font-semibold text-[#596177]">{b ? "Notes" : "Outline"}</p>
          <ul className={`${hand} text-[1.3rem] leading-[1.35] mt-xs grid sm:max-lg:grid-cols-2 gap-x-lg gap-y-0.5`}>
            {setup.outline.map((o) => (
              <li key={o}>· {o}</li>
            ))}
          </ul>
        </div>
        <div className="shrink-0 w-full md:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-center gap-sm md:pb-sm min-h-[3rem]">
          {s.who === "student" && s.hearing && (
            <button type="button" className={quiet} onClick={() => session.finish()}>
              {s.phase === "talk" ? "I've finished" : "That's my answer"}
            </button>
          )}
          {!typing && s.who === "student" && (
            <button type="button" className="text-label-md text-[#a7adbd] hover:text-white cursor-pointer" onClick={onType}>
              Type instead
            </button>
          )}
        </div>
      </section>
    </main>
  );
}

function Extract({ e, n, label, big = false, pictures, className }: { e: OralExtract; /** The only thing on the screen: as large as it fits. */ big?: boolean; /** 0: the only one. */ n: number; /** A picture: its theme. Only the picture is shown. */ label?: string; pictures: string[]; className: string }) {
  // An advert is something to look at; a poem is easier to read as clean text.
  const [page, setPage] = useState(!!e.visual);
  return (
    <article className={`${className} w-full oral-in oral-sheet p-md lg:p-lg ${label ? "md:max-h-[46vh]" : "md:max-h-[38vh]"} overflow-y-auto`} style={{ animationDelay: `${n * 100}ms` }} tabIndex={0} aria-label={n ? `Extract ${n}: ${e.title}` : e.title}>
      <p className="text-label-md text-[#596177]">
        {label ?? [n ? `Extract ${n}` : "", e.by].filter(Boolean).join(" · ")}
        {!label && pictures.length > 0 && (
          <button type="button" className={`float-right ${inkLink}`} onClick={() => setPage(!page)}>
            {page ? "Show as text" : "Show my page"}
          </button>
        )}
      </p>
      {!label && <h2 className="font-semibold text-body-lg">{e.title}</h2>}
      {page && pictures.length > 0 ? (
        <span className="mt-sm flex flex-col gap-sm">
          {pictures.map((src, i) => (
            // eslint-disable-next-line @next/next/no-img-element -- the student's own page, from a private address
            <img key={src} src={src} alt={`Your page ${i + 1} of ${e.title}`} className={label ? `mx-auto max-w-full ${big ? "max-h-[70vh]" : "max-h-[45vh] md:max-h-[36vh]"} w-auto h-auto rounded-[3px]` : "w-full h-auto rounded-[3px]"} />
          ))}
        </span>
      ) : (
        <p className="oral-lines mt-sm text-[0.98rem]">{e.text}</p>
      )}
    </article>
  );
}

function Typed({ session, live }: { session: OralSession; live: string }) {
  const [text, setText] = useState("");
  return (
    <form
      className="md:col-span-2 lg:col-span-3 flex gap-sm w-full max-w-[44rem] mx-auto"
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!text.trim()) return;
        session.hear(text, true);
        session.finish();
        setText("");
      }}
    >
      <textarea
        autoFocus
        rows={3}
        value={text}
        onChange={(ev) => setText(ev.target.value)}
        aria-label="What you'd say"
        placeholder={live ? "Carry on" : "Type what you'd say"}
        className="oral-sheet flex-1 p-sm text-body-md outline-none placeholder:text-[#596177]"
      />
      <button type="submit" className={`${solid} self-end`}>
        Say it
      </button>
    </form>
  );
}

/** Calls `draw` every frame. */
function useFrames(draw: () => void) {
  const latest = useRef(draw);
  useEffect(() => {
    latest.current = draw;
  });
  useEffect(() => {
    let frame = 0;
    const next = () => {
      latest.current();
      frame = requestAnimationFrame(next);
    };
    next();
    return () => cancelAnimationFrame(frame);
  }, []);
}

/** The light around the examiner, moving with their actual voice. */
function Halo({ voice }: { voice: Voice }) {
  const el = useRef<HTMLSpanElement>(null);
  const smooth = useRef(0);
  useFrames(() => {
    smooth.current += (voice.level() - smooth.current) * 0.25;
    el.current?.style.setProperty("--voice", smooth.current.toFixed(3));
  });
  return <span ref={el} className="oral-halo" aria-hidden="true" />;
}

/** The student's own voice. */
function Level({ ear }: { ear: Ear }) {
  const el = useRef<HTMLDivElement>(null);
  useFrames(() => el.current?.style.setProperty("--level", String(Math.max(0.04, ear.level()))));
  return (
    <div className="w-40" aria-hidden="true">
      <div ref={el} className="oral-level" />
    </div>
  );
}

/** The recording is off. Bro is Bro again, and they can talk about it for as long as it helps. */
function After({ course, lang, pretend, s, typing, speaking, run, onType, kind, marking, noting, offer, problem, feedback, onLeave }: AfterInfo & { s: OralState; typing: boolean; speaking: boolean; run: Run; onType: () => void }) {
  const { session, ear, voice } = run;
  const talking = s.phase === "after";
  const last = s.after.findLast((t) => t.who === "examiner")?.text ?? "";
  const [lines, setLines] = useState<string[]>([]);
  // What Bro is saying builds up line by line, as he says it.
  const [shown, setShown] = useState("");
  if (s.who === "examiner" && s.caption !== shown) {
    setShown(s.caption);
    setLines((l) => [...l, s.caption]);
  } else if (s.who === "thinking" && lines.length) {
    setLines([]);
    setShown("");
  }
  const words = s.who === "student" ? last || lines.join(" ") : lines.join(" ");
  const said = s.talk || s.turns.some((t) => t.who === "student");

  // The marks, or a warm-up's two notes, as soon as they're in.
  const [marks, setMarks] = useState<OralMarks | null>(null);
  const [failed, setFailed] = useState(false);
  const [notes, setNotes] = useState<OralNotes | null>(null);
  const wait = (marking === true && !marks && !failed) || (noting && !notes);
  useEffect(() => {
    if (!wait) return;
    const look = async () => {
      if (pretend) {
        setMarks(pretend.marks ?? null);
        return setNotes(pretend.notes ?? null);
      }
      const res = await fetch(`${run.base}/finish`).catch(() => null);
      const got = res?.ok ? ((await res.json().catch(() => null)) as { status: string; marks: OralMarks | null; notes: OralNotes | null } | null) : null;
      if (got?.marks) setMarks(got.marks);
      else if (got?.notes) setNotes(got.notes);
      else if (marking && got && got.status !== "marking") setFailed(true);
    };
    const t = setInterval(look, pretend ? 8000 : 5000);
    return () => clearInterval(t);
  }, [wait, pretend, marking, run.base]);

  // The next step after a warm-up that happened, for students without Pro.
  const selling = kind === "warmup" && offer !== null && !!last && marking !== null;

  const d = delivery(s.talk, s.talkMs, lang);
  const facts = [
    { label: "You spoke for", value: clock(s.talkMs) },
    d.perMinute ? { label: "Words a minute", value: String(d.perMinute) } : { label: "Words", value: String(d.words) },
    { label: "Filler words", value: String(d.fillers) },
    { label: "Longest pause", value: `${Math.round(s.longestPauseMs / 1000)} s` },
  ];

  return (
    <main className="min-h-full flex flex-col items-center gap-lg px-md py-[3rem]">
      <button type="button" className="relative cursor-pointer rounded-[50%]" onClick={() => session.cutIn()} aria-label="Bro. You can also tap to cut in">
        <Halo voice={voice} />
        <span className="oral-face block" data-who={s.who}>
          <DiplomaBroMark size={96} state={speaking ? "answering" : talking && s.who === "thinking" ? "thinking" : "idle"} />
        </span>
      </button>
      <h1 className="text-[clamp(1.6rem,3.6vw,2.3rem)] font-semibold tracking-[-0.03em] text-center text-balance">
        {talking ? "Recording's off. Talk it through with Bro." : last ? "That's it for today." : "Stopped. That one doesn't count."}
      </h1>
      <p className="max-w-[42rem] min-h-[6rem] text-body-lg text-center text-pretty" aria-live="polite">
        {words || (talking || last ? "" : "There wasn't enough to talk about yet. Come back in when you're ready.")}
      </p>
      {talking && (
        <div className="flex flex-col items-center gap-sm w-full min-h-[6rem]">
          <p className="h-6 text-label-md text-[#a7adbd]">{s.who === "student" && !typing ? "Listening. Ask him anything, or try something again out loud." : ""}</p>
          {s.who === "student" && !typing && ear && <Level ear={ear} />}
          {s.who === "student" && typing && <Typed session={session} live={s.hearing} />}
          <span className="flex gap-md">
            {s.who === "student" && !typing && (
              <button type="button" className="text-label-md text-[#a7adbd] hover:text-white cursor-pointer" onClick={onType}>
                Type instead
              </button>
            )}
            <button type="button" className="text-label-md text-[#a7adbd] hover:text-white cursor-pointer" onClick={() => session.hangUp()}>
              That&apos;s all for now
            </button>
          </span>
        </div>
      )}
      {failed && <p className="text-body-md">Your marks didn&apos;t come through. What you said is saved, and you can ask for them again on the feedback page.</p>}
      {marking && !failed && (
        <div className="oral-in w-full max-w-[44rem]">
          <MarkSheet marks={marks} course={course} />
        </div>
      )}
      {notes && <WarmupNotes notes={notes} />}
      {selling && <FullOralOffer offer={offer} course={course} />}
      {problem && (
        <p role="alert" className="text-body-md font-semibold text-[#ffb4a9]">
          {problem}
        </p>
      )}
      <div className="flex flex-col items-center gap-sm">
        {marking && (feedback || pretend) ? (
          <Link href={feedback ?? "/dev/oral?view=feedback"} className={talking && !marks ? quiet : solid}>
            See the full feedback
          </Link>
        ) : (
          <button type="button" className={talking || selling ? quiet : solid} onClick={onLeave}>
            {feedback ? "Back to your orals" : "Go again"}
          </button>
        )}
        {feedback && marking === false && kind === "full" && !problem && <p className="text-label-md text-[#a7adbd]">Too short to mark, so it doesn&apos;t count towards your orals this month.</p>}
      </div>
      {/* Pace and pauses mean nothing for typed answers. */}
      {!typing && said && (
        <dl className="grid grid-cols-2 md:grid-cols-4 gap-x-xl gap-y-md text-center">
          {facts.map((f) => (
            <div key={f.label} className="flex flex-col-reverse">
              <dt className="text-label-md text-[#a7adbd]">{f.label}</dt>
              <dd className="text-[1.9rem] font-semibold tabular-nums">{f.value}</dd>
            </div>
          ))}
        </dl>
      )}
      {s.turns.length > 0 && (
        <section className="oral-sheet w-full max-w-[44rem] p-lg flex flex-col gap-md" aria-label="The questions">
          <h2 className="font-semibold text-body-lg">The questions</h2>
          {s.turns.map((t, i) => (
            <p key={i} className={t.who === "examiner" ? "font-semibold" : "text-[#3c4458] pl-md border-l-2 border-[#dfdccf]"}>
              {t.text}
            </p>
          ))}
        </section>
      )}
    </main>
  );
}
