import type { OralLang } from "@/lib/oral/types";
import { isMidway, isStop, patience } from "@/lib/oral/speech";
import { cutsIn, ownWords, stirs } from "./floor";
import { isHolding, mendNames, waitLine } from "./spoken";

// A spoken conversation with Bro. Knows nothing about React, microphones or
// speakers: the page gives it a voice and an `ask`, tells it what it hears, and
// calls tick() a few times a second. The mock oral's session.ts is its older
// sibling; this one has no clock, no parts and no end of its own.

export type TalkState = {
  who: "you" | "thinking" | "bro";
  /** What Bro is saying: it changes when he's heard, not when the line is ready. Empty while his first words are on their way. */
  caption: string;
  /** What the student is saying. */
  hearing: string;
  /** Why it's over; null while it's going. "quiet": nobody spoke for a while. "bye": they said goodbye. */
  over: null | "quiet" | "bye" | "closed";
};

export type TalkDeps = {
  /** `onSound`: called when the first of it is heard. */
  speak: (text: string, onSound: () => void) => Promise<void>;
  prepare?: (text: string) => void;
  hush: () => void;
  /** Quieter while they may be cutting in, and back up if they weren't. */
  lower?: (on: boolean) => void;
  /** Sends what they said; Bro's words come back a sentence at a time. */
  ask: (text: string, onSentence: (s: string) => void, /** He's doing something that takes a while (the status on screen). */ onWork: (doing: string) => void) => Promise<void>;
  /** They weren't finished: take back what was just sent. False when it's too late, and it stays. */
  takeBack: () => boolean;
  now: () => number;
  /** The ears hear when a thought is over (`final`), so silence alone needn't decide. */
  hearsEndings?: boolean;
};

/** `unendedMs`: silence with no word from the ears that it's over. `midwayMs`: after a sentence that stopped halfway. `lowMs`: how long he stays quiet for a word that led nowhere. */
export const TALK_TIMING = { unendedMs: 3_500, midwayMs: 2_200, lowMs: 1_000, goneMs: 90_000, workMs: 2_400, slowMs: 5_000, restTurns: 3 };

