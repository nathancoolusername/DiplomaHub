/** Samples of the voice looked at on each side of the one being made. */
const REACH = 24;
/** Steps between two samples; in between, a straight line is close enough. */
const STEPS = 512;

/** A smooth filter that keeps what's in the voice and adds nothing: a sinc under a Kaiser window. `cut`: 1 = all of it. */
function filter(cut: number): Float32Array {
  const bessel = (x: number) => {
    let sum = 1;
    for (let k = 1, term = 1; k < 30; k++) sum += term *= (x / 2 / k) ** 2;
    return sum;
  };
  const taps = new Float32Array(REACH * STEPS + 2);
  for (let i = 0; i <= REACH * STEPS; i++) {
    const t = i / STEPS;
    const arc = Math.PI * cut * t;
    taps[i] = cut * (i ? Math.sin(arc) / arc : 1) * (bessel(8 * Math.sqrt(1 - (t / REACH) ** 2)) / bessel(8));
  }
  return taps;
}

/**
 * Turns a line's sound (raw 24 kHz, 16-bit, in pieces of any size) into the
 * speakers' own rate as one unbroken curve. Left to the browser, each piece is
 * converted by itself, and the joins can be heard as small clicks. Joining the
 * samples with a simple curve instead adds high tones the voice doesn't have,
 * heard as scratching over every "s" and "t"; hence the filter.
 */
export function pcmStream(outRate: number, inRate = 24_000): (bytes: Uint8Array) => Float32Array<ArrayBuffer> {
  const step = inRate / outRate;
  const taps = filter(0.94 * Math.min(1, outRate / inRate));
  let odd: number | null = null;
  /** The last samples, for the curve across a join. Silence comes before the first. */
  let tail = new Float32Array(2 * REACH);
  /** Where the next output sample falls, counted from the start of `tail`. */
  let pos = REACH;
  return (bytes) => {
    const all: Uint8Array = odd === null ? bytes : new Uint8Array([odd, ...bytes]);
    odd = all.length % 2 ? all[all.length - 1] : null;
    const n = all.length >> 1;
    const view = new DataView(all.buffer, all.byteOffset, n * 2);
    const x = new Float32Array(tail.length + n);
    x.set(tail);
    for (let i = 0; i < n; i++) x[tail.length + i] = view.getInt16(i * 2, true) / 32768;
    const out = new Float32Array(Math.max(0, Math.ceil((x.length - REACH - pos) / step)));
    for (let i = 0; i < out.length; i++) {
      const p = pos + i * step;
      const k = Math.floor(p);
      let sum = 0;
      for (let j = k - REACH + 1; j <= k + REACH; j++) {
        const far = Math.abs(p - j) * STEPS;
        const at = Math.floor(far);
        sum += x[j] * (taps[at] + (taps[at + 1] - taps[at]) * (far - at));
      }
      out[i] = Math.max(-1, Math.min(1, sum));
    }
    pos += out.length * step;
    const from = Math.max(0, Math.floor(pos) - REACH);
    tail = x.slice(from);
    pos -= from;
    return out;
  };
}
