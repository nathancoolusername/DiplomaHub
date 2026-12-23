"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Mic, MicOff, SlidersHorizontal, X } from "lucide-react";
import { soundFor, soundReady, stayAwake } from "@/components/oral/awake";
import { MicConsent } from "@/components/oral/MicConsent";
import { liveEar, naturalVoice, openSound, type Ear, type Voice } from "@/components/oral/voice";
import { hello } from "@/lib/bro/spoken";
import { BroTalk, type TalkState } from "@/lib/bro/talk";
import { isLang, LANG_IDS, LANGS } from "@/lib/oral/langs";
import type { OralLang } from "@/lib/oral/types";
import { broVoices, type AnyVoice } from "@/lib/oral/voices";
import { BroCardView } from "./BroCards";
import { VoiceOrb } from "./VoiceOrb";
import type { BroQuestion } from "./bro-visibility";
import type { BroChatMessage } from "./useBroChat";
import "@/components/oral/oral.css";
import "./voice.css";

// Talking to Bro out loud. The page stays in view and usable: Bro sits at the
// bottom with a ring that moves with whoever is speaking, his words under it,
// and anything he makes above it. What's said is kept as a normal chat.

type Opened = { session: string; left: number | null; name: string; base?: string };
type Chat = {
  messages: BroChatMessage[];
  setMessages: React.Dispatch<React.SetStateAction<BroChatMessage[]>>;
  say: (text: string, onSentence: (s: string) => void, call: string, lang: OralLang, question?: BroQuestion | null, onWork?: (doing: string) => void) => Promise<void>;
  takeBack: () => boolean;
};
type Call = { talk: BroTalk; voice: Voice; ear: Ear; ctx: AudioContext; base: string };

const post = (url: string, body: unknown, keepalive = false) =>
  fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive });

const LANG_KEY = "dh-bro-lang";
const savedLang = (): OralLang => {
  try {
    const l = localStorage.getItem(LANG_KEY);
    return isLang(l) ? l : "en";
  } catch {
    return "en";
  }
};

const VOICE_KEY = "dh-bro-voice";
/** The voice they picked, if it speaks this language; otherwise its first. */
const savedVoice = (lang: OralLang): AnyVoice => {
  const all = broVoices(lang);
  let id: string | null = null;
  try {
    id = localStorage.getItem(VOICE_KEY);
  } catch {
    // Private window: the usual voice.
  }
  return (all.find((v) => v.id === id) ?? all[0]).id;
};

const MIC_KEY = "dh-bro-mic";
/** They've agreed and talked on this device before. Nothing is sent anywhere until the server has checked their yes again. */
const knowsMic = () => {
  try {
    return localStorage.getItem(MIC_KEY) === "1";
  } catch {
    return false;
  }
};
const rememberMic = () => {
  try {
    localStorage.setItem(MIC_KEY, "1");
  } catch {
    // The microphone opens a moment later next time.
  }
};

/** The start now on its way to the server, if any. */
let opening: Promise<void> = Promise.resolve();

const START: TalkState = { who: "thinking", caption: "", hearing: "", over: null };
const never = () => () => {};

