import type { OralLang } from "@/lib/oral/types";
import type { AnyVoice } from "@/lib/oral/voices";
import { pcmStream } from "./pcm";

// The examiner's voice and ears. Both share one AudioContext, opened by the
// tap on "Go in" (browsers allow sound only after a tap).

export type Voice = {
  /** `onSound`: called when the line is first heard (or shown to be read, if the voice is down). */
  speak: (text: string, onSound?: () => void) => Promise<void>;
  /** Fetch a line early, so it starts the moment it's needed. */
  prepare: (text: string) => void;
  hush: () => void;
  /** Much quieter for a moment: someone may be starting to talk. */
  lower: (on: boolean) => void;
  /** How loud the examiner is right now, 0 to 1. */
  level: () => number;
};
export type Ear = { stop: () => void; level: () => number; /** Really off: the microphone sends silence. */ mute: (on: boolean) => void };

function loudness(ctx: AudioContext) {
  const node = ctx.createAnalyser();
  node.fftSize = 512;
  const data = new Uint8Array(node.fftSize);
  return {
    node,
    read: () => {
      node.getByteTimeDomainData(data);
      let sum = 0;
      for (const v of data) sum += ((v - 128) / 128) ** 2;
      return Math.min(1, Math.sqrt(sum / data.length) * 5);
    },
  };
}

/** Call it in the tap itself. A little more headroom than the default, which crackles when a phone is busy. */
export const openSound = () => new AudioContext({ latencyHint: 0.08 });

/** One spoken line, filling up as it arrives. */
type Line = { text: string; stop: AbortController; pieces: Uint8Array[]; over: boolean; wake: () => void };

async function fill(line: Line, voice: AnyVoice, base: string) {
  const { signal } = line.stop;
  try {
    let res: Response | null = null;
    for (let tries = 0; tries < 3 && !res?.ok; tries++) {
      if (tries) await new Promise((r) => setTimeout(r, 350 * tries));
      res = await fetch(`${base}/voice`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: line.text, voice }), signal });
    }
    if (!res?.ok || !res.body) return;
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      line.pieces.push(value);
      line.wake();
    }
  } catch {
    // Cut off or offline: whatever arrived is still played.
  } finally {
    line.over = true;
    line.wake();
  }
}

/** `base`: this sitting's address, e.g. /api/oral/<id>. `voice` is asked for each line, so it can change halfway. */
export function naturalVoice(ctx: AudioContext, base: string, voice: () => AnyVoice, onSpeaking: (on: boolean) => void, muted: () => boolean): Voice {
  const out = loudness(ctx);
  out.node.connect(ctx.destination);
  const volume = ctx.createGain();
  volume.connect(out.node);
  const ready = new Map<string, Line>();
  const waiting: Line[] = [];
  let busy = 0;
  let hushNow: (() => void) | null = null;
  // Every line goes through one player (public/oral-voice.js). null: it couldn't load, so the captions carry the lines.
  let lines = 0;
  const heard = new Map<number, { begun: () => void; done: () => void }>();
  const player: Promise<AudioWorkletNode | null> = (async () => {
    try {
      await ctx.audioWorklet.addModule("/oral-voice.js");
      const node = new AudioWorkletNode(ctx, "oral-voice", { numberOfInputs: 0, outputChannelCount: [1] });
      node.port.onmessage = ({ data: m }: MessageEvent<{ id: number; begun?: boolean; done?: boolean }>) => {
        if (m.begun) heard.get(m.id)?.begun();
        if (m.done) heard.get(m.id)?.done();
      };
      node.connect(volume);
      return node;
    } catch {
      return null;
    }
  })();

  // Two at a time: Deepgram allows only a handful of lines at once for the whole account.
  const next = () => {
    while (busy < 2 && waiting.length) {
      const line = waiting.shift()!;
      if (line.stop.signal.aborted) continue;
      busy++;
      void fill(line, voice(), base).finally(() => {
        busy--;
        next();
      });
    }
  };
  const order = (text: string, now: boolean): Line => {
    const line: Line = { text, stop: new AbortController(), pieces: [], over: false, wake: () => {} };
    if (now) waiting.unshift(line);
    else waiting.push(line);
    next();
    return line;
  };

  return {
    level: out.read,
    // Down at once, back up gently.
    lower: (on) => void volume.gain.setTargetAtTime(on ? 0.18 : 1, ctx.currentTime, on ? 0.03 : 0.09),
    prepare: (text) => {
      if (!muted() && !ready.has(text)) ready.set(text, order(text, false));
    },
    speak: (text, onSound) =>
      new Promise((resolve) => {
        const line = muted() ? null : (ready.get(text) ?? order(text, true));
        ready.delete(text);
        const id = ++lines;
        let timer = 0;
        let over = false;
        const done = (pause: number) => {
          if (over) return;
          over = true;
          clearTimeout(timer);
          heard.delete(id);
          if (hushNow === hush) hushNow = null;
          onSpeaking(false);
          setTimeout(resolve, pause);
        };
        // Cut off the way a person trails off: a quick fade, not a click.
        const hush = () => {
          void player.then((p) => p?.port.postMessage({ hush: true }));
          line?.stop.abort();
          done(0);
        };
        hushNow = hush;
        // Silent, or the voice failed: leave the caption up long enough to read.
        const readInstead = () => {
          onSpeaking(true);
          onSound?.();
          timer = window.setTimeout(() => done(200), text.split(/\s+/).length * 300 + 300);
        };
        if (!line) return readInstead();

        void (async () => {
          const p = await player;
          if (over) return;
          if (!p) {
            line.stop.abort();
            return readInstead();
          }
          heard.set(id, {
            begun: () => {
              onSpeaking(true);
              onSound?.();
            },
            done: () => done(140),
          });
          let some = false;
          const toSound = pcmStream(ctx.sampleRate);
          for (;;) {
            if (over) return;
            const value = line.pieces.shift();
            if (!value) {
              if (line.over) break;
              await new Promise<void>((r) => (line.wake = r));
              continue;
            }
            const sound = toSound(value);
            if (!sound.length) continue;
            some = true;
            p.port.postMessage({ id, sound }, [sound.buffer]);
          }
          // Nothing came: the voice is down, so the caption carries it.
          if (!some) return readInstead();
          p.port.postMessage({ id, over: true });
        })();
      }),
    hush: () => {
      hushNow?.();
      ready.forEach((l) => l.stop.abort());
      ready.clear();
    },
  };
}

