/**
 * Turns a line's sound (raw 24 kHz, 16-bit, in pieces of any size) into the
 * speakers' own rate as one unbroken curve. Left to the browser, each piece is
 * converted by itself, and the joins can be heard as small clicks.
 */
export function pcmStream(outRate: number, inRate = 24_000): (bytes: Uint8Array) => Float32Array<ArrayBuffer> {
  const step = inRate / outRate;
  let odd: number | null = null;
  /** The last few samples, for the curve across a join. Silence comes before the first. */
  let tail = new Float32Array(3);
  /** Where the next output sample falls, counted from the start of `tail`. */
  let pos = 1;
  return (bytes) => {
    const all: Uint8Array = odd === null ? bytes : new Uint8Array([odd, ...bytes]);
    odd = all.length % 2 ? all[all.length - 1] : null;
    const n = all.length >> 1;
    const view = new DataView(all.buffer, all.byteOffset, n * 2);
    const x = new Float32Array(tail.length + n);
    x.set(tail);
    for (let i = 0; i < n; i++) x[tail.length + i] = view.getInt16(i * 2, true) / 32768;
    const out = new Float32Array(Math.max(0, Math.ceil((x.length - 2 - pos) / step)));
    for (let i = 0; i < out.length; i++) {
      const p = pos + i * step;
      const k = Math.floor(p);
      const t = p - k;
      const [a, b, c, d] = [x[k - 1], x[k], x[k + 1], x[k + 2] ?? 0];
      out[i] = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    }
    pos += out.length * step;
    const from = Math.max(0, Math.floor(pos) - 1);
    tail = x.slice(from);
    pos -= from;
    return out;
  };
}