export function BroVoice({ chat, question = null, onClose, open = openCall }: { chat: Chat; question?: BroQuestion | null; /** `why`: something the student should know, for the chat that then opens. `type`: they want to type instead. */ onClose: (why?: string, type?: boolean) => void; open?: typeof openCall }) {
  const [call, setCall] = useState<Call | null>(null);
  const [asking, setAsking] = useState(false);
  const [lang, setLang] = useState<OralLang>(savedLang);
  const [voiceId, setVoiceId] = useState<AnyVoice>(() => savedVoice(savedLang()));
  const [muted, setMuted] = useState(false);
  const [settings, setSettings] = useState(false);
  /** Cards they've answered during this call, by message and place. */
  const [settled, setSettled] = useState<Record<string, "leaving" | "gone">>({});
  const [left, setLeft] = useState<number | null>(null);
  /** A phone call or a locked screen took the sound: one tap brings it back. */
  const [cut, setCut] = useState(false);
  const state = useSyncExternalStore(call?.talk.subscribe ?? never, call?.talk.get ?? (() => START), () => START);
  // The newest of these, for a call that outlives many renders.
  const now = useRef({ chat, question, onClose, open, voiceId });
  useEffect(() => void (now.current = { chat, question, onClose, open, voiceId }));
  const [firstCard] = useState(chat.messages.length);
  /** Goes up with every start and at the end, so a start that's been overtaken gives up. */
  const turn = useRef(0);

  const start = useCallback(
    async (inLang: OralLang, consent: boolean) => {
      const mine = ++turn.current;
      soundFor("talking");
      // Made close to the tap or key press: browsers allow sound only after one.
      const ctx = openSound();
      void ctx.resume();
      const giveUp = (why?: string) => {
        void ctx.close().catch(() => {});
        if (mine === turn.current) now.current.onClose(why);
      };
      // One at a time: the server keeps one call per student, so two starts at once would end each other.
      const before = opening;
      let free = () => {};
      opening = new Promise((r) => (free = r));
      await before;
      if (mine !== turn.current) {
        free();
        return void ctx.close();
      }
      // They've done this before: the microphone opens now, so words said while it connects count.
      let found: (base: string | null) => void = () => {};
      const place = new Promise<string | null>((r) => (found = r));
      const talkRef: { current: BroTalk | null } = { current: null };
      let micAt = 0;
      const listen = () =>
        liveEar(ctx, place, [], inLang, {
          onWords: (t, f) => talkRef.current?.hear(t, f),
          onLost: () => talkRef.current && now.current.onClose("The connection to your microphone dropped. Try again?"),
        }).then((e) => {
          micAt = performance.now();
          return e;
        });
      const early = knowsMic() ? listen() : null;
      const got = await now.current.open(consent).finally(free);
      if (mine !== turn.current || typeof got === "string" || "consent" in got) {
        found(null);
        void early?.then((e) => e?.stop());
      }
      if (mine !== turn.current) {
        if (typeof got === "object" && "session" in got) hangUp(got);
        return void ctx.close();
      }
      if (typeof got === "string") return giveUp(got);
      if ("consent" in got) {
        void ctx.close();
        return setAsking(true);
      }
      const base = got.base ?? `/api/bro/voice/${got.session}`;
      const voice = naturalVoice(ctx, base, () => now.current.voiceId, () => {}, () => false);
      found(base);
      // His hello is made while the microphone opens.
      const greeting = hello(inLang, got.name, now.current.question?.label ?? null, now.current.chat.messages.length > 0);
      voice.prepare(greeting);
      const ear = await (early ?? listen());
      if (!ear || mine !== turn.current) {
        ear?.stop();
        voice.hush();
        hangUp(got);
        return giveUp(ear ? undefined : "Bro can't reach your microphone. Allow it in your browser's settings for this site, then try again.");
      }
      // Phones lose the first second of sound after the microphone opens, which was his whole hello.
      const ready = soundReady(ctx, micAt);
      let hushes = 0;
      const talk = new BroTalk(
        {
          speak: async (text, onSound) => {
            const before = hushes;
            await ready;
            if (before === hushes) await voice.speak(text, onSound);
          },
          prepare: voice.prepare,
          hush: () => {
            hushes++;
            voice.hush();
          },
          lower: voice.lower,
          now: () => performance.now(),
          hearsEndings: true,
          ask: (text, onSentence, onWork) => now.current.chat.say(text, onSentence, got.session, inLang, now.current.question, onWork),
          takeBack: () => now.current.chat.takeBack(),
        },
        inLang,
      );
      talkRef.current = talk;
      rememberMic();
      setLeft(got.left);
      setCall({ talk, voice, ear, ctx, base: got.base ? "" : base });
      void talk.start(greeting);
    },
    [],
  );

  useEffect(() => {
    void start(savedLang(), false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a counter, not a node: the newest value is the point
    return () => void turn.current++;
  }, [start]);

  // One call, from its first word to its last.
  useEffect(() => {
    if (!call) return;
    const { talk, ear, ctx, base } = call;
    const tick = setInterval(() => talk.tick(), 100);
    const beat = setInterval(async () => {
      if (!base) return;
      const res = await post(base, {}).catch(() => null);
      if (res?.ok) setLeft(((await res.json()) as { left: number | null }).left);
      else if (res?.status === 410) now.current.onClose("That was the last of this month's talking time. Your chat is here, and you can keep typing.");
    }, 10_000);
    const count = setInterval(() => setLeft((s) => (s === null ? s : Math.max(0, s - 1))), 1000);
    const end = () => {
      if (base) void post(base, { end: true }, true).catch(() => {});
    };
    window.addEventListener("pagehide", end);
    const rest = stayAwake(ctx, setCut);
    return () => {
      [tick, beat, count].forEach(clearInterval);
      window.removeEventListener("pagehide", end);
      rest();
      talk.end();
      ear.stop();
      soundFor("over");
      void ctx.close();
      end();
    };
  }, [call]);

  useEffect(() => {
    if (state.over === "bye") onClose();
    else if (state.over === "quiet") onClose("It went quiet for a while, so Bro hung up to save your minutes.");
  }, [state.over, onClose]);

  // A long answer from the student: their newest words stay in view.
  const words = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (words.current) words.current.scrollTop = state.hearing && !state.caption ? words.current.scrollHeight : 0;
  }, [state.hearing, state.caption]);

  const mute = useCallback(() => {
    if (!call) return;
    call.ear.mute(!muted);
    call.talk.setMuted(!muted);
    setMuted(!muted);
  }, [call, muted]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.key === "Escape") {
        // Something else is open on the page: that closes first.
        if (document.querySelector("[role=dialog]:not([aria-label=Microphone])")) return;
        e.stopPropagation();
        return onClose();
      }
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      if (e.key.toLowerCase() === "m") mute();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [mute, onClose]);

  const speakIn = (l: OralLang) => {
    setLang(l);
    setVoiceId(savedVoice(l));
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      // Only remembered for this call.
    }
    setCall(null);
    setMuted(false);
    void start(l, false);
  };

  const speakAs = (v: AnyVoice) => {
    setVoiceId(v);
    try {
      localStorage.setItem(VOICE_KEY, v);
    } catch {
      // Only remembered for this call.
    }
  };

  if (asking)
    return createPortal(
      <div className="oral fixed inset-0 z-[110] overflow-y-auto" role="dialog" aria-label="Microphone">
        <MicConsent bro onAgree={() => {
            setAsking(false);
            void start(lang, true);
          }} onType={() => onClose("", true)} onBack={() => onClose()} />
      </div>,
      document.body,
    );

  // What Bro has made during this call: the newest reply's cards.
  const at = chat.messages.findLastIndex((m, i) => i >= firstCard && m.role === "bro" && !!m.cards?.length);
  const made = at < 0 ? null : (chat.messages[at] as Extract<BroChatMessage, { role: "bro" | "user" }>);
  // Answered (applied, added, cancelled): it says so for a moment, then goes. The chat keeps it.
  const settle = (key: string) => {
    setSettled((s) => ({ ...s, [key]: "leaving" }));
    setTimeout(() => setSettled((s) => ({ ...s, [key]: "gone" })), 1500);
  };
  const gone = (key: string) => setSettled((s) => (s[key] === "gone" ? s : { ...s, [key]: "gone" }));
  const shown = made?.cards?.map((c, i) => ({ c, i, key: `${at}-${i}` })).filter((x) => settled[x.key] !== "gone") ?? [];
  const working = chat.messages.at(-1);
  const status = state.who === "thinking" && working?.role === "bro" && working.status && !/^Reading/.test(working.status) ? working.status : "";
  // His first words are on their way: nothing is heard yet, so nothing says he's talking.
  const doing = state.who === "bro" && !state.caption ? "thinking" : state.who;
  const greeting = state.who === "bro" && !state.caption && !state.hearing;
  const who = !call || greeting ? "Connecting" : muted ? "Muted" : doing === "you" ? "Listening" : doing === "thinking" ? "Thinking" : "Talking";
  const minutes = left === null ? "" : left < 60 ? `${left}s left` : `${Math.ceil(left / 60)} min left`;

  return createPortal(
    <section aria-label="Talking to Bro" className="bro-voice fixed inset-x-0 z-[95] flex flex-col items-center gap-sm px-sm pointer-events-none">
      {made && shown.length > 0 && (
        <div className="bro-voice-in bro-voice-cards pointer-events-auto text-on-surface" key={at}>
          {shown.map(({ c, i, key }) => (
            <div key={key} className={settled[key] ? "is-leaving" : ""}>
              <BroCardView
                card={c}
                index={i}
                messageId={made.id}
                onGone={() => gone(key)}
                onChange={(next) => {
                  chat.setMessages((all) => all.map((x, j) => (j === at && x.role === "bro" ? { ...x, cards: x.cards?.map((y, k) => (k === i ? next : y)) } : x)));
                  if ("status" in next && !("auto" in next && next.auto) && ["added", "applied", "cancelled", "done"].includes(next.status)) settle(key);
                }}
              />
            </div>
          ))}
        </div>
      )}
      <div className="bro-voice-dock pointer-events-auto">
        {settings && (
          <div className="bro-voice-settings">
            <label>
              Language
              <select value={lang} onChange={(e) => speakIn(e.target.value as OralLang)}>
                {LANG_IDS.map((l) => (
                  <option key={l} value={l}>
                    {LANGS[l].name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Voice
              <select value={voiceId} onChange={(e) => speakAs(e.target.value as AnyVoice)}>
                {broVoices(lang).map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                    {v.from && v.from !== "American" ? ` (${v.from})` : ""}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        <button type="button" className="bro-voice-orb" onClick={() => call?.talk.cutIn()} aria-label={state.who === "bro" ? "Stop Bro and speak" : "Bro"} title={state.who === "bro" ? "Tap to cut in, or just start talking" : undefined}>
          <VoiceOrb size={104} who={muted && state.who === "you" ? "muted" : call ? doing : "thinking"} mine={call?.ear.level} his={call?.voice.level} />
        </button>
        <div className="bro-voice-words" ref={words}>
          <p className={state.caption ? "" : "is-you"} key={state.caption || "you"}>
            {state.caption || state.hearing || status || (state.who === "you" ? (muted ? "You're muted. Bro can't hear you." : "Go ahead, I'm listening.") : call && !greeting ? "" : "Connecting…")}
          </p>
        </div>
        <p className="bro-voice-meta">
          <span role="status">{who}</span>
          {minutes && <span className={left !== null && left <= 60 ? "text-[#ffb4a9] font-semibold" : ""}>{minutes}</span>}
        </p>
        <div className="bro-voice-keys">
          <button type="button" onClick={() => setSettings((s) => !s)} aria-expanded={settings} aria-label="Language and voice" title="Language and voice" className={settings ? "is-on" : ""}>
            <SlidersHorizontal size={18} />
          </button>
          <button type="button" onClick={mute} disabled={!call} aria-pressed={muted} aria-label={muted ? "Unmute" : "Mute"} title={muted ? "Unmute (M)" : "Mute (M)"} className={muted ? "is-on" : ""}>
            {muted ? <MicOff size={18} /> : <Mic size={18} />}
          </button>
          <button type="button" onClick={() => onClose()} aria-label="End" title="End (Esc)" className="is-end">
            <X size={20} />
          </button>
        </div>
        {cut && (
          <button type="button" className="absolute inset-0 rounded-[inherit] bg-[#0d1320]/95 text-[#f3ead8] font-semibold cursor-pointer" onClick={() => void call?.ctx.resume().then(() => setCut(false)).catch(() => {})}>
            Your phone cut the sound. Tap to carry on.
          </button>
        )}
      </div>
    </section>,
    document.body,
  );
}

const hangUp = (o: Opened) => {
  if (!o.base) void post(`/api/bro/voice/${o.session}`, { end: true }, true).catch(() => {});
};

/** Starts the call on the server. A string is why it couldn't. */
async function openCall(consent: boolean): Promise<Opened | { consent: true } | string> {
  const res = await post("/api/bro/voice", { consent }).catch(() => null);
  const got = (await res?.json().catch(() => null)) as (Partial<Opened> & { consent?: true; error?: string }) | null;
  if (got?.consent) return { consent: true };
  return got?.session ? { session: got.session, left: got.left ?? null, name: got.name ?? "" } : (got?.error ?? "Couldn't reach Bro. Check your connection and try again.");
}