type EarEvents = {
  /** Everything said so far in this turn; `final` when the turn is over. */
  onWords: (text: string, final: boolean) => void;
  /** The connection is gone for good. */
  onLost: () => void;
};

/** Opens the microphone (it returns as soon as that's on) and keeps listening until stop(). null when the microphone is refused or missing. */
/** `base` may still be on its way: what's said meanwhile waits here, and is dropped if it comes to nothing (null). */
export async function liveEar(ctx: AudioContext, base: string | Promise<string | null>, terms: string[], lang: OralLang, { onWords, onLost }: EarEvents): Promise<Ear | null> {
  let mic: MediaStream | null = null;
  try {
    // Echo cancellation is what lets the examiner be talked over without hearing themselves.
    // No noise filter: it eats the first word after a silence, and the listener is trained on real rooms.
    const worklet = ctx.audioWorklet.addModule("/oral-mic.js");
    worklet.catch(() => {}); // awaited below, once the microphone is open
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true, channelCount: 1 } });
    await worklet;
  } catch {
    // Opened, but the call ended meanwhile: don't leave it on.
    mic?.getTracks().forEach((t) => t.stop());
    return null;
  }
  const meter = loudness(ctx);
  const source = ctx.createMediaStreamSource(mic);
  const tap = new AudioWorkletNode(ctx, "oral-mic", { numberOfOutputs: 0 });
  source.connect(meter.node);
  source.connect(tap);

  let stopped = false;
  // The phone took the microphone away for good (another app, or permission withdrawn).
  mic.getAudioTracks()[0]?.addEventListener("ended", () => {
    if (!stopped) onLost();
  });
  let ws: WebSocket | null = null;
  let tries = 0;
  /** Sound from while the line is down, up to about 20 seconds. */
  let waiting: ArrayBuffer[] = [];
  let last = "";

  const connect = async () => {
    try {
      const at = await base;
      if (at === null || stopped) return;
      const res = await fetch(`${at}/listen`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ terms, lang }) });
      if (!res.ok) throw new Error(`listen ${res.status}`);
      const { url, protocols } = (await res.json()) as { url: string; protocols: string[] };
      if (stopped) return;
      const s = new WebSocket(url, protocols);
      ws = s;
      s.onmessage = (e) => {
        const m = JSON.parse(String(e.data)) as { type: string; event?: string; transcript?: string };
        if (m.type === "Connected") tries = 0;
        if (m.type !== "TurnInfo") return;
        const text = m.transcript?.trim() ?? "";
        const final = m.event === "EndOfTurn";
        if (text && (final || text !== last)) onWords(text, final);
        last = final ? "" : text;
      };
      s.onopen = () => {
        waiting.forEach((b) => s.send(b));
        waiting = [];
      };
      s.onclose = () => {
        if (stopped || ws !== s) return;
        // What was heard before the drop is kept.
        if (last) onWords(last, true);
        last = "";
        retry();
      };
    } catch {
      if (!stopped) retry();
    }
  };
  const retry = () => {
    ws = null;
    if (++tries > 4) return onLost();
    setTimeout(() => !stopped && void connect(), 300 * tries);
  };

  tap.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
    if (ws?.readyState === WebSocket.OPEN) return ws.send(e.data);
    waiting.push(e.data);
    if (waiting.length > 250) waiting.shift();
  };
  // The microphone is open: what's said from here on counts, even while the line is still being made.
  void connect();

  return {
    level: meter.read,
    mute: (on) => mic.getAudioTracks().forEach((t) => (t.enabled = !on)),
    stop: () => {
      if (stopped) return;
      stopped = true;
      mic.getTracks().forEach((t) => t.stop());
      source.disconnect();
      tap.port.onmessage = null;
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "CloseStream" }));
      ws?.close();
    },
  };
}