/** Hanging up, said out loud. Only when it's all they say: "bye" inside a sentence isn't one. */
const BYE =
  /^(?:(?:ok|okay|alright|right|cool|great|thanks|thank you|thx|yeah|no|well|that's (?:all|it|everything)|so much|for (?:now|today)|bro|perfect|merci|gracias|danke|bueno|gut|bon)[\s,.!]*)*(?:good ?bye|bye(?:[\s-]bye)?|see (?:you|ya)(?: later| soon| tomorrow)?|talk (?:to you )?(?:later|soon)|good ?night|hang up|end (?:the )?(?:call|chat|voice)|stop listening|au revoir|à plus|à bientôt|bonne nuit|adiós|hasta luego|nos vemos|buenas noches|tschüss?|auf wiedersehen|bis bald|gute nacht)(?:[\s,.!]*(?:bro|now|then|thanks|merci|gracias|danke))*[\s.!]*$/i;
export const saysBye = (s: string) => BYE.test(s.replace(/\u2019/g, "'").trim());

const LINES: Record<OralLang, { bye: string; lost: string }> = {
  en: { bye: "Talk soon.", lost: "Sorry, I lost you for a second. Say that again?" },
  fr: { bye: "À bientôt.", lost: "Pardon, je t'ai perdu une seconde. Tu peux répéter ?" },
  es: { bye: "Hasta luego.", lost: "Perdona, se ha cortado un momento. ¿Me lo repites?" },
  de: { bye: "Bis bald.", lost: "Sorry, du warst kurz weg. Sagst du das noch mal?" },
};

export class BroTalk {
  private s: TalkState = { who: "bro", caption: "", hearing: "", over: null };
  private listeners = new Set<() => void>();
  /** Whole sentences of this turn so far. */
  private said = "";
  private quietSince = 0;
  private listeningSince = 0;
  /** Goes up each time the floor changes hands, so whatever was under way knows it's over. */
  private floor = 0;
  /** Words of the current turn already used, or not worth keeping. */
  private skip = 0;
  /** The current turn as the ears have it so far; empty between turns. */
  private live = "";
  /** Said while Bro was talking, too little to stop him: the start of what comes next, if it comes soon. */
  private early = { text: "", at: -Infinity };
  /** Bro's last two lines: what an echo would be made of. */
  private recent: string[] = [];
  private sent = "";
  /** The last request, which may still be coming in after Bro was cut off. */
  private busy: Promise<void> = Promise.resolve();
  private muted = false;
  /** When he lowered his voice for them; null at full voice. */
  private lowAt: number | null = null;
  /** Fills a long wait, once, until the answer starts. */
  private fill: (() => void) | null = null;
  /** What he's busy with (the status on screen); null when he's only thinking. */
  private doing: string | null = null;
  private filling = false;
  private askedAt = 0;
  private waits = 0;
  /** Answers so far, and the last one that had a waiting line. */
  private turns = 0;
  private waitedAt = -Infinity;

  constructor(
    private deps: TalkDeps,
    private lang: OralLang = "en",
    private t = TALK_TIMING,
  ) {}

  get = () => this.s;
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  private set(next: Partial<TalkState>) {
    if (this.s.over) return;
    this.s = { ...this.s, ...next };
    this.listeners.forEach((l) => l());
  }

  async start(hello: string) {
    const mine = this.floor;
    await this.say(hello);
    if (mine === this.floor) this.listen();
  }

  end(why: NonNullable<TalkState["over"]> = "closed") {
    if (this.s.over) return;
    this.floor++;
    this.deps.hush();
    this.set({ over: why, caption: "", hearing: "" });
  }

  setMuted(on: boolean) {
    this.muted = on;
    this.quietSince = this.deps.now();
    // What was said before the mute still counts.
    if (on && this.s.who === "you" && this.s.hearing) this.send();
  }

  /** Words from the microphone: the whole of the current turn so far. */
  hear(raw: string, final: boolean) {
    const heard = mendNames(raw);
    if (this.s.over || this.muted || !heard.trim()) return;
    const all = heard.trim().split(/\s+/);
    const text = all.slice(this.skip).join(" ");
    this.live = final ? "" : heard.trim();
    const skipped = this.skip;
    if (final) this.skip = 0;
    if (!text) return;

    if (this.s.who === "bro" && !this.filling) {
      if (!cutsIn(text, this.echoes(), this.lang, final)) {
        if (stirs(text, this.echoes(), this.lang)) this.lower(true);
        // One word of his own, perhaps, or the start of theirs.
        if (final && !ownWords(text, this.echoes()) && !/^(?:[\s,.!]*(?:yeah|yes|yep|okay|ok|mm+|mhm|hmm+|right|sure|uh|um|oh|ah))+[\s,.!]*$/i.test(text)) this.early = { text, at: this.deps.now() };
        return;
      }
      this.cutIn();
      return this.takeFrom(all, skipped, final);
    }
    // "One sec" is still waiting: more from them joins what they asked.
    if (this.s.who === "thinking" || this.filling) {
      if (!cutsIn(text, this.echoes(), this.lang, final)) return;
      const before = this.deps.takeBack() ? this.sent : "";
      this.deps.hush();
      this.listen(true);
      this.said = before;
      return this.takeFrom(all, skipped, final);
    }

    const now = this.deps.now();
    // The tail of Bro's sentence, still arriving from the speakers.
    const own = ownWords(text, this.echoes());
    if (now - this.listeningSince < 1500 && own && own >= text.split(/\s+/).length - 1) return;
    this.quietSince = now;
    const so = `${this.said} ${text}`.trim();
    if (final) this.said = so;
    this.set({ hearing: so });
    if (final && this.deps.hearsEndings && !isMidway(so, this.lang)) this.send();
  }

  tick() {
    if (this.s.over) return;
    if (this.s.who === "thinking" && this.deps.now() - this.askedAt >= (this.doing ? this.t.workMs : this.t.slowMs)) this.fill?.();
    if (this.lowAt !== null && this.s.who === "bro" && this.deps.now() - this.lowAt >= this.t.lowMs) this.lower(false);
    if (this.s.who !== "you") return;
    const quiet = this.deps.now() - this.quietSince;
    const said = this.s.hearing;
    if (!said) {
      if (quiet >= this.t.goneMs) this.end("quiet");
    } else if (quiet >= (!this.deps.hearsEndings ? patience(said, this.lang) : this.live ? this.t.unendedMs : this.t.midwayMs)) this.send();
  }

  /** Bro stops mid-word and listens: they talked over him, or tapped. */
  cutIn() {
    if (this.s.who !== "bro" || this.s.over) return;
    this.listen(true);
    this.deps.hush();
  }

  private lower(on: boolean) {
    if (!on && this.lowAt === null) return;
    this.lowAt = on ? this.deps.now() : null;
    this.deps.lower?.(on);
  }
  private echoes = () => this.recent.join(" ");
  private takeFrom(all: string[], skipped: number, final: boolean) {
    this.skip = skipped + ownWords(all.slice(skipped).join(" "), this.echoes());
    this.listeningSince = -Infinity;
    if (this.deps.now() - this.early.at < 3000 && !this.said) this.said = this.early.text;
    this.early.at = -Infinity;
    this.hear(all.join(" "), final);
  }

  private listen(keep = false) {
    this.floor++;
    this.fill = null;
    this.filling = false;
    this.said = "";
    this.quietSince = this.listeningSince = this.deps.now();
    // An "okay" or an echo from while Bro was talking isn't the start of an answer.
    const early = this.live.split(/\s+/).slice(this.skip).join(" ");
    const wanted = !keep && !!early && cutsIn(early, this.echoes(), this.lang, false);
    if (!keep && early && !wanted) this.spend();
    this.set({ who: "you", hearing: "", caption: "" });
    if (wanted) this.takeFrom(this.live.split(/\s+/), this.skip, false);
  }

  private spend() {
    if (this.live) this.skip = this.live.split(/\s+/).length;
  }

  private async say(text: string) {
    if (this.s.over) return;
    // His next sentence starts just as quietly while they may still be talking.
    if (this.lowAt !== null && this.deps.now() - this.lowAt >= this.t.lowMs) this.lower(false);
    this.recent = [...this.recent.slice(-1), text];
    const mine = this.floor;
    this.set({ who: "bro" });
    await this.deps.speak(text, () => mine === this.floor && this.set({ caption: text }));
  }

  private send() {
    const text = this.s.hearing;
    this.spend();
    if (saysBye(text)) return void this.bye();
    // "Stop" means stop talking, and he has: there's nothing to answer.
    if (isStop(text, this.lang)) return this.listen();
    void this.answer(text);
  }

  private async bye() {
    this.floor++;
    await this.say(LINES[this.lang].bye);
    this.end("bye");
  }

  private async answer(text: string) {
    const mine = ++this.floor;
    const still = () => mine === this.floor && !this.s.over;
    this.sent = text;
    this.askedAt = this.deps.now();
    this.doing = null;
    this.turns++;
    this.set({ who: "thinking" });
    let any = false;
    let held = false;
    let speaking: Promise<void> = Promise.resolve();
    const queue = (sentence: string) => {
      if (!still()) return;
      // One "one sec" a turn, whoever says it.
      if (isHolding(sentence)) {
        if (held) return;
        held = true;
        this.waitedAt = this.turns;
      }
      any = true;
      this.fill = null;
      this.deps.prepare?.(sentence);
      speaking = speaking.then(() => {
        this.filling = false;
        return still() ? this.say(sentence) : undefined;
      });
    };
    const fill = () => {
      // Not every time: a few answers apart, unless he's making something.
      const line = still() && !any && !held ? waitLine(this.lang, this.doing, this.waits, this.turns - this.waitedAt > this.t.restTurns) : null;
      if (!line || this.fill !== fill) return;
      held = true;
      this.waits++;
      this.waitedAt = this.turns;
      this.fill = null;
      this.filling = true;
      speaking = this.say(line).then(() => {
        // Still nothing: back to thinking, with what he's doing on screen.
        if (still() && this.filling && !any) this.set({ who: "thinking", caption: "" });
      });
    };
    this.fill = fill;
    // Cut off mid-reply, the last answer may still be on its way in: one at a time.
    await this.busy.catch(() => {});
    if (!still()) return;
    const asking = this.deps.ask(text, queue, (doing) => {
      if (still()) this.doing = doing;
    });
    this.busy = asking;
    try {
      await asking;
    } catch {
      if (!any) queue(LINES[this.lang].lost);
    }
    await speaking;
    if (still()) this.listen();
  }
}
