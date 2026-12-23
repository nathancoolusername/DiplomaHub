import "server-only";

import type { OralLang } from "./types";
import { standInFor } from "./voices";

// Deepgram, EU servers only: the student's speech never leaves the EU, and
// `mip_opt_out` on every request means nothing is kept or trained on.

const HOST = "api.eu.deepgram.com";
const key = () => process.env.DEEPGRAM_API_KEY ?? "";

/** Flux listens for the end of a thought, not just for silence. Quicker than the default, because a student who goes on is simply listened to again (OralSession.resume). */
const LISTEN = new URLSearchParams({
  encoding: "linear16",
  sample_rate: "16000",
  eot_threshold: "0.6",
  eot_timeout_ms: "5000",
  mip_opt_out: "true",
});

/** List prices in dollars (pay as you go), for what an oral cost. */
export const LISTEN_USD_PER_MINUTE = 0.0065;
export const speechUsd = (text: string, voice: string) => (text.length / 1000) * (voice.startsWith("flux-") ? 0.045 : 0.03);

/**
 * `terms`: names and rare words from the texts, so "Owen" isn't heard as "owing".
 * `accents`: English from people with every accent. Tested 2026-12 with computer voices from six
 * countries: the many-language ear, told to expect English, got 28% of words wrong against 35%
 * for the English one, no worse on native speakers, and it hears endings a little sooner.
 * The language is always given: a listener left to guess tidies up a learner's
 * grammar more (tested 2026-12: with it, about 3 in 4 planted mistakes survive).
 */
export function listenUrl(terms: string[], lang: OralLang, accents = false): string {
  const q = new URLSearchParams(LISTEN);
  if (lang === "en" && !accents) q.set("model", "flux-general-en");
  else {
    q.set("model", "flux-general-multi");
    q.set("language_hint", lang);
    // A chat moves quicker than an exam: less waiting when it can't tell whether they're done.
    if (accents) q.set("eot_timeout_ms", "3000");
  }
  terms.slice(0, 45).forEach((t) => q.append("keyterm", t));
  return `wss://${HOST}/v2/listen?${q}`;
}

/** A pass that lasts seconds, so the browser can connect without ever seeing the key. null when the key may not make one (it needs the Member role). */
export async function listenPass(): Promise<string | null> {
  const r = await fetch(`https://${HOST}/v1/auth/grant`, {
    method: "POST",
    headers: { Authorization: `Token ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ ttl_seconds: 30 }),
  });
  if (r.status === 403) return null;
  if (!r.ok) throw new Error(`deepgram grant ${r.status}`);
  return ((await r.json()) as { access_token: string }).access_token;
}

export const listenHeaders = () => ({ Authorization: `Token ${key()}` });

/**
 * The Flux voices share 5 lines at a time across the whole site (EU), each
 * busy for about 2 seconds per sentence. When all are taken: wait a moment,
 * then use a similar Aura voice, which has 15 lines of its own.
 */
class Full extends Error {}

export async function speech(text: string, voice: string, signal: AbortSignal, pace = 1): Promise<ReadableStream<Uint8Array>> {
  for (const wait of [0, 500, 900]) {
    if (wait) await new Promise((r) => setTimeout(r, wait));
    try {
      return await speak(text, voice, signal, pace);
    } catch (e) {
      if (!(e instanceof Full)) throw e;
    }
  }
  return speak(text, standInFor(voice), signal);
}

/** Speech as raw 24 kHz 16-bit sound, streamed while it's still being made. */
async function speak(text: string, voice: string, signal: AbortSignal, pace = 1): Promise<ReadableStream<Uint8Array>> {
  const flux = voice.startsWith("flux-");
  const q = new URLSearchParams({ model: voice, encoding: "linear16", sample_rate: "24000", mip_opt_out: "true", ...(!flux && { container: "none" }), ...(flux && pace !== 1 && { speed: String(pace) }) });
  const r = await fetch(`https://${HOST}/${flux ? "v2" : "v1"}/speak?${q}`, {
    method: "POST",
    headers: { Authorization: `Token ${key()}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
    signal,
  });
  if (r.status === 429) throw new Full("deepgram speak 429");
  if (!r.ok || !r.body) throw new Error(`deepgram speak ${r.status}`);
  // Flux voices come wrapped as a WAV file: drop everything before the sound itself.
  let head: Uint8Array | null = new Uint8Array(0);
  return r.body.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, out) {
        if (!head) return out.enqueue(chunk);
        const all: Uint8Array = new Uint8Array(head.length + chunk.length);
        all.set(head);
        all.set(chunk, head.length);
        head = all;
        if (all.length < 4) return;
        const ascii = String.fromCharCode(...all.subarray(0, 256));
        const data = ascii.startsWith("RIFF") ? ascii.indexOf("data") : -8;
        if (data === -1 || all.length < data + 8) return;
        head = null;
        if (all.length > data + 8) out.enqueue(all.subarray(data + 8));
      },
    }),
  );
}
