// Plays the examiner's and Bro's lines as one unbroken stream, so nothing is heard but the voice:
// - waits for a small cushion before a line, and again if a slow connection runs it dry
// - every start, end and gap is a short fade, never a cut
// - turns the voice's own background noise down in its pauses
const CUSHION = 0.22;
const EDGE = 0.005;
const HUSH = 0.1;
const AHEAD = 0.01;
/** Loudness (mean square) under which a pause is quietest, and over which nothing is touched: -46 and -40 dB at its peaks. */
const NOISE = 2.5e-5;
const SPEECH = 1e-4;
const FLOOR = 0.12;

class OralVoice extends AudioWorkletProcessor {
  constructor() {
    super();
    this.lines = [];
    this.edge = 1 / (EDGE * sampleRate);
    this.fade = 1 / (HUSH * sampleRate);
    this.ahead = Math.round(AHEAD * sampleRate);
    this.up = 1 - Math.exp(-1 / (0.002 * sampleRate));
    this.down = 1 - Math.exp(-1 / (0.04 * sampleRate));
    this.fall = 1 - Math.exp(-1 / (0.015 * sampleRate));
    this.gain = 0;
    this.loud = 0;
    this.open = 1;
    this.port.onmessage = ({ data: m }) => {
      if (m.hush) {
        // The one playing trails off; the rest never start.
        this.lines = this.lines.slice(0, 1);
        if (this.lines[0]) this.lines[0].hushed = true;
        return;
      }
      let line = this.lines.find((l) => l.id === m.id);
      if (!line) this.lines.push((line = { id: m.id, parts: [], at: 0, left: 0, over: false, hushed: false, playing: false, begun: false }));
      if (m.sound) {
        line.parts.push(m.sound);
        line.left += m.sound.length;
      }
      if (m.over) line.over = true;
    };
  }
  /** The sample `n` ahead of the one playing. */
  peek(line, n) {
    let i = line.at + n;
    for (const p of line.parts) {
      if (i < p.length) return p[i];
      i -= p.length;
    }
    return 0;
  }
  process(_, outputs) {
    const out = outputs[0][0];
    for (let i = 0; i < out.length; i++) {
      const line = this.lines[0];
      if (!line) break;
      if (!line.playing) {
        if (line.hushed || (line.over && !line.left)) {
          this.next(line);
          i--;
          continue;
        }
        if (!line.over && line.left < CUSHION * sampleRate) break;
        line.playing = true;
        this.gain = 0;
        if (!line.begun) {
          line.begun = true;
          this.loud = 0;
          this.port.postMessage({ id: line.id, begun: true });
        }
      }
      if (line.hushed) this.gain -= this.fade;
      // The last few milliseconds in hand fade out, whether the line is over or just late.
      else if (line.left * this.edge < this.gain) this.gain = line.left * this.edge;
      else this.gain = Math.min(1, this.gain + this.edge);

      const soon = this.peek(line, this.ahead);
      const power = soon * soon;
      this.loud += (power - this.loud) * (power > this.loud ? this.up : this.fall);
      const want = this.loud >= SPEECH ? 1 : this.loud <= NOISE ? FLOOR : FLOOR + ((1 - FLOOR) * (this.loud - NOISE)) / (SPEECH - NOISE);
      this.open += (want - this.open) * (want > this.open ? this.up : this.down);

      out[i] = line.parts[0][line.at] * Math.max(0, this.gain) * this.open;
      line.left--;
      if (++line.at === line.parts[0].length) {
        line.parts.shift();
        line.at = 0;
      }
      if (line.hushed && this.gain <= 0) this.next(line);
      else if (!line.left) {
        if (line.over) this.next(line);
        else line.playing = false;
      }
    }
    for (let c = 1; c < outputs[0].length; c++) outputs[0][c].set(out);
    return true;
  }
  next(line) {
    this.lines.shift();
    this.port.postMessage({ id: line.id, done: true });
  }
}
registerProcessor("oral-voice", OralVoice);
