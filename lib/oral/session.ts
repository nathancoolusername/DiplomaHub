import { linesFor } from "./lines";
import { ENOUGH_WORDS, wordCount, type OralAsk, type OralSetup, type OralTurn, type OralWords } from "./types";
import { echoLength, isBye, isClosing, isEcho, isHanging, isStop, patience, wantsFloor, withoutClosing, withoutStop } from "./speech";

// One mock oral, from "come in" to "that's the end of the recording". Knows
// nothing about React, microphones or speakers: the page gives it a voice and
// an `ask`, tells it what it hears, and calls tick() a few times a second.

/** after: the recording is off, and they're talking with Bro about how it went. */
export type OralPhase = "intro" | "talk" | "questions" | "after" | "done";
export type OralState = {
  phase: OralPhase;
  /** Whose turn it is to speak. */
  who: "examiner" | "student" | "thinking";
  /** What the examiner is saying (captions). */
  caption: string;
  /** What the student is saying right now. */
  hearing: string;
  /** null until the student starts: the clock waits for their first word. */
  talkLeftMs: number | null;
  questionsLeftMs: number | null;
  talk: string;
  turns: OralTurn[];
  /** The conversation after the recording. */
  after: OralTurn[];
  talkMs: number;
  longestPauseMs: number;
};

export type OralDeps = {
  speak: (text: string) => Promise<void>;
  /** A line that's coming up: get it ready. */
  prepare?: (text: string) => void;
  hush: () => void;
  /** Streams the examiner's words a sentence at a time. */
  ask: (body: OralAsk, onSentence: (s: string) => void) => Promise<void>;
  now: () => number;
  random: () => number;
  /** The recording has ended: save it. Called once. */
  onEnd?: (words: OralWords) => void;
  /** The ears hear when a thought is over (`final`), so silence alone needn't decide. */
  hearsEndings?: boolean;
};

/** Enough to talk an oral through; the written feedback has the rest. */
const MOST_CHAT = 10;

export const TIMING = {
  talkMs: 10 * 60_000,
  questionsMs: 5 * 60_000,
  /** Language B: this far into the questions, on to the general discussion. */
  generalMs: null as number | null,
  /** At time, the student may finish their sentence, up to this long. */
  finishTalkMs: 15_000,
  finishAnswerMs: 25_000,
  /** Too little time left for another question worth asking. */
  lastQuestionMs: 25_000,
  nudgeMs: 9_000,
  rescueMs: 20_000,
  talkNudgeMs: 20_000,
  /** After "that's everything", the pause that means it. */
  closingMs: 1_800,
  /** With ears that hear endings, how long to wait for one before trusting the silence. */
  unendedMs: 7_000,
  /** Nobody has said anything to Bro for this long after the oral: the microphone goes off. */
  goneMs: 60_000,
  /** "Stop please", then this much quiet: no need to wait for the ears to call it a sentence. */
  stopMs: 900,
};

export class OralSession {
  private s: OralState;
  private listeners = new Set<() => void>();
  private said = "";
  private quietSince = 0;
  private talkStart: number | null = null;
  private questionsStart: number | null = null;
  private nudged = false;
  private lastNod: string | null = null;
  private backup = 0;
  private gone = false;
  private ended = false;
  /** Goes up each time the floor changes hands, so whatever was under way knows it's over. */
  private floor = 0;
  /** The student may talk over what's being said now. */
  private yields = false;
  /** Words of the current turn already used, or not worth keeping. */
  private skip = 0;
  /** The current turn as the ears have it so far; empty between turns. */
  private live = "";
  /** The examiner's last few lines: what an echo would be made of. */
  private recent: string[] = [];
  private listeningSince = 0;
  /** The question being spoken, sentence by sentence. */
  private asking: string[] = [];
  /** The answer just given, while the next question is on its way. */
  private answering: string | null = null;
  /** The general discussion has been opened. */
  private opened = false;
  private lines: ReturnType<typeof linesFor>;

  constructor(
    private setup: OralSetup,
    private deps: OralDeps,
    private t: typeof TIMING = TIMING,
  ) {
    this.lines = linesFor(setup.lang, setup.course);
    this.s = { phase: "intro", who: "examiner", caption: "", hearing: "", talkLeftMs: null, questionsLeftMs: null, talk: "", turns: [], after: [], talkMs: 0, longestPauseMs: 0 };
  }

  get = () => this.s;
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };
  private set(next: Partial<OralState>) {
    if (this.gone) return;
    this.s = { ...this.s, ...next };
    this.listeners.forEach((l) => l());
  }

  dispose() {
    this.gone = true;
    this.deps.hush();
  }

  async start() {
    const l = this.lines;
    const lines = [l.hello(this.setup.name), l.rules(Math.max(1, Math.round(this.t.talkMs / 60_000))), l.ready];
    lines.forEach((l) => this.deps.prepare?.(l));
    const mine = this.floor;
    for (const line of lines) {
      // Someone who begins during the last line has understood it.
      if (line === lines[2]) this.set({ phase: "talk" });
      await this.say(line, line === lines[2]);
      if (mine !== this.floor) return;
    }
    this.listen();
  }

  /**
   * Words from the microphone (or typed): the whole of the current turn so
   * far. `final` text is kept; the rest is a live guess that may still change.
   */
  hear(heard: string, final: boolean) {
    if (this.gone || !heard.trim()) return;
    const all = heard.trim().split(/\s+/);
    const text = all.slice(this.skip).join(" ");
    this.live = final ? "" : heard.trim();
    const skipped = this.skip;
    if (final) this.skip = 0;
    if (!text) return;

    // "Stop, please" ends it, whoever is speaking.
    if (final && this.s.phase !== "after" && this.s.phase !== "done" && !this.ended && isStop(text, this.setup.lang)) return void this.stop(text);

    if (this.s.who === "examiner") {
      if (!this.yields || !wantsFloor(text, this.echoes(), this.setup.lang)) return;
      this.interrupt();
      return this.takeFrom(all, skipped, final);
    } else if (this.s.who === "thinking") {
      // They weren't finished after all: go back to listening, and keep what they'd said.
      if (!this.talking() || !this.answering || !wantsFloor(text, this.echoes(), this.setup.lang)) return;
      this.resume();
      return this.takeFrom(all, skipped, final);
    }

    const now = this.deps.now();
    // The tail of the question, still arriving from the speakers.
    if (this.talking() && now - this.listeningSince < 1500 && isEcho(text, this.echoes())) return;
    if (this.s.phase === "talk") {
      if (this.talkStart === null) this.talkStart = now;
      else this.set({ longestPauseMs: Math.max(this.s.longestPauseMs, now - this.quietSince) });
    }
    this.quietSince = now;
    const so = `${this.said} ${text}`.trim();
    if (final) this.said = so;
    this.set({ hearing: so });
    // A finished thought, heard as one. Trailing off or a word or two still gets time.
    if (final && this.deps.hearsEndings && this.talking() && !isHanging(so, this.setup.lang) && (so.split(/\s+/).length >= 4 || (this.s.phase === "after" && isBye(so, this.setup.lang)))) void this.endAnswer();
  }

  /** A back and forth, rather than the talk. */
  private talking = () => this.s.phase === "questions" || this.s.phase === "after";

  private echoes = () => this.recent.join(" ");

  /** The student has just taken the floor: their words count, the examiner's echo before them doesn't. */
  private takeFrom(all: string[], skipped: number, final: boolean) {
    this.skip = skipped + echoLength(all.slice(skipped).join(" "), this.echoes());
    this.listeningSince = -Infinity;
    this.hear(all.join(" "), final);
  }

  tick() {
    if (this.gone || this.s.who !== "student") return;
    const now = this.deps.now();
    const quiet = now - this.quietSince;
    if ((this.s.phase === "talk" || this.s.phase === "questions") && quiet >= this.t.stopMs && isStop(this.unspent(), this.setup.lang)) return void this.stop(this.unspent());
    if (this.s.phase === "talk") {
      if (this.talkStart === null) return;
      const gone = now - this.talkStart;
      this.set({ talkLeftMs: Math.max(0, this.t.talkMs - gone) });
      if (gone >= this.t.talkMs && (quiet >= 1200 || gone >= this.t.talkMs + this.t.finishTalkMs)) void this.endTalk(true);
      else if (quiet >= this.t.closingMs && isClosing(this.s.hearing, this.setup.lang)) void this.endTalk(false);
      else if (quiet >= this.t.talkNudgeMs && !this.nudged) void this.nudge(this.lines.carryOn);
      return;
    }
    if (this.s.phase === "after") {
      const said = this.s.hearing;
      if (said && quiet >= (this.deps.hearsEndings && this.live ? this.t.unendedMs : patience(said, this.setup.lang))) void this.endAnswer();
      else if (!said && quiet >= this.t.goneMs) this.set({ phase: "done", caption: "" });
      return;
    }
    if (this.s.phase !== "questions") return;
    const left = this.left();
    this.set({ questionsLeftMs: Math.max(0, left) });
    const said = this.s.hearing;
    const enough = this.deps.hearsEndings && this.live ? this.t.unendedMs : patience(said, this.setup.lang);
    if (said && (quiet >= enough || left <= -this.t.finishAnswerMs)) void this.endAnswer();
    else if (!said && quiet >= this.t.rescueMs) void this.endAnswer();
    else if (!said && quiet >= this.t.nudgeMs && !this.nudged) void this.nudge(this.lines.noRush);
  }

  /** The student says they're done (or taps it) before the silence does. */
  finish() {
    if (this.s.who !== "student") return;
    if (this.s.phase === "talk" && this.s.hearing) void this.endTalk(false);
    else if (this.s.phase === "questions" || (this.s.phase === "after" && this.s.hearing)) void this.endAnswer();
  }

  /** Everything said on the record so far, including what's being said now. */
  words(): OralWords {
    const { phase, who, hearing, talk, turns, longestPauseMs } = this.s;
    if (phase === "talk") {
      const now = who === "student" ? hearing : this.said || hearing;
      return { talk: now, turns, talkMs: this.talkStart === null ? 0 : this.deps.now() - this.talkStart, longestPauseMs };
    }
    const open = phase === "questions" && who === "student" && hearing ? [{ who: "student" as const, text: hearing }] : [];
    return { talk, turns: [...turns, ...open], talkMs: this.s.talkMs, longestPauseMs };
  }

  /** The Stop button: the same as saying it. */
  stopNow() {
    if (this.s.phase !== "after" && this.s.phase !== "done" && !this.ended) void this.stop("");
  }

  /** That's enough talking about it. */
  hangUp() {
    this.floor++;
    this.deps.hush();
    this.set({ phase: "done", caption: "" });
  }

  /** Leaving the room: what was said is kept, and nobody says goodbye. */
  leave() {
    this.end();
    this.dispose();
  }

  /** A tap on the examiner does what talking over them does. */
  cutIn() {
    if (this.s.who === "examiner" && this.yields) this.interrupt();
  }

  /** The student talks over the examiner: a person would stop, mid-word, and listen. */
  private interrupt() {
    const asked = this.asking;
    this.listen(true);
    if (asked.length) this.add({ who: "examiner", text: asked.join(" ") });
    this.deps.hush();
  }

  /** They asked to stop: stop at once, and keep everything said before that. */
  private async stop(asked: string) {
    const { phase, who, hearing } = this.s;
    const cut = phase === "questions" ? this.asking : [];
    this.floor++;
    this.deps.hush();
    this.answering = null;
    this.asking = [];
    const mid = phase === "talk" || who === "student";
    const kept = asked ? `${mid ? this.said : ""} ${withoutStop(asked, this.setup.lang)}`.trim() : mid ? hearing : "";
    this.spend();
    if (phase === "talk") this.set({ talk: kept, talkMs: this.talkStart === null ? 0 : this.deps.now() - this.talkStart });
    if (phase === "questions") {
      const turns = [...this.s.turns];
      if (cut.length) turns.push({ who: "examiner", text: cut.join(" ") });
      if (kept) turns.push({ who: "student", text: kept });
      this.set({ turns });
    }
    const mine = this.floor;
    this.set({ who: "thinking", hearing: "", talkLeftMs: null, questionsLeftMs: null });
    await this.say(this.lines.stopped);
    if (mine === this.floor) await this.wrapUp();
  }

  private end() {
    if (this.ended) return;
    const words = this.words();
    this.ended = true;
    this.deps.onEnd?.(words);
  }

  /** The recording is off. With enough to go on, Bro talks it through with them. */
  private async wrapUp() {
    this.end();
    if (wordCount(this.s.talk) + this.s.turns.filter((t) => t.who === "student").reduce((n, t) => n + wordCount(t.text), 0) < ENOUGH_WORDS) {
      this.set({ phase: "done", questionsLeftMs: null, caption: "" });
      return;
    }
    this.set({ phase: "after", questionsLeftMs: null, talkLeftMs: null, caption: "" });
    await this.question();
  }

  /** The conversation this turn belongs to. */
  private add(turn: OralTurn) {
    if (this.s.phase === "after") this.set({ after: [...this.s.after, turn] });
    else this.set({ turns: [...this.s.turns, turn] });
  }

  /** The student goes on while the next question is being thought up. */
  private resume() {
    const before = this.answering ?? "";
    if (this.s.phase === "after") this.set({ after: this.s.after.slice(0, -1) });
    else this.set({ turns: this.s.turns.slice(0, -1) });
    this.listen(true);
    this.said = before;
    this.deps.hush();
  }

  private left() {
    return this.questionsStart === null ? this.t.questionsMs : this.t.questionsMs - (this.deps.now() - this.questionsStart);
  }

  /** `keep`: the student already has the floor, so what they're saying counts. */
  private listen(keep = false) {
    this.floor++;
    this.asking = [];
    this.answering = null;
    this.said = "";
    this.nudged = false;
    this.quietSince = this.listeningSince = this.deps.now();
    // An "okay" or an echo from while the examiner was talking isn't part of the answer.
    const early = this.unspent();
    const wanted = !keep && !!early && wantsFloor(early, this.echoes(), this.setup.lang);
    if (!keep && early && !wanted) this.spend();
    this.set({ who: "student", hearing: "" });
    if (wanted) this.takeFrom(this.live.split(/\s+/), this.skip, false);
  }

  /** What the ears have of the current turn that hasn't been used yet. */
  private unspent = () => this.live.split(/\s+/).slice(this.skip).join(" ");

  /** The words heard so far in this turn are dealt with. */
  private spend() {
    if (this.live) this.skip = this.live.split(/\s+/).length;
  }

  private async say(text: string, yields = false) {
    if (this.gone) return;
    this.yields = yields;
    this.set({ who: "examiner", caption: text });
    await this.voice(text);
  }

  private voice(text: string) {
    this.recent = [...this.recent.slice(-3), text];
    return this.deps.speak(text);
  }

  /** A word of patience that doesn't end the student's turn. */
  private async nudge(text: string) {
    this.nudged = true;
    const mine = this.floor;
    const { said } = this;
    const { hearing } = this.s;
    await this.say(text, true);
    if (mine !== this.floor) {
      // They went on: this is still the same talk or answer.
      this.said = `${said} ${this.said}`.trim();
      this.nudged = true;
      this.set({ hearing: `${said} ${this.s.hearing}`.trim() });
      return;
    }
    this.quietSince = this.deps.now();
    this.set({ who: "student", hearing });
  }

  private async endTalk(outOfTime: boolean) {
    const talkMs = this.deps.now() - (this.talkStart ?? this.deps.now());
    this.spend();
    this.set({ who: "thinking", talk: withoutClosing(this.s.hearing, this.setup.lang), talkMs, talkLeftMs: null });
    await this.say(outOfTime ? this.lines.timeUp : this.lines.thanks);
    if (this.gone) return;
    this.set({ phase: "questions", questionsLeftMs: this.t.questionsMs });
    this.questionsStart = this.deps.now();
    await this.question();
  }

  private async endAnswer() {
    const answer = this.s.hearing;
    this.spend();
    this.answering = answer;
    this.set({ who: "thinking" });
    this.add({ who: "student", text: answer || "(silence)" });
    if (this.s.phase === "after") {
      if (isBye(answer, this.setup.lang) || this.s.after.filter((t) => t.who === "student").length > MOST_CHAT) return this.bye();
    } else if (this.left() < this.t.lastQuestionMs) return this.close();
    // About half the time, just a beat of silence.
    const nods = [...this.lines.nods.filter((n) => n !== this.lastNod), null, null, null];
    const nod = answer ? nods[Math.floor(this.deps.random() * nods.length)] : null;
    // Ask while the nod is being said, so the pause is a person's pause and not a loading one.
    const nodding = nod ? this.voice(nod) : Promise.resolve();
    if (nod) this.lastNod = nod;
    await this.question(nodding);
  }

  private async question(after: Promise<void> = Promise.resolve()) {
    this.set({ who: "thinking" });
    const mine = this.floor;
    const mineStill = () => mine === this.floor && !this.gone;
    this.asking = [];
    let any = false;
    let asked = false;
    let speaking = after;
    const queue = (sentence: string) => {
      if (!mineStill()) return;
      any = true;
      // The examiner understood a request to stop that the rules in speech.ts missed.
      if (/^\[stop\]/i.test(sentence)) {
        asked = true;
        return;
      }
      this.deps.prepare?.(sentence);
      speaking = speaking.then(async () => {
        if (!mineStill()) return;
        this.asking.push(sentence);
        await this.say(sentence, true);
      });
    };
    const general = this.general();
    try {
      const { phase, talk, turns, after } = this.s;
      const mode = phase === "after" ? (after.length ? "chat" : "debrief") : "question";
      await this.deps.ask({ mode, setup: this.setup, talk, turns, after, secondsLeft: Math.max(0, Math.round(this.left() / 1000)), ...(mode === "question" && general && { general }) }, queue);
    } catch {
      // Dropped connection: the backup below, unless a question was already asked.
    }
    if (!any) queue(this.s.phase === "after" ? this.lines.lost : this.spare(general));
    await speaking;
    if (!mineStill()) return;
    if (asked) return this.s.phase === "after" ? this.bye() : this.stop("");
    if (general) this.opened = true;
    this.add({ who: "examiner", text: this.asking.join(" ") });
    this.listen();
  }

  /** Language B's last part, once its time has come. */
  private general(): OralAsk["general"] {
    const { generalMs, questionsMs } = this.t;
    if (this.s.phase !== "questions" || generalMs === null || questionsMs - this.left() < generalMs) return undefined;
    return this.opened ? "going" : "opening";
  }

  /** A question for when the connection drops. The first general one says that the subject changes. */
  private spare(general: OralAsk["general"]) {
    const from = general ? this.lines.general : this.lines.backup;
    if (general === "opening") this.backup = 0;
    return from[this.backup++ % from.length];
  }

  private async close() {
    this.answering = null;
    await this.say(this.lines.end(this.setup.name));
    if (!this.gone) await this.wrapUp();
  }

  private async bye() {
    this.answering = null;
    await this.say(this.lines.bye(this.setup.name));
    this.set({ phase: "done", caption: "" });
  }
}
